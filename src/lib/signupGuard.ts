import { checkBotId } from "botid/server";

// Shared bot guard for every public opt-in route (/api/newsletter,
// /api/the-loading-wall). §Pascal-2026-12-04, task 18898: 13 bot signups hit
// the footer newsletter in one day. Faker-style names on real third-party
// emails ("subscription bombing"), so each victim got the welcome email. The
// honeypot alone did not stop them.
//
// Two layers on top of the honeypot:
//   1. Vercel BotID (Basic mode, free on all plans). Invisible challenge that
//      <BotIdClient> in the root layout attaches to fetches against the paths
//      in BOT_PROTECTED_ROUTES. A route that calls checkBotId() but is NOT in
//      that list returns isBot: true for everyone, so the two must stay in sync.
//      In `next dev` checkBotId() always returns isBot: false.
//   2. Minimum fill time. The forms send `elapsedMs` (time since the form
//      mounted). A person needs well over 3 seconds to type a name, an email
//      and pick a profession; a script posts instantly.
//
// Rejections are logged with a reason, country and user agent (never the
// email) so the next wave is visible in Vercel logs.

export { BOT_PROTECTED_ROUTES } from "@/lib/botProtectedRoutes";

export const MIN_FILL_MS = 3000;

export type GuardResult = { ok: true } | { ok: false; reason: "botid" | "too_fast" };

export async function guardSignup(
  req: Request,
  payload: Record<string, unknown>,
  routeTag: string,
): Promise<GuardResult> {
  let result: GuardResult = { ok: true };

  const verification = await checkBotId();
  if (verification.isBot) {
    result = { ok: false, reason: "botid" };
  } else {
    const elapsed = Number(payload.elapsedMs);
    if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) {
      result = { ok: false, reason: "too_fast" };
    }
  }

  if (!result.ok) {
    console.warn(
      `[${routeTag}] blocked signup`,
      JSON.stringify({
        reason: result.reason,
        elapsedMs: payload.elapsedMs ?? null,
        country: req.headers.get("x-vercel-ip-country"),
        ua: (req.headers.get("user-agent") || "").slice(0, 160),
      }),
    );
  }
  return result;
}
