// ==========================================================
// draw-companion.mjs: draws the first version of the companion, a
// tomato living in Pandora's box, as a 32 × 32 pixel-art sprite sheet.
//
//   node scripts/draw-companion.mjs
//
// Writes src/lib/companion/tomato.png and tomato.json (Aseprite's
// "Array" export format, with one tag per animation, and a "head" slice
// marking the top of the tomato's head in every frame, where hats go).
// Also writes the box skins (tomato-<skin>.png, same frames, other
// colours) and hats.png / hats.json for the shop's cosmetics. From here on, the
// PNG can be edited by hand in Aseprite, LibreSprite, Pixelorama or Piskel:
// keep the 32 × 32 grid, 8 frames per row, and the JSON keeps working.
// No packages needed: the PNG is written with Node's own zlib.
// ==========================================================
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const SIZE = 32;
const COLUMNS = 8;

const C = {
  line: "#2b1a14",
  wood: "#9a6233",
  woodDark: "#6e4220",
  woodLight: "#b97a43",
  inside: "#1a0f0a",
  gold: "#f2c14e",
  goldDark: "#b8861e",
  red: "#e8463c",
  redDark: "#b52e2a",
  redLight: "#ff8a74",
  leaf: "#4caf50",
  leafDark: "#2e7d32",
  white: "#ffffff",
  eye: "#1d1b2f",
  mouth: "#5a1a1a",
  tongue: "#ff8fa3",
  cheek: "#ff6f86",
  sweat: "#8ecae6",
  zzz: "#9aa7ff",
};

// ---------- A tiny canvas ----------
class Frame {
  px = new Map(); // "x,y" -> colour
  head = null; // the top of the tomato's head: where a hat sits
  constructor(w = SIZE, h = SIZE) {
    this.w = w;
    this.h = h;
  }
  set(x, y, color) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h)
      this.px.set(`${x},${y}`, color);
  }
  get(x, y) {
    return this.px.get(`${x},${y}`);
  }
  rect(x0, y0, x1, y1, color) {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) this.set(x, y, color);
  }
}

// ---------- The box ----------
/** The box; `inside` draws what's in it, between its dark inside and its front. */
function box(f, lift = 0, inside = () => {}) {
  // Inside, seen through the gap when the lid is up
  if (lift > 0) f.rect(7, 22 - lift + 1, 24, 22, C.inside);
  inside(f);
  // Body
  f.rect(7, 23, 24, 30, C.wood);
  f.rect(7, 27, 24, 27, C.woodDark); // a plank line
  f.rect(7, 23, 24, 23, C.line);
  f.rect(7, 30, 24, 30, C.line);
  f.rect(6, 23, 6, 30, C.line);
  f.rect(25, 23, 25, 30, C.line);
  // Gold corners and the lock
  for (const [x, y] of [
    [7, 24],
    [24, 24],
    [7, 29],
    [24, 29],
  ])
    f.set(x, y, C.gold);
  f.rect(15, 24, 16, 26, C.gold);
  f.set(15, 25, C.line);
  f.set(16, 26, C.goldDark);
  // Lid
  const top = 19 - lift;
  f.rect(6, top, 25, top + 3, C.woodLight);
  f.rect(6, top + 2, 25, top + 2, C.gold); // the gold band
  f.rect(6, top, 25, top, C.line);
  f.rect(6, top + 3, 25, top + 3, C.line);
  f.rect(5, top, 5, top + 3, C.line);
  f.rect(26, top, 26, top + 3, C.line);
  f.rect(7, top + 1, 24, top + 1, C.wood);
}

