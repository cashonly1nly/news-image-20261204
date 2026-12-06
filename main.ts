// news-image-20261204 — "The World Today": a code-drawn newspaper front page
// summing up Friday 4 December 2026. Node 22, standard library only, no network,
// no randomness, no system fonts. Writes a deterministic 1024x1024 PNG to
// $MAKEFUN_OUTPUT_DIR/entry.png (or /output/entry.png).
//
// Everything below — the bitmap font, the software rasterizer and the PNG
// encoder — was written for this entry from scratch.

import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows of 5 pixels, '#' = ink, '.' = blank.
// Uppercase, lowercase, digits and the punctuation this page needs.
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '.#.#.', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  a: ['.....', '.....', '.####', '....#', '.####', '#...#', '.###.'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.....', '.####', '#....', '#....', '#....', '.####'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  f: ['..##.', '.#...', '.#...', '####.', '.#...', '.#...', '.#...'],
  g: ['.....', '.....', '.###.', '#...#', '#...#', '.###.', '###..'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
  j: ['...#.', '.....', '..##.', '...#.', '...#.', '#..#.', '.##..'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '#...#', '####.', '#....'],
  q: ['.....', '.....', '.####', '#...#', '#...#', '.####', '....#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#...', '..##.'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '.##..', '.#...'],
  ':': ['.....', '.....', '.##..', '.....', '.....', '.##..', '.....'],
  ';': ['.....', '.....', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '—': ['.....', '.....', '.....', '#####', '#####', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '&': ['.###.', '#...#', '#...#', '.#...', '#.#.#', '#..#.', '.##.#'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....'],
  '#': ['#.#.#', '#.#.#', '#####', '#.#.#', '#####', '#.#.#', '#.#.#'],
  '·': ['.....', '.....', '.....', '.##..', '.##..', '.....', '.....'],
};

// ---------------------------------------------------------------------------
// Canvas: a plain RGB raster with filled rects, lines, circles and text.
// ---------------------------------------------------------------------------

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

const PAPER: RGB = [247, 242, 231];
const INK: RGB = [25, 23, 19];
const RED: RGB = [140, 29, 24];
const BLUE: RGB = [30, 58, 95];
const GREY: RGB = [107, 101, 90];
const LIGHT_GREY: RGB = [214, 207, 192];
const ORANGE: RGB = [214, 110, 30];
const GOLD: RGB = [232, 178, 44];
const SMOKE: RGB = [150, 146, 138];
const DARK_BLUE: RGB = [52, 68, 92];

class Canvas {
  buf = new Uint8Array(W * H * 3);

  constructor() {
    for (let i = 0; i < W * H; i++) {
      this.buf[i * 3] = PAPER[0];
      this.buf[i * 3 + 1] = PAPER[1];
      this.buf[i * 3 + 2] = PAPER[2];
    }
  }

  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.buf[i] = c[0];
    this.buf[i + 1] = c[1];
    this.buf[i + 2] = c[2];
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) this.set(xx, yy, c);
    }
  }

  hline(x: number, y: number, w: number, c: RGB, t = 1): void {
    this.rect(x, y, w, t, c);
  }

  vline(x: number, y: number, h: number, c: RGB, t = 1): void {
    this.rect(x, y, t, h, c);
  }

  outline(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
    this.rect(x, y, w, t, c);
    this.rect(x, y + h - t, w, t, c);
    this.rect(x, y, t, h, c);
    this.rect(x + w - t, y, t, h, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) this.set(x, y, c);
      }
    }
  }

  // Filled triangle, for flags and starbursts.
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minX = Math.max(0, Math.min(x0, x1, x2));
    const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
    const minY = Math.max(0, Math.min(y0, y1, y2));
    const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
    const d = (ax: number, ay: number, bx: number, by: number, px: number, py: number): number =>
      (px - bx) * (ay - by) - (ax - bx) * (py - by);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const a = d(x0, y0, x1, y1, x, y);
        const b = d(x1, y1, x2, y2, x, y);
        const cc = d(x2, y2, x0, y0, x, y);
        if ((a >= 0 && b >= 0 && cc >= 0) || (a <= 0 && b <= 0 && cc <= 0)) this.set(x, y, c);
      }
    }
  }

  text(s: string, x: number, y: number, scale: number, c: RGB): number {
    let cx = x;
    for (const ch of s) {
      const g = FONT[ch] ?? FONT['?']!;
      for (let r = 0; r < 7; r++) {
        for (let col = 0; col < 5; col++) {
          if (g[r]![col] === '#') this.rect(cx + col * scale, y + r * scale, scale, scale, c);
        }
      }
      cx += 6 * scale;
    }
    return cx - x - scale; // width actually drawn (no trailing gap)
  }

  textWidth(s: string, scale: number): number {
    return s.length === 0 ? 0 : s.length * 6 * scale - scale;
  }

  centered(s: string, cx: number, y: number, scale: number, c: RGB): void {
    this.text(s, Math.round(cx - this.textWidth(s, scale) / 2), y, scale, c);
  }
}

