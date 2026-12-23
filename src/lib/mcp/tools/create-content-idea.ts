import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { ideaFields, toIdeaJson, type IdeaRow } from "../records";

const platforms = z.enum(["instagram", "linkedin", "x", "tiktok", "facebook"]);

export default defineTool({
  name: "create_content_idea",
  title: "Create content idea",
  description: "Add a content idea to one of the signed-in user's idea-board columns.",
  inputSchema: {
    column_id: z.string().uuid().describe("Board column ID returned by list_content_ideas."),
    title: z.string().trim().min(1).describe("Title of the content idea."),
    caption: z.string().trim().optional().describe("Caption or notes for the idea."),
    content_pillar_id: z.string().uuid().nullish().describe("Optional content pillar ID returned by list_content_ideas."),
    platforms: z.array(platforms).optional().describe("Optional social platforms for this idea."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  handler: async ({ column_id, title, caption, content_pillar_id, platforms: selectedPlatforms }, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("Authentication is required.");
    const supabase = supabaseForUser(ctx);

    const { data: column, error: columnError } = await supabase
      .from("columns")
      .select("id")
      .eq("id", column_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (columnError) throw new ToolError(`Could not verify the board column: ${columnError.message}`);
    if (!column) throw new ToolError("Board column not found.");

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

    const { data: lastIdeas, error: positionError } = await supabase
      .from("cards")
      .select("position")
      .eq("user_id", userId)
      .eq("column_id", column_id)
      .order("position", { ascending: false })
      .limit(1);
    if (positionError) throw new ToolError(`Could not determine the idea position: ${positionError.message}`);

    const position = ((lastIdeas?.[0]?.position as number | undefined) ?? -1) + 1;
    const { data, error } = await supabase
      .from("cards")
      .insert({
        user_id: userId,
        column_id,
        title,
        caption: caption ?? "",
        content_pillar_id: content_pillar_id ?? null,
        platforms: selectedPlatforms ?? [],
        position,
      })
      .select(ideaFields)
      .single();
    if (error) throw new ToolError(`Could not create the content idea: ${error.message}`);

    const idea = toIdeaJson(data as IdeaRow);
    return {
      content: [{ type: "text", text: `Created content idea "${idea.title}".` }],
      structuredContent: { idea },
    };
  },
});
