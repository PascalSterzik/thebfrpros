// Hash prefix that opens the opt-in pop-up on /the-loading-wall.
//
// §Pascal-2026-12-19: every CTA (header, hero, report, final CTA) is a plain
// <a href="#optin-<source>">. OptInModal listens for that hash and opens the
// one form in an overlay; there is no form on the page itself. The suffix is
// the button's source, which OptInModal passes to OptInForm as `location`, so
// each signup stays attributable to the button that produced it.
export const OPT_IN_ANCHOR = "optin";
