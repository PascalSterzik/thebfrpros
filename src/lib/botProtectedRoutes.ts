// Opt-in routes guarded by Vercel BotID. Read by <BotIdClient> in the root
// layout AND implied by every route that calls guardSignup() in
// src/lib/signupGuard.ts. A route that calls checkBotId() but is missing here
// rejects every visitor, so add a new opt-in route to this list first.
// Kept in its own file so the layout does not import botid/server.
export const BOT_PROTECTED_ROUTES = [
  { path: "/api/newsletter", method: "POST" },
  { path: "/api/the-loading-wall", method: "POST" },
] as const;
