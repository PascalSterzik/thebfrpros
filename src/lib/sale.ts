// Time-boxed price promotion.
//
// Current run (Nick, December 2026): the last sale before the January relaunch.
// One price ($297) and one Teachable sale product for the whole run, shown as
// two phases that switch by date: Christmas sale, then New Year sale.
//
// While a phase is active:
//   - every page except the paid LP /bfr-certification shows the sale banner
//     (src/components/shared/SaleBanner.tsx, mounted in the root layout);
//   - /certification shows the sale price beside the struck-through regular price;
//   - every checkout CTA on /certification and /bfr-certification points to the
//     sale product (SALE.enrollUrl).
// The countdown always runs to the real end of the whole run (SALE.endsAt), so a
// phase switch never fakes a deadline: the price does not change at the switch.
// Outside the run everything falls back to PRICING.bundlePrice and ENROLL_URL by
// itself: both sales pages are ISR (`revalidate`) and the banner re-checks the
// clock in the browser.
//
// Safety: no sale shows while SALE.enrollUrl is empty, so the site never shows
// the sale price while checkout still charges the regular price.
//
// To run a new sale, change the fields below.

import { ENROLL_URL, PRICING } from "./constants";

export type SalePhaseKey = "christmas" | "newyear";

type SalePhase = {
  key: SalePhaseKey;
  /** Sentence case, used in page copy: "Christmas sale: ..." */
  label: string;
  /** Banner reads: CHRISTMAS SALE | GET 33% OFF THE BFR CERTIFICATION | [countdown] */
  bannerLabel: string;
  startsAt: number;
};

const PHASES: readonly SalePhase[] = [
  {
    key: "christmas",
    label: "Christmas sale",
    bannerLabel: "CHRISTMAS SALE",
    // Dec 20 00:00 US Eastern (EST).
    startsAt: Date.parse("2026-12-20T00:00:00-05:00"),
  },
  {
    key: "newyear",
    label: "New Year sale",
    bannerLabel: "NEW YEAR SALE",
    // Dec 27 00:00 US Eastern (EST).
    startsAt: Date.parse("2026-12-27T00:00:00-05:00"),
  },
];

const price = 297;
const savings = PRICING.bundlePrice - price;
const percentOff = Math.floor((savings / PRICING.bundlePrice) * 100);

export const SALE = {
  // What the sale product charges at Teachable checkout.
  price,
  // Dollars saved against the regular price ($449 - $297 = $152).
  savings,
  // 33.85% off, rounded DOWN so the page never promises more than the real discount.
  percentOff,
  // Teachable sale product. Regular product stays in ENROLL_URL. Empty = no sale shows.
  enrollUrl: "https://bfr-pros.teachable.com/purchase?product_id=6972931&affcode=626725_rzfv6exi",
  phases: PHASES,
  // Ends Jan 3 23:59:59 US Eastern (EST).
  endsAt: Date.parse("2027-01-04T00:00:00-05:00"),
  endLabel: "January 3",
  bannerOffer: `GET ${percentOff}% OFF THE BFR CERTIFICATION`,
  bannerHref: "/certification",
} as const;

/** The phase running at `now`, or null outside the sale (or with no sale checkout link). */
export function getSalePhase(now: number = Date.now()): SalePhase | null {
  if (!SALE.enrollUrl || now >= SALE.endsAt) return null;
  let current: SalePhase | null = null;
  for (const p of PHASES) if (now >= p.startsAt) current = p;
  return current;
}

export function getSalePhaseByKey(key: SalePhaseKey | null): SalePhase | null {
  return key ? PHASES.find((p) => p.key === key) ?? null : null;
}

/** Key of the phase running now. Server pages pass this down so HTML and hydration agree. */
export function currentSaleKey(now: number = Date.now()): SalePhaseKey | null {
  return getSalePhase(now)?.key ?? null;
}

export function isSaleActive(now: number = Date.now()): boolean {
  return getSalePhase(now) !== null;
}

export function formatPrice(n: number): string {
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

export type PriceState = {
  onSale: boolean;
  /** "Christmas sale" / "New Year sale" while on sale, "" otherwise. */
  saleLabel: string;
  /** What the buyer pays today. */
  priceLabel: string;
  /** The regular price, shown struck through while on sale. */
  regularLabel: string;
  /** Dollars saved today, e.g. "$152". */
  savingsLabel: string;
  /** Checkout link: the sale product while on sale, the regular product otherwise. */
  enrollUrl: string;
};

export function getPriceState(sale: SalePhaseKey | null): PriceState {
  const phase = getSalePhaseByKey(sale);
  const onSale = phase !== null;
  const regularLabel = formatPrice(PRICING.bundlePrice);
  return {
    onSale,
    saleLabel: phase?.label ?? "",
    priceLabel: onSale ? formatPrice(SALE.price) : regularLabel,
    regularLabel,
    savingsLabel: formatPrice(SALE.savings),
    enrollUrl: onSale ? SALE.enrollUrl : ENROLL_URL,
  };
}

/** Swaps the regular price inside a copy string for the price paid today. */
export function withCurrentPrice(text: string, state: PriceState): string {
  return state.onSale ? text.split(state.regularLabel).join(state.priceLabel) : text;
}