// ---------- The tomato ----------
function tomato(f, cx, cy, o = {}) {
  const { rx = 7, ry = 6, eyes = "open", mouth = "smile", arms = "none" } = o;
  const inside = (x, y) =>
    ((x - cx) / (rx + 0.5)) ** 2 + ((y - cy) / (ry + 0.5)) ** 2 <= 1;
  for (let y = cy - ry - 1; y <= cy + ry + 1; y++) {
    for (let x = cx - rx - 1; x <= cx + rx + 1; x++) {
      if (!inside(x, y)) continue;
      const edge =
        !inside(x - 1, y) ||
        !inside(x + 1, y) ||
        !inside(x, y - 1) ||
        !inside(x, y + 1);
      const shade = x - cx > rx * 0.45 || y - cy > ry * 0.6;
      f.set(x, y, edge ? C.line : shade ? C.redDark : C.red);
    }
  }
  f.rect(
    cx - Math.round(rx * 0.55),
    cy - Math.round(ry * 0.55),
    cx - Math.round(rx * 0.55) + 1,
    cy - Math.round(ry * 0.55),
    C.redLight,
  );
  // Leaves and stem
  const t = cy - ry;
  f.head = { x: cx, y: t - 1 };
  f.rect(cx - 3, t, cx + 3, t, C.leaf);
  f.set(cx - 2, t + 1, C.leaf);
  f.set(cx + 2, t + 1, C.leaf);
  f.set(cx - 4, t + 1, C.leafDark);
  f.set(cx + 4, t + 1, C.leafDark);
  f.set(cx, t - 1, C.leafDark);
  f.set(cx, t - 2, C.leafDark);
  f.set(cx + 1, t - 2, C.leaf);
  // Cheeks
  f.set(cx - 5, cy + 1, C.cheek);
  f.set(cx + 4, cy + 1, C.cheek);
  // Eyes
  for (const [ex, side] of [
    [cx - 3, -1],
    [cx + 2, 1],
  ]) {
    const ey = cy - 1;
    if (eyes === "open" || eyes === "left" || eyes === "right") {
      f.rect(ex, ey - 1, ex + 1, ey, C.white);
      const look =
        eyes === "left" ? 0 : eyes === "right" ? 1 : side < 0 ? 1 : 0;
      f.set(ex + look, ey, C.eye);
    } else if (eyes === "wide") {
      f.rect(ex, ey - 2, ex + 1, ey, C.white);
      f.set(ex + (side < 0 ? 1 : 0), ey - 1, C.eye);
    } else if (eyes === "woozy" || eyes === "woozy2") {
      // Dizzy: one eye wide and rolling, the other half shut, in turns
      const wide = (eyes === "woozy") === side < 0;
      if (wide) {
        f.rect(ex, ey - 2, ex + 1, ey, C.white);
        f.set(ex + (eyes === "woozy" ? 1 : 0), ey - 2, C.eye);
      } else {
        f.set(ex, ey - 1, C.eye);
        f.set(ex + 1, ey, C.eye);
      }
    } else if (eyes === "happy") {
      f.set(ex, ey, C.eye);
      f.set(ex + 1, ey - 1, C.eye);
      f.set(ex + 2 - (side > 0 ? 2 : 0), ey, C.eye);
    } else {
      f.rect(ex, ey, ex + 1, ey, C.eye); // closed
    }
  }
  // Mouth
  const my = cy + 2;
  if (mouth === "smile") {
    f.set(cx - 2, my, C.mouth);
    f.rect(cx - 1, my + 1, cx, my + 1, C.mouth);
    f.set(cx + 1, my, C.mouth);
  } else if (mouth === "open") {
    f.rect(cx - 1, my, cx, my + 2, C.mouth);
    f.rect(cx - 1, my + 2, cx, my + 2, C.tongue);
  } else if (mouth === "chomp") {
    f.rect(cx - 3, my - 1, cx + 2, my + 2, C.mouth);
    for (let x = cx - 3; x <= cx + 2; x += 2) f.set(x, my - 1, C.white); // teeth
    f.rect(cx - 1, my + 2, cx, my + 2, C.tongue);
  } else if (mouth === "wobbly") {
    f.set(cx - 2, my + 1, C.mouth);
    f.set(cx - 1, my, C.mouth);
    f.set(cx, my + 1, C.mouth);
    f.set(cx + 1, my, C.mouth);
  } else if (mouth === "flat") {
    f.rect(cx - 1, my + 1, cx + 1, my + 1, C.mouth);
  } else if (mouth === "tongue-left" || mouth === "tongue-right") {
    f.rect(cx - 2, my, cx + 1, my, C.mouth);
    const tx = mouth === "tongue-left" ? cx - 2 : cx + 1;
    f.rect(tx, my + 1, tx, my + 2, C.tongue);
  }
  // Little arms
  if (arms === "up") {
    f.rect(cx - rx - 2, cy - 4, cx - rx - 1, cy - 3, C.red);
    f.set(cx - rx - 2, cy - 5, C.line);
    f.rect(cx + rx + 1, cy - 4, cx + rx + 2, cy - 3, C.red);
    f.set(cx + rx + 2, cy - 5, C.line);
  }
}

