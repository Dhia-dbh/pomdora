// ==========================================================
// cursor.ts: the cursors, drawn as SVG, and how a bitten one heals.
// The shape follows the reference: a soft, rounded triangle with a
// thick outline, tip at the top left, its lower edge gently curved in.
// A bite takes its wing, leaving tooth marks along the edge, and the
// outline follows the bite, so a bitten cursor reads as one at a glance.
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

type Point = readonly [x: number, y: number];
type Tooth = readonly [x: number, y: number, r: number];

/** The cursor's corners on a 32 × 32 grid, and the bend of its lower edge. */
const TIP: Point = [5, 3.5];
const WING: Point = [27, 16];
const BEND: Point = [17.5, 18.5];
const FOOT: Point = [14.5, 28];

/** A point as SVG path numbers. */
const at = ([x, y]: Point) => `${+x.toFixed(2)} ${+y.toFixed(2)}`;

/** The whole cursor's outline. */
const SHAPE = `M${at(TIP)} ${at(WING)}Q${at(BEND)} ${at(FOOT)}Z`;

/**
 * The bite at each stage, as tooth marks [x, y, r] from the top edge round
 * to the lower edge. Just bitten, the whole wing is gone (a third of the
 * cursor), so it leans; each stage of healing grows some of it back.
 */
const TEETH: readonly (readonly Tooth[])[] = [
  [
    [21.8, 13.1, 2.9],
    [18.8, 17.1, 2.9],
    [17.5, 21.9, 2.9],
  ],
  [
    [22.5, 13.6, 2.4],
    [20, 16.8, 2.4],
    [18.7, 20.6, 2.4],
  ],
  [
    [24, 14.3, 2.8],
    [21.8, 18.2, 2.8],
  ],
  [[25, 15.9, 2.8]],
];

const lerp = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
const topEdge = (s: number) => lerp(TIP, WING, s);
/** The curved lower edge, from the wing (0) to the foot (1). */
const lowerEdge = (t: number) =>
  lerp(lerp(WING, BEND, t), lerp(BEND, FOOT, t), t);
const inTooth = ([x, y]: Point, [tx, ty, r]: Tooth) =>
  Math.hypot(x - tx, y - ty) < r;

/** How far along an edge, walking from `from` to `to`, a tooth first cuts in. */
function cut(
  edge: (s: number) => Point,
  tooth: Tooth,
  from: number,
  to: number,
): number {
  const step = (to - from) / 100;
  let s = from;
  for (let i = 0; i < 100 && !inTooth(edge(s + step), tooth); i++) s += step;
  // Then narrow it down, between the last step outside and the first inside
  let [outside, inside] = [s, s + step];
  for (let i = 0; i < 20; i++) {
    const mid = (outside + inside) / 2;
    if (inTooth(edge(mid), tooth)) inside = mid;
    else outside = mid;
  }
  return inside;
}

/** Where two neighbouring teeth meet: the point between them, toward the tip. */
function cusp([x1, y1, r1]: Tooth, [x2, y2, r2]: Tooth): Point {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(r1 * r1 - a * a);
  const [mx, my] = [x1 + (a * (x2 - x1)) / d, y1 + (a * (y2 - y1)) / d];
  const [hx, hy] = [(h * (y2 - y1)) / d, (h * (x2 - x1)) / d];
  const p: Point = [mx + hx, my - hy];
  const q: Point = [mx - hx, my + hy];
  const toTip = ([x, y]: Point) => Math.hypot(x - TIP[0], y - TIP[1]);
  return toTip(p) < toTip(q) ? p : q;
}

/**
 * The bite line: in from the top edge at `start`, then tooth by tooth (each
 * a scoop bowing into the cursor) to the lower edge, which it meets at `t`.
 */
function biteLine(teeth: readonly Tooth[]) {
  const start = topEdge(cut(topEdge, teeth[0], 0, 1));
  const t = cut(lowerEdge, teeth[teeth.length - 1], 1, 0);
  const marks = teeth.map(([, , r], i) => {
    const to =
      i < teeth.length - 1 ? cusp(teeth[i], teeth[i + 1]) : lowerEdge(t);
    return `A${r} ${r} 0 0 0 ${at(to)}`;
  });
  return { start, marks: marks.join(""), t };
}

/** The outline at a stage: whole, or bitten (the tip is never touched). */
function outline(stage: BiteStage): string {
  if (stage === WHOLE) return SHAPE;
  const { start, marks, t } = biteLine(TEETH[stage]);
  // Then the rest of the lower edge, from the bite down to the foot
  return `M${at(TIP)} ${at(start)}${marks}Q${at(lerp(BEND, FOOT, t))} ${at(FOOT)}Z`;
}

/** The cursor drawn along an outline: hairline, rim, then the fill. */
function layers(d: string, flavour: Flavour): string {
  const { fill, rim } = FLAVOURS[flavour];
  // A dark hairline outside the rim keeps light flavours visible on white
  return (
    `<path d="${d}" fill="#000" fill-opacity=".45" stroke="#000" stroke-opacity=".45" stroke-width="6.6" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="${rim}" stroke="${rim}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="${fill}" stroke="${fill}" stroke-width="1.6" stroke-linejoin="round"/>`
  );
}

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${body}</svg>`;

/** The cursor as an SVG image. */
export function cursorSvg(flavour: Flavour, stage: BiteStage): string {
  return svg(layers(outline(stage), flavour));
}

/**
 * The piece a bite takes off a whole cursor (what the companion eats):
 * the whole cursor, cut along the bite line. Same 32 × 32 grid, so it sits
 * exactly where it was torn from.
 */
export function pieceSvg(flavour: Flavour): string {
  const { start, marks } = biteLine(TEETH[0]);
  // Everything on the wing's side of the bite line
  const side = `M${at(start)}${marks}L32 32 32 0Z`;
  return svg(
    `<defs><clipPath id="a"><path d="${side}"/></clipPath></defs>` +
      `<g clip-path="url(#a)">${layers(SHAPE, flavour)}</g>`,
  );
}

/** Where the bitten piece's middle is, on the cursor's 32 × 32 grid. */
export const PIECE_MIDDLE = { x: 20, y: 17 };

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
