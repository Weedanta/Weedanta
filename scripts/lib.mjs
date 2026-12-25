// Shared drawing helpers. No dependencies: text is drawn as outlines from
// fonts/glyphs.json, so it looks the same on every device GitHub renders on.
import { readFileSync } from 'node:fs';

const FONTS = JSON.parse(readFileSync(new URL('./fonts/glyphs.json', import.meta.url), 'utf8'));

export const n = (v) => String(Math.round(v * 10) / 10);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const capHeight = (font, size) => (FONTS[font].cap * size) / 1000;

const glyph = (font, ch) => FONTS[font].glyphs[ch] ?? FONTS[font].glyphs['?'];

export function measure(str, size, font = 'text', track = 0) {
  return [...str].reduce((w, ch) => w + (glyph(font, ch)[0] * size) / 1000 + track, -track);
}

function place(d, k, dx, dy) {
  return d.replace(/([MLHVCQZ])([^MLHVCQZ]*)/g, (_, cmd, args) => {
    const nums = args.match(/-?[\d.]+/g)?.map(Number) ?? [];
    const out = nums.map((v, i) => {
      const isX = cmd === 'H' || (cmd !== 'V' && i % 2 === 0);
      return n(v * k + (isX ? dx : dy));
    });
    return cmd + out.join(' ');
  });
}

/** Draws a string. `kern` maps a letter pair to an offset in thousandths of an em. */
export function text(str, { x = 0, y = 0, size = 24, font = 'text', anchor = 'start', fill, track = 0, kern = {}, attrs = '' } = {}) {
  const chars = [...str];
  const kerns = chars.map((c, i) => ((kern[c + (chars[i + 1] ?? '')] ?? 0) * size) / 1000);
  const width = measure(str, size, font, track) + kerns.reduce((a, b) => a + b, 0);
  let cx = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  let d = '';
  chars.forEach((ch, i) => {
    const [adv, path] = glyph(font, ch);
    d += place(path, size / 1000, cx, y);
    cx += (adv * size) / 1000 + track + kerns[i];
  });
  return `<path${fill ? ` fill="${fill}"` : ''}${attrs ? ` ${attrs}` : ''} d="${d}"/>`;
}

/** Word-wraps and draws a paragraph; returns markup only. */
export function paragraph(str, { width, lead, y, ...opts }) {
  const lines = [''];
  for (const word of str.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (measure(next, opts.size, opts.font) > width) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines.map((l, i) => text(l, { ...opts, y: y + i * lead })).join('');
}

/** Smooth open curve through points, as a path body without the leading M. */
export function smooth(pts) {
  let d = `L${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += `Q${n(x)} ${n(y)} ${n((x + nx) / 2)} ${n((y + ny) / 2)}`;
  }
  const [lx, ly] = pts.at(-1);
  return `${d}L${n(lx)} ${n(ly)}`;
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export const svg = ({ w, h, title, css = '', defs = '', body, round = 0 }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">` +
  `<title>${esc(title)}</title>` +
  `<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}.moving{display:none}}@media (prefers-reduced-motion:no-preference){.still{display:none}}</style>` +
  `<defs>${round ? `<clipPath id="frame"><rect width="${w}" height="${h}" rx="${round}"/></clipPath>` : ''}${defs}</defs>` +
  (round ? `<g clip-path="url(#frame)">${body}</g>` : body) +
  `</svg>\n`;

// Sail colours: the painted cloth of a jukung, the Balinese outrigger.
export const SAILS = { magenta: '#E0217A', yellow: '#FFC21A', green: '#00A37A', blue: '#4E71FF' };

const FAN = [[-48, -84], [-22, -91], [4, -98], [30, -105], [56, -112]];
const FOOT = [6, -6];

/** A jukung with its fan-striped sail; origin is the waterline under the mast. */
export function jukung({ sail = SAILS.magenta, cloth = '#FFFFFF', hull = '#0A1258', ghost = false }) {
  const stripes = FAN.slice(0, -1).map((p, i) => {
    const q = FAN[i + 1];
    return `<path d="M${FOOT}L${p}L${q}Z" fill="${i % 2 ? cloth : sail}"/>`;
  }).join('');
  const outline = `<path d="M${FOOT}L${FAN[0]}L${FAN.at(-1)}Z" fill="none" stroke="${hull}" stroke-width="3" stroke-linejoin="round"${ghost ? ' stroke-dasharray="7 6"' : ''}/>`;
  return (ghost ? '' : stripes) + outline +
    `<path d="M-40 12L46 9" stroke="${hull}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M-76 -20C-44 2 42 2 82 -26C62 12 -48 18 -76 -20Z" fill="${hull}"/>`;
}

const DOLPHIN = 'M100 12C92 6 84 4 78 2C72 -14 56 -24 36 -29C26 -32 14 -33 6 -33C0 -48 -10 -58 -24 -62C-18 -50 -18 -40 -20 -29C-42 -22 -62 -10 -78 2C-88 -8 -100 -14 -116 -14C-106 -4 -100 4 -98 10C-102 20 -104 30 -102 42C-92 30 -84 20 -74 13C-50 14 -20 22 10 25C12 38 8 50 0 60C18 54 30 40 36 25C52 24 68 20 78 17C86 17 94 16 100 12Z';
const BELLY = 'M100 12C84 12 72 10 60 9C30 8 -20 10 -74 13C-50 14 -20 22 10 25C20 26 28 26 36 25C52 24 68 20 78 17C86 17 94 16 100 12Z';

/** A dolphin facing right, about 215 units long, centred on its back. */
export const dolphin = ({ back, belly, eye }) =>
  `<path d="${DOLPHIN}" fill="${back}"/><path d="${BELLY}" fill="${belly}"/><circle cx="62" cy="1" r="3" fill="${eye}"/>`;
