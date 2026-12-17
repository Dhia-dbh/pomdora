// ==========================================================
// draw-logo.mjs: draws Pomdora's logo as pixel art, in the companion's
// own colours, and writes every file the website and the brand need.
//
//   node scripts/draw-logo.mjs              (the logo in use: Pom)
//   node scripts/draw-logo.mjs --mark peek  (switch to the alternative)
//
// Two marks are drawn every time, so either one is always ready:
//   pom   the companion's face, pixel for pixel (the logo in use)
//   peek  the companion peeking out of its box (the alternative)
//
// Writes:
//   brand/<mark>/        SVGs (symbol, wordmark, horizontal and stacked
//                        lockups; colour, black, white), PNGs, web icons
//   brand/overview.png   every version side by side
//   public/              the favicon, app icons and manifest of --mark
//   src/lib/brand.ts     path data for the header logo, and which mark
//
// No packages needed: PNGs and the ICO are written with Node's own zlib.
// Pixel art is only ever scaled by whole numbers, so it stays sharp.
// ==========================================================
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const ROOT = new URL("../", import.meta.url);
const arg = process.argv.indexOf("--mark");
const ACTIVE = arg > 0 ? process.argv[arg + 1] : "pom";

// ---------- Colours: the companion's palette (see draw-companion.mjs) ----------
const PAL = {
  A: "#2e7d32", // stem
  B: "#4caf50", // leaves
  C: "#2b1a14", // outline, and the wordmark's ink
  D: "#e8463c", // tomato red
  E: "#b52e2a", // red, shaded side
  F: "#ff8a74", // highlight
  G: "#ffffff", // eye white
  H: "#1d1b2f", // pupil
  I: "#ff6f86", // cheeks
  J: "#5a1a1a", // mouth
  L: "#b97a43", // lid, light wood
  M: "#9a6233", // wood
  N: "#f2c14e", // gold trim
  O: "#b8861e", // lock, shaded gold
  P: "#6e4220", // dark wood band
  Q: "#1a0f0a", // inside the box
};
const INK = PAL.C;
const WHITE = "#ffffff";
const TILE = "#17162a"; // the app's night background, behind app icons

// ---------- The marks ----------
// Each mark has a full drawing and a 16 × 16 cut for favicons, plus the
// letters that turn into holes in the one-colour version.
const MARKS = {
  pom: {
    name: "Pom",
    grid: `
.......AB......
.......A.......
....BBBBBBB....
...ACBDDDBCA...
..CDDDDDDDDEC..
.CDFFDDDDDDEEC.
CDDDGGDDDGGEEEC
CDDDGHDDDHGEEEC
CDDDDDDDDDDEEEC
CDIDDDDDDDDIEEC
CDDDDJDDJDDEEEC
.CDDDDJJDDDEEC.
..CEEEEEEEEEC..
...CCEEEEECC...
.....CCCCC.....`,
    small: null, // 15 × 15 already fits a 16 px favicon
    paper: "FGJNQ",
  },
  peek: {
    name: "Peek",
    grid: `
...........AB.........
...........A..........
CCCCCCCCCCCCCCCCCCCCCC
CLMMMMMMMMMMMMMMMMMMLC
CNNNNNNNNNNNNNNNNNNNNC
CCCCCCCCCCCCCCCCCCCCCC
.QQQCDDDDDDDDDDDEEECQ.
.QQQCDDGGDDDDGGDEECQQ.
.QQQCDDGHDDDDGHDEECQQ.
.QQQCDIDDDDDDDDIEECQQ.
CCCCCCCCCCCCCCCCCCCCCC
CNMMMMMMMMNNMMMMMMMMNC
CMMMMMMMMMCNMMMMMMMMMC
CMMMMMMMMMNOMMMMMMMMMC
CPPPPPPPPPPPPPPPPPPPPC
CMMMMMMMMMMMMMMMMMMMMC
CNMMMMMMMMMMMMMMMMMMNC
CCCCCCCCCCCCCCCCCCCCCC`,
    small: `
.......AB.......
CCCCCCCCCCCCCCCC
CNNNNNNNNNNNNNNC
CCCCCCCCCCCCCCCC
.QCDDDDDDDDDECQ.
.QCDGHDDDDGHECQ.
.QCIDDDDDDDDICQ.
CCCCCCCCCCCCCCCC
CNMMMMMNNMMMMMNC
CMMMMMMCNMMMMMMC
CPPPPPPPPPPPPPPC
CMMMMMMMMMMMMMMC
CCCCCCCCCCCCCCCC`,
    // In one colour the tomato turns white, peeking out of a dark box
    paper: "DEFGIJN",
  },
};

