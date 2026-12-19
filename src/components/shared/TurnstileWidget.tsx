"use client";

import { useEffect, useRef } from "react";

// Cloudflare Turnstile for the opt-in forms (task 18898, see
// src/lib/signupGuard.ts). The site key is public by design. Managed mode +
// appearance "interaction-only": most visitors never see anything; a suspicious
// browser gets a checkbox. The script loads only once a form scrolls near the
// viewport, so pages without a visible form pay nothing for it.

export const TURNSTILE_SITE_KEY = "0x4AAAAAAGlMqLlBepzPPUCf";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("turnstile script failed"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

type Props = {
  onToken: (token: string | null) => void;
  // Bump to get a fresh token after a failed submit (tokens are single-use).
  resetKey?: number;
  theme?: "light" | "dark";
  className?: string;
};

export default function TurnstileWidget({ onToken, resetKey = 0, theme = "light", className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;

    const mount = () => {
      loadTurnstile()
        .then((ts) => {
          if (cancelled || widgetId.current || !box.current) return;
          widgetId.current = ts.render(box.current, {
            sitekey: TURNSTILE_SITE_KEY,
            theme,
            // §2026-12-19: fixed 300x65, not "flexible". In interaction-only
            // mode the widget starts invisible and appears later; with
            // "flexible" it kept the width it had while hidden and rendered
            // squashed and unclickable in the opt-in pop-up (Pascal's phone),
            // so the form could never send.
            size: "normal",
            appearance: "interaction-only",
            callback: (t: string) => onTokenRef.current(t),
            "expired-callback": () => onTokenRef.current(null),
            "error-callback": () => onTokenRef.current(null),
          });
        })
        .catch(() => onTokenRef.current(null));
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          mount();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);

    return () => {
      cancelled = true;
      io.disconnect();
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [theme]);

  useEffect(() => {
    if (resetKey && widgetId.current && window.turnstile) {
      onTokenRef.current(null);
      window.turnstile.reset(widgetId.current);
    }
  }, [resetKey]);

  // Centered, and never narrower than the 300px widget.
  return <div ref={box} className={`flex justify-center ${className ?? ""}`} />;
}

// Waits briefly for the widget's token when the visitor submits before the
// invisible check has finished.
export async function waitForToken(read: () => string | null, ms = 8000): Promise<string | null> {
  const start = Date.now();
  while (!read() && Date.now() - start < ms) {
    await new Promise((r) => setTimeout(r, 200));
  }
  return read();
}
