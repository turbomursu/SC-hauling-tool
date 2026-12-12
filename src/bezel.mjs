// Where the MFD bezel buttons are, for the labels drawn on the MFD pages.
// The five buttons along each screen edge are centred at 0.5 ± spacing, ± 2 × spacing (a fraction of the page width).
// markers: [{ token: 'button14', spot: 'Bottom 2' }]; spots are 'Top|Bottom|Left|Right 1..5' (left to right, top to
// bottom) or a rocker ('Gain up', 'Contrast down', ...). Default: the WinWing MFD1 layout in mfds.json.
export const DEFAULT_SPACING = 0.15, MIN_SPACING = 0.08, MAX_SPACING = 0.18;
export const clampSpacing = s => Number.isFinite(+s) && s !== null && s !== '' ? Math.min(MAX_SPACING, Math.max(MIN_SPACING, +s)) : DEFAULT_SPACING;
export const osbPositions = (spacing = DEFAULT_SPACING) => [-2, -1, 0, 1, 2].map(i => 0.5 + i * clampSpacing(spacing));

/** @param {{ token: string, spot: string }[]} markers */
export function layoutButtons(markers, spacing = DEFAULT_SPACING) {
  const OSB = osbPositions(spacing);
  const bySpot = Object.fromEntries((markers || []).filter(m => m.spot).map(m => [m.spot, m.token]));
  /** @type {Record<string, { edge: string, f: number }>} */
  const pos = {};
  for (const [spot, t] of Object.entries(bySpot)) { const m = /^(Top|Bottom|Left|Right) (\d)$/.exec(spot); if (m) pos[t] = { edge: m[1], f: OSB[+m[2] - 1] }; }
  return { bySpot, pos };
}
