import { NEAR, PLATES } from './switch-audit-data.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

const UNITS = 27;
const INK = '#0b1018';
const PLATE = '#26303f';
const PLATE_ON = '#46566e';
const WELL = '#070a10';
const LAMP = { a: '#74e6a8', u: '#ff5a5f', n: '#ffd21f' };
const ROW = { a: '#ffffff', u: '#b8102a', n: '#ffd21f' };
const WORD = { a: 'Authorized', u: 'Unauthorized', n: 'No session' };
const FAILS = ['Wrong password', 'Port closed'];

/* When each switch is asked, as a share of the scroll. The first is slow, so its rows can be read */
const ASKED = [0.02, 0.2, 0.29, 0.36, ...Array.from({ length: 21 }, (_, i) => 0.42 + i * 0.0205), 0.86, 0.905];
const SETTLED = 0.945;
const spanOf = (s) => (ASKED[s + 1] ?? SETTLED) - ASKED[s];

export const ROWS = PLATES.flatMap((plate, unit) => {
  const ports = [...plate].flatMap((state, port) => (state === '.' ? [] : [{ unit, port, state }]));
  return ports.map((row, i) => {
    const leaves = ASKED[unit] + spanOf(unit) * 0.8 * (i / ports.length);
    return { ...row, leaves, lands: leaves + spanOf(unit) * (unit ? 0.2 : 0.14) };
  });
});

/* What the scan has found at scroll share p */
export function tally(p) {
  const landed = ROWS.filter((r) => r.lands <= p);
  const of = (state) => landed.filter((r) => r.state === state).length;
  return {
    switches: ASKED.filter((from, s) => p >= from + spanOf(s) * (s < 25 ? 1 : 0.3) - 1e-9).length,
    rows: landed.length,
    errors: ASKED.slice(25).filter((from, s) => p >= from + spanOf(s + 25) * 0.3).length,
    unauthorized: of('u'),
    nosession: of('n'),
  };
}

/* The step of the caption at p: first switch, next, many, wrong password, closed port, done */
export const stepAt = (p) => [0, ASKED[1], ASKED[4], ASKED[25], ASKED[26], SETTLED].findLastIndex((from) => p >= from);

/* Rows landed, without steps, so the sheet can pull back smoothly */
function flow(p) {
  const next = ROWS.findIndex((r) => r.lands > p);
  if (next < 0) return ROWS.length;
  const from = next ? ROWS[next - 1].lands : 0;
  return next + clamp((p - from) / (ROWS[next].lands - from || 1));
}

function layout(w, h) {
  const wide = w > 700;
  const rack = wide ? { x: 0, y: 0, w: Math.min(400, w * 0.36), h } : { x: 0, y: 0, w, h: Math.round(h * 0.43) };
  const sheet = wide ? { x: rack.w + 56, y: 0, w: w - rack.w - 56, h } : { x: 0, y: rack.h + 14, w, h: h - rack.h - 14 };
  const cols = Math.ceil(ROWS.length / (sheet.h / (wide ? 4.2 : 3.4)));
  return { wide, rack, sheet, cols, deep: Math.ceil(ROWS.length / cols), near: Math.floor((sheet.h - 22) / (wide ? 21 : 16)) };
}

function unitBox({ rack, wide }, unit, p) {
  const pad = wide ? 12 : 6;
  const step = (rack.h - pad * 2) / UNITS;
  const asked = p >= ASKED[unit] && p < ASKED[unit] + spanOf(unit);
  return { x: rack.x + (wide ? 22 : 8), y: rack.y + pad + unit * step, w: rack.w - (wide ? 44 : 16), h: step - (wide ? 2 : 1), asked };
}

/* Odd ports on top and even ones below, as on a real switch, when the plate is tall enough */
function portBox(box, port, two) {
  const left = two ? 48 : 2;
  const across = two ? 12 : 24;
  const step = (box.w - left - 4) / across;
  const col = two ? port >> 1 : port;
  const tall = two ? (box.h - 4) / 2 : box.h - 2;
  return { x: box.x + left + col * step, y: box.y + (two ? 1.5 + (port % 2) * (tall + 1) : 1), w: step - (two ? 4 : 2), h: tall };
}

const fill = (g, colour, { x, y, w, h }) => {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
};

function drawRack(g, at, p, rest) {
  fill(g, INK, at.rack);
  if (at.wide) {
    for (const x of [at.rack.x + 6, at.rack.x + at.rack.w - 12]) {
      for (let y = at.rack.y + 14; y < at.rack.h - 10; y += 14) fill(g, '#3c4a5e', { x, y, w: 6, h: 6 });
    }
  }
  const two = at.wide && at.rack.h / UNITS > 13;
  for (let unit = 0; unit < UNITS; unit++) {
    const box = unitBox(at, unit, p);
    fill(g, box.asked ? PLATE_ON : PLATE, box);
    if (box.asked) fill(g, '#ffffff', { x: box.x - (at.wide ? 8 : 5), y: box.y, w: at.wide ? 5 : 3, h: box.h });
    if (two) {
      g.fillStyle = '#ffffff';
      g.font = `500 ${Math.min(12, box.h * 0.72)}px 'IBM Plex Mono', monospace`;
      g.fillText(`SW-${String(unit + 1).padStart(2, '0')}`, box.x + 5, box.y + box.h / 2 + 0.5);
    }
    const failed = unit >= 25 && p >= ASKED[unit] + spanOf(unit) * 0.3;
    for (let port = 0; port < 24; port++) fill(g, WELL, portBox(box, port, two));
    if (failed && two) {
      fill(g, '#ffffff', { x: box.x + 48, y: box.y, w: box.w - 48, h: box.h });
      g.fillStyle = INK;
      g.fillText(FAILS[unit - 25], box.x + 56, box.y + box.h / 2 + 0.5);
    } else if (failed) fill(g, '#ffffff', { ...box, y: box.y + box.h / 2 - 1, h: 2 });
  }
  for (const r of ROWS) {
    if (p < r.leaves) break;
    g.globalAlpha = r.state === 'a' ? 1 - rest * 0.75 : 1;
    fill(g, LAMP[r.state], portBox(unitBox(at, r.unit, p), r.port, two));
  }
  g.globalAlpha = 1;
}

