import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listContentIdeasTool from "./tools/list-content-ideas";
import createContentIdeaTool from "./tools/create-content-idea";
import listCalendarPostsTool from "./tools/list-calendar-posts";
import scheduleCalendarPostTool from "./tools/schedule-calendar-post";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy.
const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "freshmix-of-content-calendar",
  title: "Freshmix of Content Calendar",
  version: "0.1.0",
  instructions: "Read and add content ideas, and read or schedule posts in the app's content calendar. Scheduling in the app does not publish to social networks.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
    requireOAuthClientClaim: true,
  }),
  tools: [
    listContentIdeasTool,
    createContentIdeaTool,
    listCalendarPostsTool,
    scheduleCalendarPostTool,
  ],
});