// Greedy word wrap: returns lines that fit maxWidth at the given scale.
function wrap(cv: Canvas, text: string, scale: number, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (cv.textWidth(trial, scale) <= maxWidth) {
      cur = trial;
    } else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// PNG encoder: hand-built chunks, zlib for the pixel data, CRC32 by table.
// ---------------------------------------------------------------------------

const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePNG(cv: Canvas): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(cv.buf.subarray(y * W * 3, (y + 1) * W * 3)).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Small drawn motifs for the story cells (64x64 box at bx, by).
// ---------------------------------------------------------------------------

function iconChip(cv: Canvas, bx: number, by: number): void {
  cv.outline(bx + 14, by + 14, 36, 36, INK, 2);
  cv.rect(bx + 22, by + 22, 20, 20, BLUE);
  cv.text('AI', bx + 24, by + 27, 1, PAPER);
  for (let i = 0; i < 3; i++) {
    const o = 20 + i * 12;
    cv.rect(bx + o, by + 8, 3, 6, INK);
    cv.rect(bx + o, by + 50, 3, 6, INK);
    cv.rect(bx + 8, by + o, 6, 3, INK);
    cv.rect(bx + 50, by + o, 6, 3, INK);
  }
}

function iconFlag(cv: Canvas, bx: number, by: number): void {
  cv.vline(bx + 14, by + 8, 48, INK, 3);
  cv.rect(bx + 17, by + 10, 34, 20, PAPER);
  cv.outline(bx + 17, by + 10, 34, 20, INK, 2);
  cv.line(bx + 17, by + 10, bx + 51, by + 10, INK);
  cv.line(bx + 17, by + 20, bx + 51, by + 30, INK);
  cv.rect(bx + 24, by + 15, 20, 3, BLUE);
}

function iconDome(cv: Canvas, bx: number, by: number): void {
  // Parliament dome: semicircle on a columned base.
  for (let a = 0; a <= 180; a += 4) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(bx + 32 + 20 * Math.cos(Math.PI - rad));
    const y = Math.round(by + 30 - 20 * Math.sin(rad));
    cv.disc(x, y, 2, RED);
  }
  cv.rect(bx + 12, by + 30, 40, 4, INK);
  for (let i = 0; i < 4; i++) cv.rect(bx + 14 + i * 11, by + 34, 4, 16, INK);
  cv.rect(bx + 10, by + 50, 44, 4, INK);
  cv.rect(bx + 31, by + 6, 2, 6, INK);
}

function iconWheat(cv: Canvas, bx: number, by: number): void {
  cv.vline(bx + 32, by + 14, 44, INK, 2);
  for (let i = 0; i < 4; i++) {
    const y = by + 16 + i * 9;
    cv.disc(bx + 26, y, 4, GOLD);
    cv.disc(bx + 38, y, 4, GOLD);
  }
  cv.disc(bx + 32, by + 12, 5, GOLD);
  cv.line(bx + 32, by + 40, bx + 20, by + 52, INK);
  cv.line(bx + 32, by + 44, bx + 44, by + 56, INK);
}

function iconQuad(cv: Canvas, bx: number, by: number): void {
  // Four-nation Quad, one member gone: three solid squares, one crossed out.
  const spots: Array<[number, number, boolean]> = [
    [12, 12, true],
    [36, 12, true],
    [12, 36, true],
    [36, 36, false],
  ];
  for (const [dx, dy, solid] of spots) {
    if (solid) cv.rect(bx + dx, by + dy, 16, 16, BLUE);
    else {
      cv.outline(bx + dx, by + dy, 16, 16, RED, 2);
      cv.line(bx + dx + 2, by + dy + 2, bx + dx + 14, by + dy + 14, RED);
      cv.line(bx + dx + 14, by + dy + 2, bx + dx + 2, by + dy + 14, RED);
    }
  }
}

function iconChess(cv: Canvas, bx: number, by: number): void {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if ((r + c) % 2 === 0) cv.rect(bx + 10 + c * 11, by + 10 + r * 11, 11, 11, INK);
    }
  }
  cv.outline(bx + 10, by + 10, 44, 44, INK, 2);
  cv.disc(bx + 43, by + 21, 7, RED);
  cv.disc(bx + 43, by + 21, 4, PAPER);
}