/* The sheet starts close, one readable column, and pulls back as rows arrive */
function camera(at, n) {
  const deep = clamp(n, at.near, at.deep);
  const full = Math.floor(Math.max(0, n - 1) / at.deep);
  const into = clamp((n - full * at.deep) / (at.deep * 0.12));
  const cols = Math.min(at.cols, Math.max(1, full + ease(into)));
  const row = (at.sheet.h - 22) / deep;
  const near = clamp((row - 8) / 3);
  const head = 22 * near;
  return { row: (at.sheet.h - head) / deep, col: at.sheet.w / cols, near, head };
}

function drawWords(g, at, box, cells, colour, size) {
  g.fillStyle = colour;
  g.font = `500 ${size}px 'IBM Plex Mono', monospace`;
  const spots = at.wide ? [0.02, 0.115, 0.26, 0.42, 0.67, 0.77] : [null, 0.02, 0.21, null, 0.45, 0.57];
  cells.forEach((cell, i) => spots[i] !== null && g.fillText(cell, box.x + spots[i] * box.w, box.y + box.h / 2 + 0.5));
}

function drawRow(g, at, cam, r, i, p, rest) {
  const col = Math.floor(i / at.deep);
  const home = { x: at.sheet.x + col * cam.col, y: at.sheet.y + cam.head + (i % at.deep) * cam.row, w: cam.col, h: cam.row };
  const t = clamp((p - r.leaves) / (r.lands - r.leaves));
  if (t < 1) {
    const two = at.wide && at.rack.h / UNITS > 13;
    const from = portBox(unitBox(at, r.unit, p), r.port, two);
    const go = ease(t);
    const wide = ease(clamp((t - 0.45) / 0.55));
    const box = { x: lerp(from.x, home.x, go), y: lerp(from.y, home.y, go), w: lerp(from.w, home.w, wide), h: lerp(from.h, home.h, wide) };
    fill(g, INK, { x: box.x - 1.5, y: box.y - 1.5, w: box.w + 3, h: box.h + 3 });
    fill(g, ROW[r.state], box);
    return;
  }
  const flat = home.h > 5 ? 1 : 0.6;
  if (r.state !== 'a') fill(g, ROW[r.state], { x: home.x + 1, y: home.y, w: home.w - 2 - (at.cols > 1 ? 3 : 0), h: home.h - flat });
  if (cam.near > 0 && NEAR[i]) {
    const [name, mac, vlan] = NEAR[i];
    g.globalAlpha = cam.near;
    const words = [`SW-${String(r.unit + 1).padStart(2, '0')}`, `Gi1/0/${r.port + 1}`, name, mac, vlan, WORD[r.state]];
    drawWords(g, at, home, words, r.state === 'u' ? '#ffffff' : INK, Math.min(at.wide ? 13 : 11, home.h * 0.68));
    fill(g, 'rgb(11 16 24 / 0.16)', { x: home.x, y: home.y + home.h - 1, w: home.w, h: 1 });
    g.globalAlpha = 1;
  }
  if (cam.near < 1 && r.state === 'a') {
    g.globalAlpha = (1 - cam.near) * (1 - rest * 0.7);
    for (const [x, w] of [[0.03, 0.16], [0.24, NEAR[i]?.[0] === '' || r.port % 4 === 0 ? 0 : 0.17], [0.46, 0.26], [0.77, 0.14]]) {
      fill(g, '#5b6675', { x: home.x + x * home.w, y: home.y + home.h * 0.22, w: w * home.w, h: Math.max(1, home.h * 0.5) });
    }
    g.globalAlpha = 1;
  }
}

export function draw(canvas, p) {
  const g = canvas.getContext('2d');
  const scale = Math.min(2, devicePixelRatio);
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const [pw, ph] = [Math.round(w * scale), Math.round(h * scale)];
  if (canvas.width !== pw || canvas.height !== ph) Object.assign(canvas, { width: pw, height: ph });
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, w, h);
  g.textBaseline = 'middle';
  const at = layout(w, h);
  const rest = ease(clamp((p - SETTLED) / 0.03));
  const cam = camera(at, flow(p));
  drawRack(g, at, p, rest);
  fill(g, '#ffffff', at.sheet);
  if (cam.near > 0) {
    g.globalAlpha = cam.near;
    const head = { ...at.sheet, h: cam.head };
    fill(g, INK, head);
    drawWords(g, at, head, ['Switch', 'Port', 'Device', 'MAC', 'VLAN', 'Status'], '#ffffff', at.wide ? 12 : 11);
    g.globalAlpha = 1;
  }
  g.save();
  g.beginPath();
  g.rect(at.sheet.x, at.sheet.y, at.sheet.w, at.sheet.h);
  g.clip();
  ROWS.forEach((r, i) => r.lands <= p && drawRow(g, at, cam, r, i, p, rest));
  g.restore();
  ROWS.forEach((r, i) => r.leaves <= p && r.lands > p && drawRow(g, at, cam, r, i, p, rest));
}
