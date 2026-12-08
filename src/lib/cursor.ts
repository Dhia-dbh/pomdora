// ==========================================================
// cursor.ts: the cursors, drawn as SVG, and how a bitten one heals.
// The shape follows the reference: a soft, rounded triangle with a
// thick outline, tip at the top left, its lower edge gently curved in.
// ==========================================================

/** How bitten the cursor is: 0 = just bitten, 1–3 healing, 4 = whole. */
export type BiteStage = 0 | 1 | 2 | 3 | 4;
export const WHOLE: BiteStage = 4;

export const FLAVOURS = {
  classic: { name: "Classic", fill: "#141414", rim: "#ffffff", price: 0 },
  strawberry: {
    name: "Strawberry",
    fill: "#e8445a",
    rim: "#fff3f4",
    price: 50,
  },
  mint: { name: "Mint", fill: "#3fbf8f", rim: "#f2fff9", price: 50 },
  blueberry: { name: "Blueberry", fill: "#4b56c8", rim: "#f3f4ff", price: 80 },
  chocolate: { name: "Chocolate", fill: "#5a3825", rim: "#fff6ef", price: 120 },
  golden: { name: "Golden", fill: "#e2a91c", rim: "#fff8e1", price: 300 },
} as const;

export type Flavour = keyof typeof FLAVOURS;

/** The cursor's tip, the point that clicks. */
export const HOTSPOT = { x: 4, y: 3 };

/** The cursor's outline, on a 32 × 32 grid. */
const SHAPE = "M5 3.5 27 16Q17.5 18.5 14.5 28Z";

/** Bite marks on the curved edge: three big scoops, [x, y, r]. */
const BITE = [
  [25, 18, 5.4],
  [20.5, 23, 5.8],
  [15.5, 27, 5],
] as const;

/** The bite at a stage: full size when just bitten, gone when whole. */
function biteCircles(stage: BiteStage, extra: number): string {
  const size = (WHOLE - stage) / WHOLE;
  if (size === 0) return "";
  return BITE.map(
    ([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${(r * size + extra).toFixed(2)}" fill="black"/>`,
  ).join("");
}

/** The cursor as an SVG image. */
export function cursorSvg(flavour: Flavour, stage: BiteStage): string {
  const { fill, rim } = FLAVOURS[flavour];
  const mask = (id: string, extra: number) =>
    `<mask id="${id}"><rect width="32" height="32" fill="white"/>${biteCircles(stage, extra)}</mask>`;
  // A dark hairline outside the rim keeps light flavours visible on white
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">` +
    `<defs>${mask("a", 0)}${mask("b", 1.8)}</defs>` +
    `<g mask="url(#a)"><path d="${SHAPE}" fill="#000" fill-opacity=".45" stroke="#000" stroke-opacity=".45" stroke-width="6.6" stroke-linejoin="round"/>` +
    `<path d="${SHAPE}" fill="${rim}" stroke="${rim}" stroke-width="5" stroke-linejoin="round"/></g>` +
    `<path d="${SHAPE}" fill="${fill}" stroke="${fill}" stroke-width="1.6" stroke-linejoin="round" mask="url(#b)"/>` +
    `</svg>`
  );
}

/**
 * The piece a bite takes off a whole cursor (what the companion eats):
 * the cursor itself, cut to the bite marks. Same 32 × 32 grid, so it sits
 * exactly where it was torn from.
 */
export function pieceSvg(flavour: Flavour): string {
  const { fill, rim } = FLAVOURS[flavour];
  // The same cuts as the bitten cursor: the fill goes a little deeper
  const clip = (id: string, extra: number) =>
    `<clipPath id="${id}">${BITE.map(
      ([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + extra}"/>`,
    ).join("")}</clipPath>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">` +
    `<defs>${clip("a", 0)}${clip("b", 1.8)}</defs>` +
    `<path d="${SHAPE}" fill="${rim}" stroke="${rim}" stroke-width="5" stroke-linejoin="round" clip-path="url(#a)"/>` +
    `<path d="${SHAPE}" fill="${fill}" stroke="${fill}" stroke-width="1.6" stroke-linejoin="round" clip-path="url(#b)"/>` +
    `</svg>`
  );
}

/** Where the bitten piece's middle is, on the cursor's 32 × 32 grid. */
export const PIECE_MIDDLE = { x: 21, y: 22 };

/** A CSS `cursor` value, with the hotspot on the tip. */
export function cursorCss(flavour: Flavour, stage: BiteStage): string {
  const url = `data:image/svg+xml,${encodeURIComponent(cursorSvg(flavour, stage))}`;
  return `url("${url}") ${HOTSPOT.x} ${HOTSPOT.y}, auto`;
}

/**
 * Healing, one tick at a time: a bitten cursor heals one stage each time
 * a running focus session passes a quarter (25, 50, 75 %), and is whole
 * once the session is done. `quarter` is the last quarter seen.
 */
export function heal(
  stage: BiteStage,
  quarter: number,
  phase: string,
  progress: number,
): { stage: BiteStage; quarter: number } {
  if (phase === "focus-done") return { stage: WHOLE, quarter: 0 };
  if (phase === "paused") return { stage, quarter }; // carry on after the pause
  if (phase !== "focus") return { stage, quarter: 0 };
  const now = Math.min(3, Math.floor(progress * 4));
  const passed = now > quarter && stage < 3; // a new quarter mark
  return { stage: passed ? ((stage + 1) as BiteStage) : stage, quarter: now };
}
