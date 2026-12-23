import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { postFields, toPostJson, type PostRow } from "../records";

const platforms = z.enum(["instagram", "linkedin", "x", "tiktok", "facebook"]);

export default defineTool({
  name: "schedule_calendar_post",
  title: "Schedule calendar post",
  description: "Add a scheduled post to this app's content calendar. This does not publish to a social network.",
  inputSchema: {
    caption: z.string().trim().min(1).describe("Caption for the calendar post."),
    platforms: z.array(platforms).min(1).describe("Social platforms planned for this post."),
    scheduled_at: z.string().datetime({ offset: true }).describe("ISO timestamp for the calendar slot."),
    content_pillar_id: z.string().uuid().nullish().describe("Optional content pillar ID returned by list_content_ideas."),
    card_id: z.string().uuid().nullish().describe("Optional content idea ID to associate with this post."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  handler: async ({ caption, platforms: selectedPlatforms, scheduled_at, content_pillar_id, card_id }, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("Authentication is required.");
    const supabase = supabaseForUser(ctx);

    if (content_pillar_id) {
      const { data: pillar, error: pillarError } = await supabase
        .from("content_pillars")
        .select("id")
        .eq("id", content_pillar_id)
        .eq("user_id", userId)
        .maybeSingle();
      if (pillarError) throw new ToolError(`Could not verify the content pillar: ${pillarError.message}`);
      if (!pillar) throw new ToolError("Content pillar not found.");
    }

    if (card_id) {
      const { data: card, error: cardError } = await supabase
        .from("cards")
        .select("id")
        .eq("id", card_id)
        .eq("user_id", userId)
        .maybeSingle();
      if (cardError) throw new ToolError(`Could not verify the content idea: ${cardError.message}`);
      if (!card) throw new ToolError("Content idea not found.");
    }

    const scheduledAt = new Date(scheduled_at).toISOString();
    const { data, error } = await supabase
      .from("posts")
      .insert({
        user_id: userId,
        card_id: card_id ?? null,
        content_pillar_id: content_pillar_id ?? null,
        caption,
        platforms: selectedPlatforms,
        status: "scheduled",
        scheduled_at: scheduledAt,
        published_at: null,
      })
      .select(postFields)
      .single();
    if (error) throw new ToolError(`Could not schedule the calendar post: ${error.message}`);

    const post = toPostJson(data as PostRow);
    return {
      content: [{ type: "text", text: `Scheduled a calendar post for ${post.scheduled_at}. It has not been published.` }],
      structuredContent: { post },
    };
  },
});
