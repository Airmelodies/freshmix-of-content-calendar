import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { postFields, toPostJson, type PostRow } from "../records";

const platform = z.enum(["instagram", "linkedin", "x", "tiktok", "facebook"]);

export default defineTool({
  name: "list_calendar_posts",
  title: "List calendar posts",
  description: "List the signed-in user's draft, scheduled, and published calendar posts.",
  inputSchema: {
    from: z.string().datetime({ offset: true }).optional().describe("Optional ISO timestamp for the start of the scheduling range."),
    to: z.string().datetime({ offset: true }).optional().describe("Optional ISO timestamp for the end of the scheduling range."),
    status: z.enum(["draft", "scheduled", "published"]).optional().describe("Only return posts with this status."),
    platform: platform.optional().describe("Only return posts for this social platform."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum posts to return, up to 100. Defaults to 50."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ from, to, status, platform: selectedPlatform, limit }, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("Authentication is required.");
    if (from && to && new Date(from).getTime() > new Date(to).getTime()) {
      throw new ToolError("The from timestamp must be before the to timestamp.");
    }
    const supabase = supabaseForUser(ctx);

    let query = supabase
      .from("posts")
      .select(postFields)
      .eq("user_id", userId)
      .order("scheduled_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(limit ?? 50);
    if (from) query = query.gte("scheduled_at", from);
    if (to) query = query.lte("scheduled_at", to);
    if (status) query = query.eq("status", status);
    if (selectedPlatform) query = query.contains("platforms", [selectedPlatform]);

    const { data, error } = await query;
    if (error) throw new ToolError(`Could not load calendar posts: ${error.message}`);

    const payload = { posts: ((data ?? []) as PostRow[]).map(toPostJson) };
    return {
      content: [{ type: "text", text: JSON.stringify(payload) }],
      structuredContent: payload,
    };
  },
});