function sweat(f, x, y) {
  f.set(x, y, C.sweat);
  f.rect(x - 1, y + 1, x + 1, y + 2, C.sweat);
  f.set(x, y + 3, C.sweat);
}

function zzz(f, x, y, size) {
  // A pixel "z"
  f.rect(x, y, x + size, y, C.zzz);
  for (let i = 1; i < size; i++) f.set(x + size - i, y + i, C.zzz);
  f.rect(x, y + size, x + size, y + size, C.zzz);
}

function shadow(f, cx, w) {
  f.rect(cx - w, 30, cx + w, 30, "#00000040");
}

// ---------- The frames ----------
const frames = [];
const tags = [];
function anim(name, list, direction = "forward") {
  const from = frames.length;
  for (const [draw, duration] of list) frames.push({ draw, duration });
  tags.push({ name, from, to: frames.length - 1, direction });
}

const SIT = 12; // the tomato's centre when sitting on the lid
const inBox = (lift, eyes) => (f) =>
  box(f, lift, () => tomato(f, 16, 21, { eyes, mouth: "smile" }));

anim("box", [[(f) => box(f), 1000]]);
anim("idle", [
  [inBox(1, "closed"), 1400],
  [inBox(4, "left"), 900],
  [inBox(4, "right"), 900],
  [inBox(4, "closed"), 140],
  [inBox(4, "open"), 700],
  [inBox(2, "open"), 500],
]);
anim("peek", [
  [inBox(3, "open"), 120],
  [
    (f) => box(f, 7, () => tomato(f, 16, 16, { eyes: "wide", mouth: "open" })),
    140,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT - 2, { eyes: "happy", mouth: "open", arms: "up" });
    },
    260,
  ],
]);
anim("sit", [
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT);
    },
    1600,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "closed" });
    },
    140,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT);
    },
    900,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT - 1, { eyes: "left" });
    },
    700,
  ],
]);
anim("cheer", [
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "happy", mouth: "open", arms: "up" });
    },
    160,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT - 3, { eyes: "happy", mouth: "open", arms: "up" });
    },
    160,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "happy", mouth: "smile", arms: "up" });
    },
    160,
  ],
]);
anim("nap", [
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT + 1, { eyes: "closed", mouth: "flat", ry: 5 });
      zzz(f, 24, 4, 2);
    },
    700,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT + 1, { eyes: "closed", mouth: "flat", ry: 5 });
      zzz(f, 24, 4, 2);
      zzz(f, 27, 0, 3);
    },
    700,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT + 1, { eyes: "closed", mouth: "open", ry: 5 });
      zzz(f, 27, 0, 3);
    },
    700,
  ],
]);
anim("nervous", [
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "wide", mouth: "flat" });
      sweat(f, 25, 3);
    },
    90,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 17, SIT, { eyes: "wide", mouth: "flat" });
      sweat(f, 26, 4);
    },
    90,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 15, SIT, { eyes: "wide", mouth: "flat" });
      sweat(f, 25, 5);
    },
    90,
  ],
]);
anim("lick", [
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "happy", mouth: "tongue-right" });
    },
    220,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "happy", mouth: "tongue-left" });
    },
    220,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "happy", mouth: "tongue-right" });
    },
    220,
  ],
  [
    (f) => {
      box(f);
      tomato(f, 16, SIT, { eyes: "happy", mouth: "smile" });
    },
    500,
  ],
]);
// Without the box: hopping after the cursor, and biting it
anim("hop", [
  [
    (f) => {
      shadow(f, 16, 5);
      tomato(f, 16, 24, { rx: 8, ry: 5, eyes: "wide", mouth: "tongue-right" });
    },
    110,
  ],
  [
    (f) => {
      shadow(f, 16, 3);
      tomato(f, 16, 15, {
        rx: 6,
        ry: 7,
        eyes: "wide",
        mouth: "open",
        arms: "up",
      });
    },
    150,
  ],
  [
    (f) => {
      shadow(f, 16, 4);
      tomato(f, 16, 21, { eyes: "wide", mouth: "tongue-left" });
    },
    110,
  ],
]);
anim("chomp", [
  [
    (f) => {
      shadow(f, 16, 5);
      tomato(f, 16, 21, { eyes: "wide", mouth: "chomp" });
    },
    90,
  ],
  [
    (f) => {
      shadow(f, 16, 5);
      tomato(f, 16, 22, { rx: 8, ry: 5, eyes: "closed", mouth: "flat" });
    },
    90,
  ],
  [
    (f) => {
      shadow(f, 16, 5);
      tomato(f, 16, 21, { eyes: "wide", mouth: "chomp" });
    },
    90,
  ],
  [
    (f) => {
      shadow(f, 16, 5);
      tomato(f, 16, 22, { rx: 8, ry: 5, eyes: "happy", mouth: "smile" });
    },
    400,
  ],
]);

