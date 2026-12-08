import { checkBotId } from "botid/server";

// Shared bot guard for every public opt-in route (/api/newsletter,
// /api/the-loading-wall). Task 18898: from 2026-12-04 a bot signed real
// people's emails up to the footer newsletter with faker-style names
// ("subscription bombing"), so each victim got the welcome email.
//
// Layers, on top of the honeypot in each route:
//   1. Cloudflare Turnstile (§Pascal-2026-12-08). The decisive layer: the bot
//      is a real automated browser that waits like a person, and Vercel BotID
//      Basic scored every one of its 34 checks on 2026-12-06 as "Human". The
//      form sends the widget token; it is verified here against Cloudflare.
//      Widget "thebfrpros.com signup forms" lives in Pascal's own Cloudflare
//      account, not Nick's. Secret: Vercel env TURNSTILE_SECRET_KEY
//      (Production only). Without it the check is skipped with an error log,
//      so preview deploys keep working.
//   2. Vercel BotID Basic (free on every plan). Kept as a cheap first filter
//      for plain scripts (curl and HTTP libraries get 403). <BotIdClient> in
//      the root layout must list every route that calls checkBotId().
//   3. Minimum fill time. A post under 3s is a script and gets a silent fake
//      success, like the honeypot.
//
// Every outcome is logged with country, user agent, fill time and language,
// never the email, so the next wave is visible in Vercel logs.

export { BOT_PROTECTED_ROUTES } from "@/lib/botProtectedRoutes";

export const MIN_FILL_MS = 3000;

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

type BlockReason = "turnstile" | "botid" | "too_fast";
export type GuardResult = { ok: true } | { ok: false; reason: BlockReason };

function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
}

// true = passed, false = failed, null = not configured or Cloudflare down.
async function verifyTurnstile(req: Request, token: unknown): Promise<boolean | null> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return null;
  if (typeof token !== "string" || !token || token.length > 2048) return false;

  const body = new URLSearchParams({ secret, response: token });
  const ip = clientIp(req);
  if (ip) body.set("remoteip", ip);

  try {
    const res = await fetch(SITEVERIFY_URL, { method: "POST", body });
    const data = (await res.json()) as { success?: boolean; hostname?: string };
    if (!data.success) return false;
    const host = data.hostname || "";
    return host === "thebfrpros.com" || host.endsWith(".thebfrpros.com");
  } catch (err) {
    // Cloudflare unreachable: let the person through rather than lose a real
    // signup to an outage. BotID + fill time still apply.
    console.error("[signupGuard] turnstile siteverify error", err);
    return null;
  }
}

export async function guardSignup(
  req: Request,
  payload: Record<string, unknown>,
  routeTag: string,
): Promise<GuardResult> {
  let result: GuardResult = { ok: true };

  const verification = await checkBotId();
  const turnstile = verification.isBot ? false : await verifyTurnstile(req, payload.turnstileToken);
  if (turnstile === null) {
    console.error(`[${routeTag}] turnstile check skipped (no secret or siteverify down)`);
  }

  if (verification.isBot) {
    result = { ok: false, reason: "botid" };
  } else if (turnstile === false) {
    result = { ok: false, reason: "turnstile" };
  } else {
    const elapsed = Number(payload.elapsedMs);
    if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) {
      result = { ok: false, reason: "too_fast" };
    }
  }

  const meta = JSON.stringify({
    reason: result.ok ? null : result.reason,
    elapsedMs: payload.elapsedMs ?? null,
    country: req.headers.get("x-vercel-ip-country"),
    ua: (req.headers.get("user-agent") || "").slice(0, 160),
    lang: (req.headers.get("accept-language") || "").slice(0, 40),
  });
  if (result.ok) console.info(`[${routeTag}] accepted signup`, meta);
  else console.warn(`[${routeTag}] blocked signup`, meta);
  return result;
}