// ---------- The wordmark: a chunky pixel font, strokes 2 pixels wide ----------
// Rows: 3 for ascenders, 8 for the x-height, 3 for descenders.
const BOWL = [
  "..######",
  ".#######",
  "##....##",
  "##....##",
  "##....##",
  "##....##",
  ".#######",
  "..######",
];
const FONT = {
  p: {
    x: [
      "######..",
      "#######.",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "#######.",
      "######..",
    ],
    down: ["##......", "##......", "##......"],
  },
  o: {
    x: [
      "..####..",
      ".######.",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      ".######.",
      "..####..",
    ],
  },
  m: {
    x: [
      "########..",
      "#########.",
      "##..##..##",
      "##..##..##",
      "##..##..##",
      "##..##..##",
      "##..##..##",
      "##..##..##",
    ],
  },
  d: { x: BOWL, up: ["......##", "......##", "......##"] },
  r: {
    x: [
      "##.####",
      "#######",
      "###....",
      "##.....",
      "##.....",
      "##.....",
      "##.....",
      "##.....",
    ],
  },
  a: { x: BOWL },
};
const WORD_TOP = 3; // the x-height starts on this row of the wordmark

function wordmark(text) {
  const rows = Array.from({ length: 14 }, () => "");
  [...text].forEach((ch, i) => {
    const g = FONT[ch];
    const w = g.x[0].length;
    for (let r = 0; r < 14; r++) {
      let s = ".".repeat(w);
      if (r < 3 && g.up) s = g.up[r];
      else if (r >= 3 && r < 11) s = g.x[r - 3];
      else if (r >= 11 && g.down) s = g.down[r - 11];
      rows[r] += s.replaceAll("#", "C") + (i < text.length - 1 ? ".." : "");
    }
  });
  return rows;
}
const WORD = wordmark("pomdora");

// ---------- Grids ----------
const parse = (g) => {
  const rows = g.replace(/^\n/, "").split("\n");
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w, "."));
};
const blank = (w, h) => Array.from({ length: h }, () => ".".repeat(w));
/** Pastes grid b onto grid a at (x, y). */
function paste(a, b, x, y) {
  return a.map((row, r) => {
    const src = b[r - y];
    if (!src) return row;
    let out = row.slice(0, x);
    for (let i = 0; i < src.length; i++)
      out += src[i] === "." ? row[x + i] : src[i];
    return out + row.slice(x + src.length);
  });
}
/** The symbol on the left, the wordmark's x-height centred on it. */
function horizontal(sym) {
  const gap = 4;
  const symH = sym.length;
  const wordY = Math.round(symH / 2 - (WORD_TOP + 4));
  const top = Math.min(0, wordY);
  const h = Math.max(symH, wordY + WORD.length) - top;
  const w = sym[0].length + gap + WORD[0].length;
  return paste(
    paste(blank(w, h), sym, 0, -top),
    WORD,
    sym[0].length + gap,
    wordY - top,
  );
}
/** The symbol centred above the wordmark. */
function stacked(sym) {
  const gap = 2;
  const w = Math.max(sym[0].length, WORD[0].length);
  const h = sym.length + gap + WORD.length;
  return paste(
    paste(blank(w, h), sym, Math.floor((w - sym[0].length) / 2), 0),
    WORD,
    Math.floor((w - WORD[0].length) / 2),
    sym.length + gap,
  );
}

// ---------- Colourings: letter → colour (or null for nothing) ----------
const colour = () => (c) => PAL[c];
/** The colour symbol, with the wordmark (outline letter C outside the
 *  symbol) in another ink: used for the version on dark backgrounds. */
const one = (ink, paper) => (c) => (paper.includes(c) ? null : ink);

// ---------- SVG ----------
/** One path per colour, one rectangle per horizontal run. */
function paths(grid, paint, dx = 0, dy = 0) {
  const byColour = new Map();
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      const fill = c === "." ? null : paint(c);
      if (fill) {
        const d = `M${x + dx} ${y + dy}h${end - x}v1h-${end - x}z`;
        byColour.set(fill, (byColour.get(fill) ?? "") + d);
      }
      x = end;
    }
  });
  return [...byColour].map(([fill, d]) => ({ fill, d }));
}
function svg(layers, w, h, title) {
  const body = layers
    .flatMap(({ grid, paint, dx, dy }) => paths(grid, paint, dx, dy))
    .map(({ fill, d }) => `  <path fill="${fill}" d="${d}"/>`)
    .join("\n");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 8}" height="${h * 8}" shape-rendering="crispEdges" role="img">\n` +
    `  <title>${title}</title>\n${body}\n</svg>\n`
  );
}