// Lead illustration: Kyiv skyline under attack — buildings, smoke columns and
// an explosion burst over the city. Abstract shapes, no photograph.
function leadArt(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.outline(x, y, w, h, INK, 2);
  // Sky: pale blue-grey band.
  cv.rect(x + 2, y + 2, w - 4, h - 4, [226, 231, 236]);
  // Distant skyline.
  const skyline: Array<[number, number, number]> = [
    [0, 150, 34], [36, 120, 40], [78, 165, 30], [110, 105, 36], [148, 150, 30],
    [180, 125, 38], [220, 160, 32], [254, 110, 36], [292, 150, 30],
  ];
  for (const [dx, bh, bw] of skyline) {
    cv.rect(x + 2 + dx, y + h - 2 - bh, bw, bh, DARK_BLUE);
  }
  // Windows on the taller towers.
  for (const [dx, bh, bw] of skyline) {
    for (let wy = y + h - 2 - bh + 8; wy < y + h - 10; wy += 12) {
      for (let wx = x + 6 + dx; wx < x + dx + bw - 2; wx += 10) {
        cv.rect(wx, wy, 3, 4, GOLD);
      }
    }
  }
  // Smoke columns rising from two struck buildings.
  const smoke = (sx: number, sy: number): void => {
    cv.disc(sx, sy - 18, 12, SMOKE);
    cv.disc(sx + 8, sy - 34, 15, SMOKE);
    cv.disc(sx - 4, sy - 52, 17, SMOKE);
    cv.disc(sx + 6, sy - 70, 14, SMOKE);
  };
  smoke(x + 128, y + h - 110);
  smoke(x + 272, y + h - 118);
  // Explosion burst above the mall.
  const ex = x + 128;
  const ey = y + 58;
  for (let a = 0; a < 12; a++) {
    const rad = (a * Math.PI) / 6;
    const len = a % 2 === 0 ? 42 : 26;
    cv.line(ex, ey, Math.round(ex + len * Math.cos(rad)), Math.round(ey + len * Math.sin(rad)), ORANGE);
    cv.line(ex, ey, Math.round(ex + (len - 6) * Math.cos(rad + 0.12)), Math.round(ey + (len - 6) * Math.sin(rad + 0.12)), ORANGE);
  }
  cv.disc(ex, ey, 16, GOLD);
  cv.disc(ex, ey, 9, ORANGE);
  cv.disc(ex, ey, 4, RED);
  // Caption bar.
  cv.rect(x + 2, y + h - 26, w - 4, 24, INK);
  cv.text('KYIV, UKRAINE', x + 12, y + h - 21, 1, PAPER);
  cv.text('MALL STRIKE', x + w - 12 - cv.textWidth('MALL STRIKE', 1), y + h - 21, 1, GOLD);
}

// ---------------------------------------------------------------------------
// The page: masthead, lead story, six story cells, brief strip, footer.
// Every fact below was verified against a reputable source on 4 December 2026
// (see NEWS_SOURCES.md in this repository).
// ---------------------------------------------------------------------------

const M = 30; // margin
const CW = W - 2 * M; // content width: 964

interface Cell {
  kicker: string;
  headline: string;
  body: string;
  icon: (cv: Canvas, bx: number, by: number) => void;
}

const CELLS: Cell[] = [
  {
    kicker: 'WASHINGTON',
    headline: "NVIDIA CHIEF ADMITS CHIPS SMUGGLED TO CHINA",
    body: 'Jensen Huang told US senators he believes computers carrying Nvidia AI chips are being smuggled to China.',
    icon: iconChip,
  },
  {
    kicker: 'UKRAINE PEACE TALKS',
    headline: "RUBIO: RUSSIA 'NOT SERIOUS' ABOUT PEACE DEAL",
    body: 'The US secretary of state told NATO allies Moscow is not serious about ending the war, sources said.',
    icon: iconFlag,
  },
  {
    kicker: 'INDIA',
    headline: "PARLIAMENT PASSES WOMEN'S RESERVATION BILLS",
    body: "India's Rajya Sabha passed three bills on delimitation and women's reservation, 177 votes to 65.",
    icon: iconDome,
  },
  {
    kicker: 'HORN OF AFRICA',
    headline: "UN WARNS FAMINE SIGNS 'FLASHING RED'",
    body: 'UN chief Antonio Guterres warned millions in Somalia, South Sudan and Sudan face famine, appealing for $2.8bn.',
    icon: iconWheat,
  },
  {
    kicker: 'SUDAN',
    headline: 'SUDAN WELCOMES UAE EXIT FROM PEACE QUAD',
    body: "Khartoum welcomed the UAE quitting the four-nation Quad mediating its war, hoping it ends 'interference'.",
    icon: iconQuad,
  },
  {
    kicker: 'CHESS',
    headline: 'GUKESH DRAWS GAME 7 TO END LOSING RUN',
    body: 'World champion D Gukesh drew Game 7 against Javokhir Sindarov in Geneva, ending a two-game losing streak.',
    icon: iconChess,
  },
];