// Without the box, standing somewhere on the page and looking around
const standing =
  (eyes, mouth = "smile") =>
  (f) => {
    shadow(f, 16, 5);
    tomato(f, 16, 24, { eyes, mouth });
  };
anim("stand", [
  [standing("open"), 1400],
  [standing("closed"), 140],
  [standing("left"), 900],
  [standing("open"), 600],
  [standing("right"), 900],
  [standing("happy", "open"), 500],
]);

// Picked up, thrown, and floating down under its parachute
anim("held", [
  [(f) => tomato(f, 16, 18, { eyes: "wide", mouth: "open", arms: "up" }), 160],
  [
    (f) =>
      tomato(f, 16, 19, {
        rx: 6,
        ry: 7,
        eyes: "wide",
        mouth: "open",
        arms: "up",
      }),
    160,
  ],
]);
anim("fall", [
  [
    (f) =>
      tomato(f, 16, 20, {
        rx: 6,
        ry: 7,
        eyes: "wide",
        mouth: "chomp",
        arms: "up",
      }),
    90,
  ],
  [
    (f) =>
      tomato(f, 16, 20, {
        rx: 7,
        ry: 6,
        eyes: "wide",
        mouth: "open",
        arms: "up",
      }),
    90,
  ],
]);
anim("float", [
  [
    (f) => tomato(f, 16, 22, { eyes: "happy", mouth: "smile", arms: "up" }),
    500,
  ],
  [(f) => tomato(f, 16, 22, { eyes: "happy", mouth: "open", arms: "up" }), 500],
]);

// Knocked off balance: dizzy on the ground (the stars are drawn by the app)
anim("dizzy", [
  [
    (f) => {
      shadow(f, 16, 5);
      tomato(f, 15, 24, { eyes: "woozy", mouth: "wobbly" });
    },
    260,
  ],
  [
    (f) => {
      shadow(f, 16, 5);
      tomato(f, 17, 24, { eyes: "woozy2", mouth: "wobbly" });
    },
    260,
  ],
]);

// Flying home on a jetpack: two tanks behind it, flames flickering below
function jetpack(f, cx, cy, flame) {
  for (const x of [cx - 9, cx + 7]) {
    f.rect(x, cy - 3, x + 2, cy + 3, "#9aa3b5");
    f.rect(x + 2, cy - 3, x + 2, cy + 3, "#6b7384");
    f.rect(x, cy - 4, x + 2, cy - 4, C.line);
    f.rect(x - 1, cy - 3, x - 1, cy + 3, C.line);
    f.rect(x + 3, cy - 3, x + 3, cy + 3, C.line);
    f.rect(x, cy + 4, x + 2, cy + 4, C.line);
    // The flame: long and short, in turns
    f.rect(x, cy + 5, x + 2, cy + 5, "#ffd166");
    f.set(x + 1, cy + 6, "#ff8a3d");
    if (flame) {
      f.rect(x, cy + 6, x + 2, cy + 6, "#ff8a3d");
      f.set(x + 1, cy + 7, "#ff5a36");
      f.set(x + 1, cy + 8, "#ff5a36");
    }
  }
}
anim("jet", [
  [
    (f) => {
      jetpack(f, 16, 21, true);
      tomato(f, 16, 20, { eyes: "happy", mouth: "open" });
    },
    90,
  ],
  [
    (f) => {
      jetpack(f, 16, 21, false);
      tomato(f, 16, 20, { eyes: "happy", mouth: "open" });
    },
    90,
  ],
]);