// ---------- Rasters ----------
const rgba = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255);
class Canvas {
  constructor(w, h, bg = null) {
    this.w = w;
    this.h = h;
    this.data = Buffer.alloc(w * h * 4);
    if (bg) this.rect(0, 0, w, h, bg);
  }
  rect(x, y, w, h, hex) {
    const c = rgba(hex);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++)
        this.data.set(c, (j * this.w + i) * 4);
  }
  draw(grid, paint, x, y, scale) {
    grid.forEach((row, r) =>
      [...row].forEach((c, i) => {
        const fill = c === "." ? null : paint(c);
        if (fill) this.rect(x + i * scale, y + r * scale, scale, scale, fill);
      }),
    );
  }
  png() {
    const raw = Buffer.concat(
      Array.from({ length: this.h }, (_, y) =>
        Buffer.concat([
          Buffer.from([0]),
          this.data.subarray(y * this.w * 4, (y + 1) * this.w * 4),
        ]),
      ),
    );
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.w, 0);
    ihdr.writeUInt32BE(this.h, 4);
    ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]);
  }
}
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/** An ICO holding PNG images (every browser since IE Vista reads these). */
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head[e] = size % 256;
    head[e + 1] = size % 256;
    head.writeUInt16LE(1, e + 4); // planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

/** The mark scaled by a whole number into a size × size square: the full
 *  drawing, or the 16 px cut when that fills the square much better. */
function icon(mark, size, { bg = null, fill = 1 } = {}) {
  const options = [parse(mark.grid), mark.small && parse(mark.small)]
    .filter(Boolean)
    .map((grid) => {
      const dim = Math.max(grid.length, grid[0].length);
      return { grid, dim, scale: Math.floor((size * fill) / dim) };
    });
  const [full, small] = options;
  const pick =
    !small ||
    (full.scale >= 1 && full.scale * full.dim >= 0.85 * small.scale * small.dim)
      ? full
      : small;
  const { grid, scale } = pick;
  const c = new Canvas(size, size, bg);
  c.draw(
    grid,
    colour(),
    Math.floor((size - grid[0].length * scale) / 2),
    Math.floor((size - grid.length * scale) / 2),
    scale,
  );
  return c.png();
}

// ---------- Write everything ----------
const out = (path, data) => {
  const url = new URL(path, ROOT);
  mkdirSync(new URL("./", url), { recursive: true });
  writeFileSync(url, data);
};

const brandTs = {};
for (const [key, mark] of Object.entries(MARKS)) {
  const sym = parse(mark.grid);
  const dir = `brand/${key}/`;
  const layouts = {
    symbol: sym,
    horizontal: horizontal(sym),
    stacked: stacked(sym),
    wordmark: WORD,
  };
  // In a lockup the wordmark is every C outside the symbol's box
  const symW = sym[0].length;
  const inSymbol = (name, x, y) =>
    name === "symbol" ||
    (name === "horizontal" && x < symW) ||
    (name === "stacked" && y < sym.length);

  for (const [name, grid] of Object.entries(layouts)) {
    const w = grid[0].length;
    const h = grid.length;
    const title =
      name === "wordmark" ? "Pomdora" : `Pomdora logo (${mark.name})`;
    // Colour, with the wordmark in ink (light backgrounds) or white (dark)
    for (const [suffix, wordInk] of [
      ["", INK],
      ["-on-dark", WHITE],
    ]) {
      if (name === "symbol" && suffix) continue; // no wordmark to recolour
      const split = (keep) =>
        grid.map((row, y) =>
          [...row]
            .map((c, x) => (inSymbol(name, x, y) === keep ? c : "."))
            .join(""),
        );
      const layers = [
        { grid: split(true), paint: colour(), dx: 0, dy: 0 },
        { grid: split(false), paint: () => wordInk, dx: 0, dy: 0 },
      ];
      out(`${dir}${name}${suffix}.svg`, svg(layers, w, h, title));
      {
        const scale = name === "symbol" ? 32 : 12;
        const c = new Canvas(w * scale, h * scale);
        c.draw(split(true), colour(), 0, 0, scale);
        c.draw(split(false), () => wordInk, 0, 0, scale);
        out(`${dir}png/${name}${suffix}@${scale}x.png`, c.png());
      }
    }
    // One colour: black, and white for dark backgrounds
    for (const [suffix, ink] of [
      ["-black", "#000000"],
      ["-white", WHITE],
    ]) {
      const paint = (c) => (mark.paper.includes(c) ? null : ink);
      out(
        `${dir}${name}${suffix}.svg`,
        svg([{ grid, paint, dx: 0, dy: 0 }], w, h, title),
      );
    }
  }

  // Web icons: crisp at their real sizes
  const web = {
    "favicon.ico": ico(
      [16, 32, 48].map((size) => ({ size, data: icon(mark, size) })),
    ),
    "icon-32.png": icon(mark, 32),
    "apple-touch-icon.png": icon(mark, 180, { bg: TILE, fill: 0.72 }),
    "icon-192.png": icon(mark, 192, { bg: TILE, fill: 0.72 }),
    "icon-512.png": icon(mark, 512, { bg: TILE, fill: 0.72 }),
  };
  for (const [file, data] of Object.entries(web)) {
    out(`${dir}web/${file}`, data);
    if (key === ACTIVE) out(`public/${file}`, data);
  }

  const hz = layouts.horizontal;
  brandTs[key] = {
    name: mark.name,
    w: hz[0].length,
    h: hz.length,
    symbolW: symW,
    symbol: paths(
      hz.map((row) => row.slice(0, symW) + ".".repeat(row.length - symW)),
      colour(),
    ),
    word: paths(
      hz.map((row) => ".".repeat(symW) + row.slice(symW)),
      () => "currentColor",
    )[0].d,
  };
}

