import { $, $$, calm, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';

const strip = $('[data-strip]');
const digits = $('[data-digits]', strip);
const note = $('[data-note]', strip);
const sections = $$('main > section');
const hold = $('[data-hold="day"]');
const stage = $('.stage', hold);
const chart = $('[data-chart]');
const report = $('.bt');
const widestWeek = `${$('.bt-tip span').textContent} · ${$('.bt-tip strong').textContent}`;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const pad = (n) => String(n).padStart(2, '0');

const X0 = 20;
const X1 = 580;
const xOf = (t) => X0 + (t * (X1 - X0)) / 24;

const price = [...$('[data-price]').getAttribute('d').matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const fillT = Number($('[data-fill]').dataset.t);
const trailT = Number($('[data-trail]').dataset.t);

/* When each OnTick step becomes the current one, in server hours */
const STEP_AT = [0, 0.25, 0.5, 0.75, 6, 6.2, 6.4, 6.6, 6.8, trailT];
const NOTES = ['A new server day starts', 'Already acted today? Keep orders', 'Else delete unfilled stop orders', 'Waiting for the entry hour, 06:00', 'Scaling stops by daily ATR(14)', 'Sizing lots with OrderCalcProfit', 'Capping orders at 40% free margin', 'Buy stop set at previous day high', 'Both stops are armed', 'Buy stop filled', 'Trailing each tick', 'Day over'];

/* Scroll position inside the held scene, 0 to 1, to server hours: daybreak and the hour after 06:00 get the room, the long trail gets less */
const KEYS = [[0, 0], [0.07, 0.75], [0.14, 5.5], [0.17, 6], [0.36, 7], [0.5, fillT + 0.35], [0.64, trailT + 0.2], [1, 24]];
function hours(p) {
  const i = KEYS.findIndex(([k]) => k >= p);
  if (i <= 0) return 0;
  const [p0, t0] = KEYS[i - 1];
  const [p1, t1] = KEYS[i];
  return t0 + ((t1 - t0) * (p - p0)) / (p1 - p0);
}

function dayNote(t) {
  if (Math.round(t * 60) >= 1440) return NOTES[11];
  if (t >= trailT) return NOTES[10];
  if (t >= fillT) return NOTES[9];
  const at = STEP_AT.findLastIndex((s) => t >= s);
  return NOTES[Math.max(0, Math.min(at, 8))];
}

const clockText = (t) => {
  const m = Math.round(t * 60);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
const dayState = (t) => ({ digits: clockText(t), clock: t / 24, note: dayNote(t) });

const fmtMoney = (v, cur) => `${cur} ${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDay = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/* The clock runs once, in scenes 1 to 3; after that it rests at 24:00 and names what each scene is about */
const OVER = { digits: '24:00', clock: 1 };
const FIXED = {
  open: { digits: '00:00', clock: 0, note: NOTES[0] },
  built: { digits: '00:00', clock: 0, note: 'Midnight: nothing has run yet' },
  restart: { ...OVER, note: 'Day over · what a restart does' },
  bug: { ...OVER, note: 'Day over · how the lot is sized' },
  loses: { ...OVER, note: 'Day over · risk drops to a tenth' },
  exit: { ...OVER, note: 'Day over' },
};

let held = false;
let runPx = 1;
let view = 0;
let weekNote = null;

/* One reading of where the reader is; the strip, the chart and the steps all come from it */
function dayP() {
  const { top } = hold.getBoundingClientRect();
  if (!held) return top > innerHeight / 2 ? 0 : 1;
  return clamp((strip.offsetHeight - top) / runPx);
}

/* The strip names a balance only while the report, with its caveat, is on screen */
function reportOnScreen() {
  const { top, bottom } = report.getBoundingClientRect();
  return top < innerHeight && bottom > strip.offsetHeight;
}

function stateAt(p) {
  const mid = innerHeight / 2;
  const current = sections.findLast((s) => s.getBoundingClientRect().top <= mid) ?? sections[0];
  const name = current.dataset.scene;
  if (name === 'day') return dayState(hours(p));
  if (name === 'years') return { digits: '24:00', clock: 1, note: (reportOnScreen() && weekNote) || 'Day after day, 2020 to 2026' };
  return FIXED[name];
}

let last = '';
function tell(s) {
  const key = `${s.digits}|${s.clock.toFixed(3)}|${s.note}`;
  if (key === last) return;
  last = key;
  digits.textContent = s.digits;
  strip.style.setProperty('--clock', s.clock.toFixed(4));
  note.textContent = s.note;
}

const stepEls = $$('[data-steps] li');
const reach = Object.fromEntries(
  $$('[data-sl]').map((el) => {
    const [x0, y0, y1, x1] = el.getAttribute('d').match(/[\d.]+/g).map(Number);
    return [el.dataset.sl, { el, path: (f) => `M${x0} ${y0}V${(y0 + (y1 - y0) * f).toFixed(1)}H${x1}` }];
  }),
);
const ords = { buy: $('[data-ord="buy"]'), sell: $('[data-ord="sell"]') };
const clip = $('[data-clip]');
const tip = $('[data-tip]');
const fillMark = $('[data-fill]');
const chips = Object.fromEntries($$('[data-chip]').map((c) => [c.dataset.chip, c]));
const lotbar = $('[data-lotbar]');
const cap = $('[data-cap]');
const readout = $('[data-readout]');
const chartLabel = chart.getAttribute('aria-label');
const readoutText = readout.textContent;
const dayScene = $('[data-scene="day"]');

function priceAt(x) {
  const i = price.findIndex(([px]) => px >= x);
  if (i <= 0) return price[0][1];
  const [x0, y0] = price[i - 1];
  const [x1, y1] = price[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/* The light of the day: night until just before the entry hour, paper until late evening. Every token is checked for contrast against the background it lands on */
const DAWN = 5.75;
const DUSK = 22;
const DARK = { bg: [10, 10, 10], text: [237, 237, 237], gold: [240, 180, 41] };
const PAPER = { bg: [236, 230, 212], text: [20, 17, 10], gold: [122, 83, 0] };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const lum = (c) => {
  const [r, g, b] = c.map((v) => {
    const u = v / 255;
    return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const toward = (color, bg, to, min) => {
  let out = color;
  for (let i = 1; i <= 25 && ratio(out, bg) < min; i++) out = mix(color, to, i / 25);
  return out;
};
const rgb = (c) => `rgb(${c.join(' ')})`;
const sky = { f: 0 };
let turning = null;
function paintSky() {
  const { f } = sky;
  const bg = mix(DARK.bg, PAPER.bg, f);
  const text = lum(bg) <= 0.179 ? toward(DARK.text, bg, [255, 255, 255], 4.6) : toward(PAPER.text, bg, [0, 0, 0], 4.6);
  const gold = toward(mix(DARK.gold, PAPER.gold, f), bg, text, 3.1);
  const set = {
    bg,
    text,
    muted: toward(mix(text, bg, 0.38), bg, text, 4.6),
    gold,
    'gold-ink': ratio([0, 0, 0], gold) >= ratio([255, 255, 255], gold) ? [0, 0, 0] : [255, 255, 255],
    line: mix(text, bg, 0.82),
    panel: bg,
  };
  for (const [name, c] of Object.entries(set)) dayScene.style.setProperty(`--${name}`, rgb(c));
}

/* A turn of the light runs on time, not on scroll, and always to its end: nobody can rest on grey, and rocking the scroll cannot make it flash */
function light(t, atOnce = false) {
  const f = t >= DAWN && t < DUSK ? 1 : 0;
  if (atOnce) {
    turning?.kill();
    turning = null;
    sky.f = f;
    paintSky();
  } else if (!turning && f !== sky.f) {
    turning = gsap.to(sky, {
      f,
      duration: 0.45,
      ease: 'none',
      onUpdate: paintSky,
      onComplete() {
        turning = null;
        render();
      },
    });
  }
}

function lightOff() {
  turning?.kill();
  turning = null;
  sky.f = 0;
  for (const v of ['bg', 'text', 'muted', 'gold', 'gold-ink', 'line', 'panel']) dayScene.style.removeProperty(`--${v}`);
}

let drawn = null;
function drawDay(t, live) {
  if (drawn === t) return;
  drawn = t;
  const x = xOf(t);
  const y = priceAt(x);
  clip.setAttribute('width', x.toFixed(1));
  tip.style.left = `${((x / 600) * 100).toFixed(2)}%`;
  tip.style.top = `${((y / 400) * 100).toFixed(2)}%`;
  const f = clamp((t - 6) / 0.2);
  for (const { el, path } of Object.values(reach)) {
    el.setAttribute('d', path(f));
    el.style.opacity = f > 0 ? 1 : 0;
  }
  ords.buy.style.opacity = t >= 6.6 ? 1 : 0;
  ords.sell.style.opacity = t >= 6.8 ? 1 : 0;
  chips.fill.classList.toggle('is-off', t < fillT);
  chips.trail.classList.toggle('is-off', t < fillT);
  chips.trail.textContent = t < trailT ? 'Stop' : 'Trailing stop';
  fillMark.style.opacity = t >= fillT ? 1 : 0;
  if (armed !== t >= 6.6) setHighLow(t >= 6.6);
  moveTrailChip(x);
  lotbar.style.setProperty('--lot', `${clamp((t - 6.2) / 0.2) * 28}%`);
  cap.style.opacity = t >= 6.4 ? 1 : 0;
  const at = STEP_AT.findLastIndex((s) => t >= s);
  stepEls.forEach((li, i) => {
    li.classList.toggle('is-todo', live && i > at);
    li.classList.toggle('is-on', live && i === at && t < 24);
  });
  const text = `${clockText(t)} · ${dayNote(t)}`;
  readout.textContent = live ? text : readoutText;
  chart.setAttribute('aria-label', live ? `${chartLabel} At ${text}.` : chartLabel);
}

function resetDay() {
  drawn = null;
  drawDay(24, false);
  for (const li of stepEls) li.classList.remove('is-todo', 'is-on');
  for (const el of [...Object.values(reach).map((r) => r.el), ...Object.values(ords), cap, fillMark]) el.style.removeProperty('opacity');
  clip.setAttribute('width', 600);
  tip.style.left = '96.7%';
  tip.style.top = `${((priceAt(580) / 400) * 100).toFixed(2)}%`;
  for (const { el, path } of Object.values(reach)) el.setAttribute('d', path(1));
  lotbar.style.removeProperty('--lot');
  drawn = null;
}

/* Labels sit where no drawn line is, found for this size by trying places beside the line each one names */
const PIN = 4;
const hiLo = { hi: chips.hi.textContent, lo: chips.lo.textContent };
const spots = { hi: null, lo: null, home: null, trail: [] };
let armed = true;
let tipUnits = 580;
function setHighLow(on) {
  armed = on;
  for (const k of ['hi', 'lo']) chips[k].textContent = spots[k]?.[armed ? 1 : 0] ?? hiLo[k];
}

function moveTrailChip(xUnits) {
  tipUnits = xUnits;
  const slots = spots.trail;
  const tipPx = (xUnits / 600) * chart.clientWidth;
  const slot = slots.findLast((s) => s.right <= tipPx - 2) ?? spots.home;
  chips.trail.classList.toggle('is-lost', !slot);
  if (slot) chips.trail.style.transform = `translate(${slot.left}px, ${slot.top}px)`;
}

function place() {
  const W = chart.clientWidth;
  const H = chart.clientHeight;
  if (!W || !H) return;
  const sx = W / 600;
  const sy = H / 400;
  const rect = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });
  chart.classList.add('is-placed');
  const dots = [];
  const trace = (el) => {
    const len = el.getTotalLength();
    const step = 3 / Math.max(sx, sy);
    for (let l = 0; l <= len + step; l += step) {
      const p = el.getPointAtLength(Math.min(l, len));
      dots.push([p.x * sx, p.y * sy]);
    }
  };
  const shown = Object.values(reach).map(({ el }) => el.getAttribute('d'));
  Object.values(reach).forEach(({ el, path }) => el.setAttribute('d', path(1)));
  $$('svg .hl, svg .ord, svg .sl, svg .px, svg .trail', chart).forEach(trace);
  Object.values(reach).forEach(({ el }, i) => el.setAttribute('d', shown[i]));
  const [mx, my] = [(Number(fillMark.dataset.x) * sx), Number(fillMark.dataset.y) * sy];
  const radius = fillMark.offsetWidth / 2 + 1;
  for (let a = 0; a < 360; a += 15) dots.push([mx + radius * Math.cos((a * Math.PI) / 180), my + radius * Math.sin((a * Math.PI) / 180)]);
  const floor = H - 2;
  const frame = chart.getBoundingClientRect();
  const taken = $$('.hrs', chart).map((el) => {
    const r = el.getBoundingClientRect();
    return rect(r.left - frame.left - chart.clientLeft, r.top - frame.top - chart.clientTop, r.width, r.height);
  });
  const free = (r, margin = PIN) =>
    r.left >= 2 && r.right <= W - 2 && r.top >= 2 && r.bottom <= floor &&
    !dots.some(([x, y]) => x > r.left - margin && x < r.right + margin && y > r.top - margin && y < r.bottom + margin) &&
    !taken.some((o) => o.left - 2 < r.right && r.left < o.right + 2 && o.top - 2 < r.bottom && r.top < o.bottom + 2);
  const box = (el, text) => {
    el.textContent = text;
    return { w: el.offsetWidth, h: el.offsetHeight };
  };
  const put = (key, r, text) => {
    chips[key].textContent = text;
    chips[key].style.transform = `translate(${r.left}px, ${r.top}px)`;
    chips[key].classList.remove('is-lost');
    taken.push(r);
  };

  chips.tag.classList.add('is-lost');
  for (const text of ['Illustration · no scale', 'Illustration']) {
    const { w, h } = box(chips.tag, text);
    const spot = [];
    for (let top = 6; top + h < floor; top += 6) for (let left = 6; left + w < W - 2; left += 6) spot.push(rect(left, top, w, h));
    const at = spot.find((c) => free(c));
    if (at) {
      put('tag', at, text);
      break;
    }
  }

  const near = (ax, ay, w, h, max) => {
    const tries = [];
    for (let left = Math.max(2, ax - w - max); left <= Math.min(W - 2 - w, ax + max); left += 4)
      for (let top = Math.max(2, ay - h - max); top <= Math.min(floor - h, ay + max); top += 4) {
        const r = rect(left, top, w, h);
        const d = Math.hypot(Math.max(r.left - ax, 0, ax - r.right), Math.max(r.top - ay, 0, ay - r.bottom));
        if (d <= max) tries.push([d, r]);
      }
    return tries.sort((a, b) => a[0] - b[0]).find(([, r]) => free(r))?.[1];
  };

  /* Until the climb is long enough to carry its label, the label waits by the level the stop starts from; it has the fewest places to go, so it picks first */
  const trailEl = $('[data-trail]', chart);
  const start = trailEl.getPointAtLength((xOf(trailT) - xOf(fillT)) / 2);
  const shownName = chips.trail.textContent;
  const { w, h } = box(chips.trail, 'Trailing stop');
  chips.trail.textContent = shownName;
  spots.home = near(start.x * sx, start.y * sy, w, h, 20);
  if (spots.home) taken.push(spots.home);

  /* Each line is named twice, before its order arms and after, in one place that fits both. The high is named left of the fill or under its right end, never up where the stop climbs */
  const alongLine = (key, order, places) => {
    const lineY = $(`.hl--${key}`, chart).y1.baseVal.value * sy;
    const [name, short] = [hiLo[key].replace(order, ''), key === 'hi' ? 'High' : 'Low'];
    for (const pair of [[name, hiLo[key]], [name, short + order], [short, short + order], [name, name], [short, short]]) {
      const [a, b] = pair.map((text) => box(chips[key], text));
      const [w, h] = [Math.max(a.w, b.w), Math.max(a.h, b.h)];
      const lefts = Array.from({ length: Math.max(0, Math.ceil((W - 8 - w) / 6)) }, (_, i) => 6 + i * 6);
      const above = lefts.map((left) => rect(left, lineY - h - 6, w, h));
      const below = lefts.map((left) => rect(left, lineY + 6, w, h));
      const at = places(above, below).find((r) => free(r));
      if (at) {
        spots[key] = pair;
        return put(key, at, pair[1]);
      }
    }
    spots[key] = null;
    chips[key].classList.add('is-lost');
  };
  alongLine('hi', ' · buy stop', (above, below) => [...above.filter((r) => r.right < mx), ...below.reverse(), ...above]);
  alongLine('lo', ' · sell stop', (above, below) => [...below, ...above]);

  for (const text of ['Buy stop filled', 'Filled']) {
    const { w, h } = box(chips.fill, text);
    const best = near(mx, my, w, h, 70);
    if (best) {
      put('fill', best, text);
      break;
    }
    chips.fill.classList.add('is-lost');
  }

  const trailDots = [];
  const len = trailEl.getTotalLength();
  for (let l = 0; l <= len; l += 2) {
    const p = trailEl.getPointAtLength(l);
    trailDots.push([p.x * sx, p.y * sy]);
  }
  spots.trail = [];
  for (let right = W - 4; right > w + 4; right -= 6) {
    const under = Math.max(...trailDots.filter(([x]) => x >= right - w - 2 && x <= right + 2).map(([, y]) => y));
    const r = rect(right - w, under + 7, w, h);
    if (Number.isFinite(under) && free(r)) spots.trail.unshift({ left: r.left, top: r.top, right: r.right });
  }
  setHighLow(armed);
  moveTrailChip(tipUnits);
}

function render() {
  const p = dayP();
  const t = hours(p);
  drawDay(held ? t : 24, held);
  const { top, bottom } = hold.getBoundingClientRect();
  document.body.classList.toggle('is-chart', top < innerHeight && bottom > 0);
  if (held) light(t);
  tell(stateAt(p));
}

/* Room for the longest text, so nothing around it moves as the words change */
function reserve(el, texts, box = el) {
  box.style.minHeight = '';
  let tall = 0;
  for (const text of texts) {
    el.textContent = text;
    tall = Math.max(tall, box.offsetHeight);
  }
  box.style.minHeight = `${tall}px`;
}

/* Held only if the stage, with its longest words, fits under the strip; px lengths, so a height change moves nothing */
function engage() {
  const room = view - strip.offsetHeight;
  hold.classList.add('is-held');
  reserve(readout, NOTES.map((text) => `00:00 · ${text}`));
  const need = Math.ceil(stage.getBoundingClientRect().height);
  if (need > room) {
    disengage();
    return;
  }
  hold.style.setProperty('--need', `${need}px`);
  hold.style.setProperty('--run', `${view * 5.5}px`);
  runPx = view * 5.5 - room;
  held = true;
}

function disengage() {
  held = false;
  hold.classList.remove('is-held');
  for (const v of ['--need', '--run']) hold.style.removeProperty(v);
  readout.style.minHeight = '';
  lightOff();
  resetDay();
}

function built() {
  const drawer = $('[data-drawer]');
  scene(drawer, 'top 88%', (tl) =>
    tl
      .from(drawer, { clipPath: 'inset(0% 0% 100% 0%)', y: -36, duration: 0.9, ease: 'expo.out', clearProps: 'clipPath,transform' })
      .from($('.drawer__tab', drawer), { y: 18, opacity: 0, duration: 0.5, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.5),
  );
}

/* The chart goes black and comes back with the same two orders; where it is already in view the finished frame stays */
function restart() {
  const screen = $('[data-screen]');
  if (screen.getBoundingClientRect().top < innerHeight) return () => {};
  const off = $('[data-off]');
  const orders = $$('[data-order]');
  const now = $('[data-restart-now]');
  const final = now.textContent;
  const say = (text) => () => (now.textContent = text);
  scene(screen, 'top 72%', (tl) => {
    tl.call(say('Two stop orders sit on the chart.'), null, 0)
      .set(off, { display: 'grid', opacity: 0 }, 1.1)
      .call(say('MT5 restarts.'), null, 1.1)
      .to(off, { opacity: 1, duration: 0.12, ease: 'none' }, 1.1)
      .to(orders, { opacity: 0, duration: 0.01 }, 1.2)
      .to(off, { opacity: 0, duration: 0.25, ease: 'steps(3)' }, 2.5)
      .call(say('The EA sees it already acted today and leaves its orders alone.'), null, 2.5)
      .fromTo(orders, { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.5, ease: 'expo.out', stagger: 0.18, clearProps: 'transform,opacity', immediateRender: false }, 2.6)
      .set(off, { display: 'none' }, 2.8)
      .call(say(final), null, 4.2);
  });
  return () => {
    now.textContent = final;
  };
}

/* One position block swells to ten, then snaps back to one; ratio only */
function bug() {
  const track = $('[data-size]');
  if (track.getBoundingClientRect().top < innerHeight) return () => {};
  const blk = $('[data-blk]');
  const x = $('[data-size-x]');
  const now = $('[data-size-now]');
  const finalNow = now.textContent;
  const s = { n: 1 };
  scene(track, 'top 75%', (tl) => {
    tl.call(() => (now.textContent = 'The broker misreports its tick value'), null, 0)
      .to(blk, { scaleX: 10, backgroundColor: '#b42324', duration: 1.5, ease: 'power2.in' }, 0.3)
      .to(s, { n: 10, duration: 1.5, ease: 'power2.in', onUpdate: () => (x.textContent = `${Math.max(1, Math.round(s.n))}x`) }, 0.3)
      .call(() => (now.textContent = 'Ten times the intended size'), null, 1.8)
      .to(blk, { scaleX: 1, backgroundColor: '#14110a', duration: 0.22, ease: 'power4.out', clearProps: 'transform,backgroundColor' }, 2.6)
      .to(s, { n: 1, duration: 0.22, ease: 'power4.out', onUpdate: () => (x.textContent = `${Math.max(1, Math.round(s.n))}x`) }, 2.6)
      .call(() => (now.textContent = finalNow), null, 2.9);
  });
  return () => {
    x.textContent = '1x';
    now.textContent = finalNow;
  };
}

function loses() {
  const rec = $('[data-rec]');
  if (rec.getBoundingClientRect().top < innerHeight) return () => {};
  const risk = $('[data-risk]');
  const x = $('[data-risk-x]');
  const final = x.textContent;
  scene(rec, 'top 75%', (tl) => {
    tl.call(() => (x.textContent = 'full'), null, 0)
      .from($$('[data-bars] li'), { scaleY: 0, duration: 0.5, ease: 'expo.out', stagger: 0.14, clearProps: 'transform' }, 0.1)
      .fromTo(risk, { width: '100%' }, { width: '10%', duration: 0.9, ease: 'power3.inOut', clearProps: 'width' }, 1.9)
      .call(() => (x.textContent = final), null, 2.8);
  });
  return () => {
    x.textContent = final;
  };
}

/* How much of the curve is drawn follows the scroll from the first frame, before the weekly data has arrived; a picked week shows the whole curve */
function curveDraw() {
  const plot = $('[data-plot]');
  const rect = $('[data-draw]', plot);
  const state = { progress: 1, whole: false, changed: () => {} };
  plot.parentElement.classList.add('is-wait');
  state.paint = () => {
    rect.setAttribute('width', (state.whole ? 1 : state.progress) * 1000);
    state.changed();
  };
  const follow = ({ progress }) => {
    state.progress = calm.matches ? 1 : progress;
    state.paint();
  };
  ScrollTrigger.create({ trigger: plot, start: 'top 92%', end: 'bottom bottom', onUpdate: follow, onRefresh: follow });
  return state;
}

/* The balance curve's week-by-week reading; the data is the tester's own JSON, fetched from the page's assets */
async function balance(draw) {
  const root = $('[data-curve]');
  const plot = $('[data-plot]', root);
  const link = $('[data-curve-data]');
  const data = await fetch(link.href).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
  root.classList.remove('is-wait');
  const { curve, currency } = data;
  const top = Number(root.dataset.top);
  const t0 = Date.parse(root.dataset.from);
  const span = Date.parse(root.dataset.to) - t0;
  const xs = curve.map((p) => ((Date.parse(p.t) - t0) / span) * 1000);
  const ys = curve.map((p) => 400 - (p.b / top) * 400);
  const lastIx = curve.length - 1;
  const dot = $('.bt-dot', plot);
  const tipEl = $('.bt-tip', plot);
  const svg = $('svg', plot);
  const label = plot.getAttribute('aria-label');
  let active = null;
  let tipIx = lastIx;
  for (const el of [dot, tipEl]) Object.assign(el.style, { left: '0', top: '0' });
  new ResizeObserver(() => show()).observe(plot);

  const show = () => {
    const i = active ?? tipIx;
    const value = fmtMoney(curve[i].b, currency);
    const when = i === 0 ? `Deposit, ${fmtDay(curve[0].t)}` : `Week to ${fmtDay(curve[i].t)}`;
    plot.setAttribute('aria-valuenow', i);
    plot.setAttribute('aria-valuetext', `${value}, ${when}`);
    tipEl.dataset.side = xs[i] > 500 ? 'left' : 'right';
    tipEl.dataset.v = ys[i] < 200 ? 'below' : 'above';
    const at = `translate(${(xs[i] / 1000) * plot.clientWidth}px, ${(ys[i] / 400) * plot.clientHeight}px)`;
    dot.style.transform = `${at} translate(-50%, -50%)`;
    tipEl.style.transform = `${at} translate(${tipEl.dataset.side === 'left' ? 'calc(-100% - 0.9rem)' : '0.9rem'}, calc(-50% ${tipEl.dataset.v === 'below' ? '+' : '-'} 1.5rem))`;
    $('strong', tipEl).textContent = value;
    $('span', tipEl).textContent = when;
    const box = tipEl.getBoundingClientRect();
    const shift = Math.max(0, 4 - box.left) - Math.max(0, box.right - (innerWidth - 4));
    if (shift) tipEl.style.transform = `translate(${shift}px, 0) ${tipEl.style.transform}`;
    $('.bt-cross', svg)?.remove();
    if (active !== null) {
      const cross = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      cross.setAttribute('class', 'bt-cross');
      cross.setAttribute('x1', xs[i]);
      cross.setAttribute('x2', xs[i]);
      cross.setAttribute('y1', 0);
      cross.setAttribute('y2', 400);
      svg.append(cross);
    }
    weekNote = `${when} · ${value}`;
    render();
  };

  const pick = () => {
    draw.whole = active !== null;
    draw.paint();
  };

  const nearest = (event) => {
    const box = plot.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 1000;
    let best = 0;
    xs.forEach((v, i) => {
      if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = i;
    });
    active = best;
    pick();
  };

  plot.removeAttribute('role');
  Object.entries({ role: 'slider', tabindex: 0, 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': lastIx }).forEach(([k, v]) => plot.setAttribute(k, v));
  plot.addEventListener('pointerdown', nearest);
  plot.addEventListener('pointermove', nearest);
  plot.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') {
      active = null;
      pick();
    }
  });
  plot.addEventListener('blur', () => {
    active = null;
    pick();
  });
  plot.addEventListener('keydown', (e) => {
    const at = active ?? tipIx;
    const moves = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: lastIx };
    if (!(e.key in moves)) return;
    e.preventDefault();
    active = clamp(moves[e.key], 0, lastIx);
    pick();
  });
  draw.changed = () => {
    tipIx = draw.progress >= 1 ? lastIx : Math.max(0, xs.findLastIndex((x) => x <= draw.progress * 1000));
    show();
  };
  draw.changed();
  return draw;
}


let size = '';
let reader = null;
const stripSize = () => `${strip.offsetWidth}x${strip.offsetHeight}`;

/* The scene mid-screen and how far through it the reader is; skipped once a new width has moved everything */
function noteReader() {
  if (stripSize() !== size) return;
  const mid = innerHeight / 2;
  const section = scrollY > 0 && sections.findLast((s) => s.getBoundingClientRect().top <= mid);
  if (!section) return void (reader = null);
  const { top, height } = section.getBoundingClientRect();
  reader = { section, at: (mid - top) / height };
}

function fitStrip() {
  document.body.style.removeProperty('--strip-h');
  reserve(note, [...NOTES, ...Object.values(FIXED).map((s) => s.note), widestWeek], strip);
  last = '';
}

/* Decides whether the day scene is held. Runs on a new width, text size or motion preference, never on height alone */
function arrange() {
  noteReader();
  disengage();
  size = stripSize();
  fitStrip();
  size = stripSize();
  document.body.style.setProperty('--strip-h', `${strip.offsetHeight}px`);
  hold.style.height = '100svh';
  view = hold.offsetHeight;
  hold.style.removeProperty('height');
  document.body.style.setProperty('--view', `${view}px`);
  if (!calm.matches) engage();
  place();
  if (reader) {
    const { top, height } = reader.section.getBoundingClientRect();
    scrollTo({ top: scrollY + top + reader.at * height - innerHeight / 2, behavior: 'instant' });
  }
  ScrollTrigger.refresh();
  if (held) light(hours(dayP()), true);
  render();
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  arrange();
  calm.addEventListener('change', arrange);
  new ResizeObserver(() => stripSize() !== size && arrange()).observe(strip);
  new ResizeObserver(place).observe(chart);
  addEventListener(
    'scroll',
    () => {
      noteReader();
      render();
    },
    { passive: true },
  );
  const draw = curveDraw();
  balance(draw).catch(() => {
    $('[data-curve]').classList.remove('is-wait');
    draw.whole = true;
    draw.paint();
  });
  gsap.matchMedia().add(moving, () => {
    setBars();
    built();
    ledgers();
    exitPrompt();
    const undo = [restart(), bug(), loses()];
    return () => undo.forEach((f) => f());
  });
  document.fonts.ready.then(arrange);
}