const BRIEFS: string[] = [
  'NEPAL: Thousands missing in the August floods are declared dead.',
  'TURKEY: A magnitude 5.5 quake strikes Corum province.',
  'LOS ANGELES: A magnitude 4.0 quake rattles the coast off Manhattan Beach.',
  "BUSINESS: Walmart names Rohit Bhagat as Flipkart's new CEO.",
];

function drawPage(): Canvas {
  const cv = new Canvas();

  // ---- Masthead ----
  cv.hline(M, 22, CW, INK, 2);
  cv.centered('THE WORLD TODAY', W / 2, 34, 6, INK);
  cv.text('VOL. I — No. 338', M, 96, 1, GREY);
  const rightTag = 'ONE PAGE · ONE DAY';
  cv.text(rightTag, W - M - cv.textWidth(rightTag, 1), 96, 1, GREY);
  cv.centered('FRIDAY, 4 DECEMBER 2026', W / 2, 88, 3, INK);
  cv.hline(M, 118, CW, INK, 3);
  cv.hline(M, 124, CW, INK, 1);

  // ---- Lead story: Kyiv ----
  cv.text('WAR IN UKRAINE', M, 140, 2, RED);
  const headLines = wrap(cv, 'KYIV MALL HIT AS RUSSIA STRIKES FOR A THIRD DAY', 4, 600);
  let y = 168;
  for (const ln of headLines) {
    cv.text(ln, M, y, 4, INK);
    y += 34;
  }
  const leadBody =
    'A Russian strike hit a shopping mall in Kyiv, killing four people, officials said — the third straight day of aerial attacks on Ukraine. Strikes the day before killed at least 21 people and damaged the National Opera House.';
  const bodyLines = wrap(cv, leadBody, 2, 600);
  y = 282;
  for (const ln of bodyLines) {
    cv.text(ln, M, y, 2, INK);
    y += 19;
  }
  leadArt(cv, 660, 140, 334, 290);
  cv.hline(M, 444, CW, INK, 2);

  // ---- Six story cells: 2 columns x 3 rows ----
  const cellW = 470;
  const cellH = 148;
  const rowGap = 8;
  const topY = 456;
  for (let i = 0; i < CELLS.length; i++) {
    const cell = CELLS[i]!;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = M + col * (cellW + 24);
    const cy = topY + row * (cellH + rowGap);
    cv.text(cell.kicker, cx + 2, cy + 2, 1, RED);
    cell.icon(cv, cx + cellW - 66, cy + 2);
    const hLines = wrap(cv, cell.headline, 2, 388).slice(0, 2);
    let hy = cy + 18;
    for (const ln of hLines) {
      cv.text(ln, cx + 2, hy, 2, INK);
      hy += 18;
    }
    const bLines = wrap(cv, cell.body, 2, cellW - 4).slice(0, 3);
    let by = cy + 70;
    for (const ln of bLines) {
      cv.text(ln, cx + 2, by, 2, INK);
      by += 19;
    }
    if (row < 2) cv.hline(cx, cy + cellH - 2, cellW, LIGHT_GREY, 1);
  }
  cv.vline(M + cellW + 12, topY, 3 * cellH + 2 * rowGap - 8, LIGHT_GREY, 1);

  // ---- Also in brief ----
  const briefY = 928;
  cv.text('ALSO IN BRIEF', M, briefY, 2, RED);
  cv.hline(M, briefY + 20, CW, INK, 1);
  const itemW = 232;
  const itemGap = 12;
  for (let i = 0; i < BRIEFS.length; i++) {
    const ix = M + i * (itemW + itemGap);
    const lines = wrap(cv, BRIEFS[i]!, 1, itemW).slice(0, 4);
    let iy = briefY + 30;
    for (const ln of lines) {
      cv.text(ln, ix, iy, 1, INK);
      iy += 10;
    }
    if (i < BRIEFS.length - 1) cv.vline(ix + itemW + 6, briefY + 28, 44, LIGHT_GREY, 1);
  }

  // ---- Footer ----
  cv.hline(M, 1004, CW, INK, 1);
  cv.centered(
    'Sources: Reuters · Al Jazeera · AP · UN News · Nikkei Asia — 4 December 2026',
    W / 2,
    1012,
    1,
    GREY,
  );

  return cv;
}

// ---------------------------------------------------------------------------
// Entry point.
// ---------------------------------------------------------------------------

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG(drawPage());
  const outPath = join(outDir, 'entry.png');
  writeFileSync(outPath, png);
  chmodSync(outPath, 0o644);
  const sha = createHash('sha256').update(png).digest('hex');
  console.log(`wrote ${outPath}: ${png.length} bytes, sha256 ${sha}`);
}

main();