// ---------- Box skins: the same frames, other colours ----------
const SKINS = {
  wood: {},
  gold: {
    wood: "#d9a530",
    woodDark: "#a6761a",
    woodLight: "#f2c14e",
    gold: "#fff1b8",
    goldDark: "#c9962a",
  },
  sea: {
    wood: "#2f7f9e",
    woodDark: "#1f5a73",
    woodLight: "#4fa3c2",
    gold: "#f2e3b3",
    goldDark: "#c9b57a",
  },
  night: {
    wood: "#3b3a78",
    woodDark: "#2a2958",
    woodLight: "#5856a8",
    gold: "#ffe08a",
    goldDark: "#c9a94f",
  },
};

// ---------- Hats: drawn around their anchor, the bottom middle ----------
const HAT_W = 16;
const HAT_H = 12;
const HATS = {
  party(f) {
    // A striped cone with a pompom
    for (let row = 0; row < 8; row++) {
      const half = Math.floor(row / 2);
      for (let x = 8 - half; x <= 8 + half; x++)
        f.set(x, 3 + row, row % 3 === 1 ? "#ffd166" : "#ff6f9f");
      f.set(8 - half - 1, 3 + row, C.line);
      f.set(8 + half + 1, 3 + row, C.line);
    }
    f.rect(5, 11, 11, 11, C.line);
    f.rect(7, 1, 9, 2, C.white);
  },
  beanie(f) {
    // A knitted hat with a bobble
    for (let y = 5; y <= 10; y++) {
      const inset = Math.max(0, 7 - y);
      f.rect(3 + inset, y, 13 - inset, y, "#4b7bec");
    }
    f.rect(3, 9, 13, 11, "#2f5bc0");
    for (let x = 4; x <= 12; x += 2) f.set(x, 10, "#6f97f0");
    f.rect(7, 2, 9, 4, C.white);
  },
  flowers(f) {
    // A ring of little flowers on a green band
    f.rect(2, 10, 14, 11, C.leafDark);
    for (const [x, color] of [
      [3, C.white],
      [6, "#ffd166"],
      [9, "#ff8fa3"],
      [12, C.white],
    ]) {
      f.rect(x - 1, 8, x + 1, 10, color);
      f.set(x, 9, "#f2a33c");
    }
  },
  crown(f) {
    // A small gold crown with a ruby
    f.rect(3, 7, 13, 11, C.gold);
    for (const x of [3, 8, 13]) f.rect(x, 4, x, 6, C.gold);
    f.rect(3, 11, 13, 11, C.goldDark);
    f.rect(7, 8, 9, 9, "#e8463c");
    for (const x of [3, 8, 13]) f.set(x, 3, "#fff1b8");
  },
};

// ---------- Writing PNGs ----------
const hex = (c) =>
  [1, 3, 5, 7].map((i) =>
    i < c.length ? parseInt(c.slice(i, i + 2), 16) : 255,
  );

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
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

/** Lays out frames in a grid and encodes them as an RGBA PNG. */
function sheetPng(cells, columns) {
  const { w, h } = cells[0];
  const width = columns * w;
  const height = Math.ceil(cells.length / columns) * h;
  const rgba = Buffer.alloc(width * height * 4);
  cells.forEach((f, i) => {
    const ox = (i % columns) * w;
    const oy = Math.floor(i / columns) * h;
    for (const [key, color] of f.px) {
      const [x, y] = key.split(",").map(Number);
      hex(color).forEach(
        (v, k) => (rgba[((oy + y) * width + ox + x) * 4 + k] = v),
      );
    }
  });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  const raw = Buffer.concat(
    Array.from({ length: height }, (_, y) =>
      Buffer.concat([
        Buffer.from([0]),
        rgba.subarray(y * width * 4, (y + 1) * width * 4),
      ]),
    ),
  );
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { png, width, height };
}

/** One frame entry in Aseprite's Array export format. */
const asepriteFrame = (filename, x, y, w, h, duration) => ({
  filename,
  frame: { x, y, w, h },
  rotated: false,
  trimmed: false,
  spriteSourceSize: { x: 0, y: 0, w, h },
  sourceSize: { w, h },
  duration,
});

