import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import {
  ideaFields,
  toColumnJson,
  toContentPillarJson,
  toIdeaJson,
  type ColumnRow,
  type ContentPillarRow,
  type IdeaRow,
} from "../records";

export default defineTool({
  name: "list_content_ideas",
  title: "List content ideas",
  description: "List the signed-in user's content ideas, board columns, and content pillars.",
  inputSchema: {
    column_id: z.string().uuid().optional().describe("Only return ideas in this board column."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum ideas to return, up to 100. Defaults to 50."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ column_id, limit }, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("Authentication is required.");
    const supabase = supabaseForUser(ctx);

    let ideasQuery = supabase
      .from("cards")
      .select(ideaFields)
      .eq("user_id", userId)
      .order("position", { ascending: true })
      .order("id", { ascending: true })
      .limit(limit ?? 50);
    if (column_id) ideasQuery = ideasQuery.eq("column_id", column_id);

    const [ideasResult, columnsResult, pillarsResult] = await Promise.all([
      ideasQuery,
      supabase.from("columns").select("id, title, position").eq("user_id", userId).order("position", { ascending: true }),
      supabase.from("content_pillars").select("id, name, color, position").eq("user_id", userId).order("position", { ascending: true }),
    ]);

    if (ideasResult.error) throw new ToolError(`Could not load content ideas: ${ideasResult.error.message}`);
    if (columnsResult.error) throw new ToolError(`Could not load board columns: ${columnsResult.error.message}`);
    if (pillarsResult.error) throw new ToolError(`Could not load content pillars: ${pillarsResult.error.message}`);

    const payload = {
      ideas: ((ideasResult.data ?? []) as IdeaRow[]).map(toIdeaJson),
      columns: ((columnsResult.data ?? []) as ColumnRow[]).map(toColumnJson),
      content_pillars: ((pillarsResult.data ?? []) as ContentPillarRow[]).map(toContentPillarJson),
    };
    return {
      content: [{ type: "text", text: JSON.stringify(payload) }],
      structuredContent: payload,
    };
  },
});
