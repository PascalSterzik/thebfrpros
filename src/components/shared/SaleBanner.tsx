"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SALE, currentSaleKey, getSalePhaseByKey, type SalePhaseKey } from "@/lib/sale";

// Site-wide sale bar above the header, mounted once in the root layout.
// Reads: CHRISTMAS SALE | GET 33% OFF THE BFR CERTIFICATION | [countdown]
// The whole bar is one link to /certification.
// - `initialSale` is decided on the server at render time, so the HTML and the
//   first client render agree. After mount the browser takes over the clock:
//   the label switches phase by date (Christmas, then New Year), the countdown
//   ticks every second, and the bar removes itself at SALE.endsAt, so statically
//   built pages follow the sale on their own.
// - The countdown is a real deadline (the end of the whole sale, when the price
//   goes back up), not invented urgency. It does not restart at a phase switch.
// - Hidden on pages with exactly one exit: /bfr-certification (paid landing page)
//   and the Loading Wall opt-in plus its thank-you page (Pascal, 2026-12-28). Those
//   readers don't know BFR yet, so a certification sale only pulls them off the form.
//   Add every new opt-in or squeeze page here.
const HIDDEN_ON = ["/bfr-certification", "/the-loading-wall", "/the-loading-wall/thank-you"];

const pad = (n: number) => String(n).padStart(2, "0");

function formatRemaining(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${d}D ${pad(h)}H ${pad(m)}M ${pad(s % 60)}S`;
}

export default function SaleBanner({ initialSale }: { initialSale: SalePhaseKey | null }) {
  const pathname = usePathname();
  const [sale, setSale] = useState<SalePhaseKey | null>(initialSale);
  // null until mounted, so server HTML and hydration match.
  const [remaining, setRemaining] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const key = currentSaleKey(now);
      setSale(key);
      setRemaining(key ? formatRemaining(SALE.endsAt - now) : null);
      return key !== null;
    };
    // Before the sale starts there is nothing to tick; a later page load picks it up.
    if (!tick()) return;
    const id = window.setInterval(() => {
      if (!tick()) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const phase = getSalePhaseByKey(sale);
  if (!phase || HIDDEN_ON.includes(pathname)) return null;

  return (
    <a
      href={SALE.bannerHref}
      aria-label={`${phase.bannerLabel}: ${SALE.bannerOffer}. Ends ${SALE.endLabel}.`}
      className="block bg-navy px-2 py-2.5 text-center text-[11px] min-[340px]:text-[12px] min-[380px]:text-[13px] font-semibold uppercase text-white no-underline transition-colors hover:bg-navy-softer sm:px-4 sm:text-base sm:tracking-wide"
    >
      <span className="flex flex-col items-center gap-0.5 sm:flex-row sm:justify-center sm:gap-3">
        <span className="whitespace-nowrap">
          {phase.bannerLabel} <span aria-hidden className="px-0.5 opacity-60 sm:px-1.5">|</span> {SALE.bannerOffer}
        </span>
        <span aria-hidden className="hidden opacity-60 sm:inline">|</span>
        <span aria-hidden className="tabular-nums">
          {remaining ?? " "}
        </span>
      </span>
    </a>
  );
}
