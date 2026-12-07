/**
 * The ONE source of truth for the flyer affiliation line's limits (#553) — the
 * tiny line at the foot of EVERY flyer, which on a regulated brand is a LEGAL
 * DISCLOSURE, so a value that silently clips is worse than none. Both save
 * paths (brandPortal.js, admin.js) import `validateAffiliation`; both SPAs
 * mirror AFFILIATION_MAX_CHARS in `maxlength` with a pointer back here.
 *
 * WHY 2 LINES: every template's bottom furniture ends at y ≈ 1024 on the 1080px
 * canvas, leaving a 56px strip; a third line only fits at ≤12px.
 *
 * WHY A MANUAL BREAK GETS 3: that 2-line cap is a LEGIBILITY judgement, not the
 * geometry — the strip does hold a third line at ≤12px. So the extra line is
 * spent only when the author typed the break themselves, i.e. asked for it.
 * A disclosure breaks where the MEANING breaks ("…Credit Representative 542226"
 * / "Australian Credit Licence 391237"), not wherever 984px happens to land.
 *
 * WHY 300 CHARS: measured on the real engine (resvg + bundled DM Sans 600,
 * W=1080 → 984px usable, letter-spacing 0.3), legal prose wrapped to two lines:
 *     16px → 232 chars · 14px → 273 · 13px → 294 · 12px → 318
 * The renderer shrinks 16 → 11px to fit two lines, so 300 lands at 12px with
 * headroom (the driving case, an Australian NCCP credit disclosure, is 197).
 * Chars are only a proxy, so the renderer still shrink-to-fits and truncates
 * VISIBLY; this cap keeps pathological values out, it is not the last defence.
 */

/** Max wrapped lines the foot strip gives the affiliation. See WHY 2 LINES. */
export const AFFILIATION_MAX_LINES = 2;

/** Max lines once the author typed the break. See WHY A MANUAL BREAK GETS 3. */
export const AFFILIATION_MAX_LINES_MANUAL = 3;

/** Max explicit breaks a value may carry — one fewer than the line budget. */
export const AFFILIATION_MAX_BREAKS = AFFILIATION_MAX_LINES_MANUAL - 1;

/** Max characters accepted on save, by BOTH the portal and admin. */
export const AFFILIATION_MAX_CHARS = 300;

/** The author-typed segments of a stored value — ONE implementation, shared by
 *  the validator and the renderer, so what is saved is what gets laid out.
 *  Empty segments are DROPPED, which collapses any run of newlines to a single
 *  break: a blank line in a 56px foot strip spends a line of the budget to
 *  render nothing. */
export function affiliationSegments(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Validate + normalize a raw affiliation value from a request body.
 *  @returns {{ok: true, value: string} | {ok: false, message: string}} */
export function validateAffiliation(value) {
  if (typeof value !== 'string') {
    return { ok: false, message: 'affiliation must be a string' };
  }
  // The char cap counts the WHOLE string, newlines included — it is what both
  // SPAs' `maxlength` mirrors, and a break is a character the strip pays for.
  const normalized = value.replace(/\r\n?/g, '\n');
  if (normalized.length > AFFILIATION_MAX_CHARS) {
    return { ok: false, message: `affiliation ≤${AFFILIATION_MAX_CHARS} chars` };
  }
  const segments = affiliationSegments(normalized);
  if (segments.length > AFFILIATION_MAX_LINES_MANUAL) {
    return { ok: false, message: `affiliation ≤${AFFILIATION_MAX_BREAKS} line breaks` };
  }
  return { ok: true, value: segments.join('\n') };
}