const asepriteMeta = (image, width, height, extra) => ({
  app: "https://www.aseprite.org/",
  version: "1.3",
  image,
  format: "RGBA8888",
  size: { w: width, h: height },
  scale: "1",
  ...extra,
});

// ---------- Write everything ----------
const out = new URL("../src/lib/companion/", import.meta.url);
const base = { ...C };
let rendered = [];
for (const [skin, colors] of Object.entries(SKINS)) {
  Object.assign(C, base, colors);
  rendered = frames.map(({ draw }) => {
    const f = new Frame();
    draw(f);
    return f;
  });
  const file = skin === "wood" ? "tomato.png" : `tomato-${skin}.png`;
  writeFileSync(new URL(file, out), sheetPng(rendered, COLUMNS).png);
}
Object.assign(C, base);

const { width, height } = sheetPng(rendered, COLUMNS);
const json = {
  frames: frames.map(({ duration }, i) =>
    asepriteFrame(
      `tomato ${i}.aseprite`,
      (i % COLUMNS) * SIZE,
      Math.floor(i / COLUMNS) * SIZE,
      SIZE,
      SIZE,
      duration,
    ),
  ),
  meta: asepriteMeta("tomato.png", width, height, {
    frameTags: tags.map((t) => ({ ...t, color: "#000000ff" })),
    // Where a hat sits in each frame (an empty box where there's no tomato)
    slices: [
      {
        name: "head",
        color: "#0000ffff",
        keys: rendered.map((f, i) => ({
          frame: i,
          bounds: f.head
            ? { ...f.head, w: 1, h: 1 }
            : { x: 0, y: 0, w: 0, h: 0 },
        })),
      },
    ],
  }),
};
writeFileSync(
  new URL("tomato.json", out),
  JSON.stringify(json, null, 2) + "\n",
);

// ---------- The parachute: drawn above the tomato's raised hands ----------
// Its bottom edge (y = 23) meets the hands, at y = 17 of a "float" frame.
function parachute(f, sway) {
  const panels = ["#ff6f5e", "#ffffff"];
  for (let y = 0; y <= 8; y++) {
    const half = Math.round(Math.sqrt(1 - ((8 - y) / 9) ** 2) * 13);
    for (let x = 16 - half; x <= 16 + half; x++) {
      const edge = y === 8 || x === 16 - half || x === 16 + half;
      f.set(
        x + sway,
        y + 1,
        edge ? C.line : panels[Math.floor((x + 13) / 4) % 2],
      );
    }
  }
  // Strings from the canopy's rim down to the hands
  for (const [from, to] of [
    [4, 7],
    [11, 9],
    [21, 23],
    [28, 25],
  ]) {
    for (let y = 10; y <= 23; y++) {
      const t = (y - 10) / 13;
      f.set(Math.round(from + sway + (to - from - sway) * t), y, "#c9c3d6");
    }
  }
}
const chute = sheetPng(
  [0, 1].map((sway) => {
    const f = new Frame(SIZE, 24);
    parachute(f, sway);
    return f;
  }),
  2,
);
writeFileSync(new URL("parachute.png", out), chute.png);
writeFileSync(
  new URL("parachute.json", out),
  JSON.stringify(
    {
      frames: [0, 1].map((i) =>
        asepriteFrame(`parachute ${i}.aseprite`, i * SIZE, 0, SIZE, 24, 500),
      ),
      meta: asepriteMeta("parachute.png", chute.width, chute.height, {}),
    },
    null,
    2,
  ) + "\n",
);

const hatCells = Object.values(HATS).map((draw) => {
  const f = new Frame(HAT_W, HAT_H);
  draw(f);
  return f;
});
const hats = sheetPng(hatCells, hatCells.length);
writeFileSync(new URL("hats.png", out), hats.png);
writeFileSync(
  new URL("hats.json", out),
  JSON.stringify(
    {
      frames: Object.keys(HATS).map((name, i) =>
        asepriteFrame(name, i * HAT_W, 0, HAT_W, HAT_H, 100),
      ),
      meta: asepriteMeta("hats.png", hats.width, hats.height, {}),
    },
    null,
    2,
  ) + "\n",
);

console.log(
  `Drew ${frames.length} frames in ${tags.length} animations (${tags.map((t) => t.name).join(", ")}), ` +
    `${Object.keys(SKINS).length} box skins and ${hatCells.length} hats`,
);