if (!MARKS[ACTIVE])
  throw new Error(`Unknown mark "${ACTIVE}": use pom or peek`);
out(
  "public/site.webmanifest",
  JSON.stringify(
    {
      name: "Pomdora",
      short_name: "Pomdora",
      description: "A pomodoro timer with a pixel-art tomato companion.",
      start_url: "./",
      display: "standalone",
      background_color: TILE,
      theme_color: TILE,
      icons: [
        {
          src: "icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
      ],
    },
    null,
    2,
  ) + "\n",
);

out(
  "src/lib/brand.ts",
  `// Generated by scripts/draw-logo.mjs: run \`npm run draw:logo\` instead of
// editing. The header logo's path data, in pixels (draw at whole-number
// scales only). The symbol keeps its colours; the wordmark is currentColor.

export type Logo = {
  name: string;
  w: number;
  h: number;
  /** The symbol's width; the wordmark starts 4 pixels after it. */
  symbolW: number;
  symbol: { fill: string; d: string }[];
  word: string;
};

export const logos: Record<"pom" | "peek", Logo> = ${JSON.stringify(brandTs, null, 2)};

/** The logo in use. Switch with \`npm run draw:logo -- --mark peek\`. */
export const logo: Logo = logos.${ACTIVE};
`,
);

// ---------- An overview of every version, for brand/README.md ----------
{
  const S = 4;
  const cream = "#faf8f4";
  const rows = Object.values(MARKS).map((mark) => {
    const sym = parse(mark.grid);
    const hz = horizontal(sym);
    const st = stacked(sym);
    return { mark, sym, hz, st };
  });
  const colW = Math.max(...rows.map((r) => r.hz[0].length)) * S + 48;
  const W =
    colW * 2 + Math.max(...rows.map((r) => r.st[0].length)) * S + 48 + 400;
  const rowH = Math.max(...rows.map((r) => r.st.length)) * S + 48;
  const c = new Canvas(W, rowH * rows.length, cream);
  rows.forEach(({ mark, sym, hz, st }, i) => {
    const y = i * rowH;
    const symW = sym[0].length;
    const half = (g, keep, cut) =>
      g.map((row, r) =>
        [...row]
          .map((ch, x) => ((cut(x, r) ? keep : !keep) ? ch : "."))
          .join(""),
      );
    const hzCut = (x) => x < symW;
    c.draw(half(hz, true, hzCut), colour(), 24, y + 24, S);
    c.draw(half(hz, false, hzCut), () => INK, 24, y + 24, S);
    c.rect(colW, y, colW, rowH, TILE);
    c.draw(half(hz, true, hzCut), colour(), colW + 24, y + 24, S);
    c.draw(half(hz, false, hzCut), () => WHITE, colW + 24, y + 24, S);
    const stCut = (x, r) => r < sym.length;
    c.draw(half(st, true, stCut), colour(), colW * 2 + 24, y + 24, S);
    c.draw(half(st, false, stCut), () => INK, colW * 2 + 24, y + 24, S);
    const x4 = colW * 2 + st[0].length * S + 72;
    c.draw(sym, one("#000000", mark.paper), x4, y + 24, S);
    c.rect(x4 + symW * S + 24, y, symW * S + 48, rowH, "#000000");
    c.draw(sym, one(WHITE, mark.paper), x4 + symW * S + 48, y + 24, S);
    // True sizes: 1×, 2×
    c.draw(sym, colour(), x4, y + 24 + sym.length * S + 24, 1);
    c.draw(sym, colour(), x4 + symW + 16, y + 24 + sym.length * S + 24, 2);
  });
  out("brand/overview.png", c.png());
}

console.log(`Drew the logo (in use: ${MARKS[ACTIVE].name}).`);
