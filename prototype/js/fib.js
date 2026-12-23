import { $, $$, calm, exitPrompt, moving, scene, setBars } from './case-motion.js';

const sections = $$('main section');
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const part = (p, from, to) => clamp((p - from) / (to - from));
const smooth = (t) => t * t * (3 - 2 * t);
const show = (el, on) => el.style.setProperty('visibility', on ? 'visible' : 'hidden');
const clear = (els, ...names) => els.forEach((el) => names.forEach((n) => el.style.removeProperty(n)));

/* 2. Price draws itself, and each part appears when the indicator would draw it */
const parts = $$('[data-setup] [data-part]');
const steps = $$('[data-steps] li');
const path = $('[data-path]');
const NEEDS = { swing: 0.17, bos: 0.34, size: 0.42, zone: 0.52, touch: 0.79, tp1: 0.9 };
const STEP_AT = [0, 0.32, 0.42, 0.52, 0.62, 0.79];
/* How far price has come, in percent of the drawing, at each part of the scroll */
const PRICE_AT = [
  [0, 4],
  [0.17, 24.5],
  [0.34, 50.2],
  [0.42, 59],
  [0.62, 59],
  [0.79, 73.6],
  [0.9, 85.2],
  [0.97, 100],
];
function priceAt(p) {
  const i = PRICE_AT.findIndex(([at]) => at > p);
  if (i < 0) return 100;
  const [a, b] = [PRICE_AT[i - 1], PRICE_AT[i]];
  return lerp(a[1], b[1], part(p, a[0], b[0]));
}

const draws = {
  root: $('[data-hold="draws"]'),
  views: 4,
  start() {},
  draw(p) {
    path.style.setProperty('clip-path', `inset(-5% ${(100 - priceAt(p)).toFixed(2)}% -5% -5%)`);
    for (const el of parts) show(el, p >= NEEDS[el.dataset.part]);
    const now = STEP_AT.findLastIndex((at) => p >= at);
    steps.forEach((li, i) => {
      li.classList.toggle('is-now', i === now);
      if (i === now) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
  },
  finish() {
    clear([path], 'clip-path');
    clear(parts, 'visibility');
    for (const li of steps) {
      li.classList.remove('is-now');
      li.removeAttribute('aria-current');
    }
  },
};

/* 4. Two paths flatten into one line, then five ranges close in on it */
const duel = $('[data-duel]');
const lines = $$('[data-line]').map((el) => ({
  el,
  drawn: el.getAttribute('points'),
  points: el
    .getAttribute('points')
    .split(' ')
    .map((p) => p.split(',').map(Number)),
}));
const rails = $$('[data-rail]');
const zone = $('.duel__zone');
const key = $('[data-key]');
const axis = [$('[data-zero]'), ...$$('[data-axis]')];
const says = $$('[data-say]');
const cols = $$('.col').map((el) => ({
  bar: $('.col__bar', el),
  mid: $('.col__mid', el),
  figures: $('.col__n', el),
  to: ['--t', '--b'].map((v) => parseFloat(el.style.getPropertyValue(v))),
}));
const [DRAWN, FLAT, LINE] = [0.22, 0.29, 0.4];
const TAKES = 0.17;
const colAt = (i) => 0.45 + i * 0.07;

const toss = {
  root: $('[data-hold="toss"]'),
  views: 5,
  start() {
    this.foot = $('.col__n').offsetHeight;
  },
  draw(p) {
    const run = part(p, 0, DRAWN);
    const flat = 1 - smooth(part(p, FLAT, LINE));
    const lined = p >= LINE;
    /* The ranges leave room for their figures below, so the line settles above the middle */
    const lift = ((1 - flat) * this.foot * 500) / duel.offsetHeight;
    show(duel, !lined);
    for (const { el, points } of lines) el.setAttribute('points', points.map(([x, y]) => `${x},${(y * flat - lift).toFixed(1)}`).join(' '));
    $('.duel__svg').style.setProperty('clip-path', `inset(-5% ${(94 - run * 94).toFixed(2)}% -5% -5%)`);
    for (const el of [...rails, zone, key]) show(el, p < FLAT);
    for (const el of axis) show(el, lined);
    cols.forEach(({ bar, mid, figures, to }, i) => {
      const t = part(p, colAt(i), colAt(i) + TAKES);
      const eased = 1 - (1 - t) ** 3;
      show(bar, p >= colAt(i));
      bar.classList.toggle('is-soft', t < 1);
      bar.style.setProperty('top', `${lerp(-12, to[0], eased).toFixed(2)}%`);
      bar.style.setProperty('bottom', `${lerp(-12, to[1], eased).toFixed(2)}%`);
      show(mid, t >= 1);
      show(figures, t >= 1);
    });
    const now = p < FLAT ? 0 : p < colAt(4) + TAKES ? 1 : 2;
    says.forEach((el, i) => show(el, i === now));
  },
  finish() {
    for (const { el, drawn } of lines) el.setAttribute('points', drawn);
    clear([$('.duel__svg')], 'clip-path');
    clear([duel, ...rails, zone, key, ...axis, ...says], 'visibility');
    for (const { bar, mid, figures } of cols) {
      bar.classList.remove('is-soft');
      clear([bar, mid, figures], 'visibility', 'top', 'bottom');
    }
  },
};

const holds = [draws, toss].map((h) => Object.assign(h, { stage: $('.stage', h.root), held: false, runPx: 1, at: null }));
let view = 0;

/* Held only if the stage, with its longest words, fits the screen; px lengths, so a height change moves nothing */
function engage(h) {
  h.root.classList.add('is-held');
  h.start();
  h.stage.style.height = 'auto';
  const need = Math.ceil(h.stage.getBoundingClientRect().height);
  h.stage.style.removeProperty('height');
  h.need = need;
  if (need > view) return disengage(h);
  h.root.style.setProperty('--need', `${need}px`);
  h.root.style.setProperty('--run', `${view * h.views}px`);
  h.runPx = view * h.views - Math.max(need, view);
  h.held = true;
}

function disengage(h) {
  h.held = false;
  h.at = null;
  h.root.classList.remove('is-held');
  for (const v of ['--need', '--run']) h.root.style.removeProperty(v);
  h.finish();
}

function render() {
  for (const h of holds) {
    if (!h.held) continue;
    const p = clamp(-h.root.getBoundingClientRect().top / h.runPx);
    if (p === h.at) continue;
    h.at = p;
    h.draw(p);
  }
}

let size = '';
let reader = null;
let seen = 0;
const layoutSize = () => `${sections[0].offsetWidth}x${getComputedStyle(document.documentElement).fontSize}`;

/* The scene mid-screen and how far through it the reader is; skipped once a new width has moved everything */
function noteReader() {
  if (layoutSize() !== size) return;
  const mid = innerHeight / 2;
  const section = scrollY > 0 && sections.findLast((s) => s.getBoundingClientRect().top <= mid);
  if (!section) return void (reader = null);
  const { top, height } = section.getBoundingClientRect();
  reader = { section, at: (mid - top) / height };
}

/* Runs on a new width, text size or motion preference, never on height alone */
function arrange() {
  noteReader();
  holds.forEach(disengage);
  const { root } = holds[0];
  root.style.height = '100svh';
  view = root.offsetHeight;
  root.style.removeProperty('height');
  document.body.style.setProperty('--view', `${view}px`);
  document.body.style.setProperty('--cav-px', `${$('.caveat').offsetHeight}px`);
  if (!calm.matches) holds.forEach(engage);
  size = layoutSize();
  seen = innerHeight;
  ScrollTrigger.refresh();
  const kept = reader;
  putBack(kept);
  render();
  requestAnimationFrame(() => putBack(kept));
}

function putBack(at) {
  if (!at) return;
  const { top, height } = at.section.getBoundingClientRect();
  scrollTo({ top: scrollY + top + at.at * height - innerHeight / 2, behavior: 'instant' });
}

/* A height change alone keeps the layout unless a scene no longer fits, or the screen is far from the one measured */
function heightChanged() {
  if (calm.matches || layoutSize() !== size) return;
  const room = Math.min(view, innerHeight);
  const wrong = holds.some((h) => h.held !== h.need <= room);
  if (wrong || Math.abs(innerHeight - seen) > 120) arrange();
}

/* 5. Pick a result, or take the 21:55 close away. Works without the motion library */
function board() {
  const root = $('[data-board]');
  const read = $('[data-read]', root);
  const out = $$('[data-out]', read);
  const bar = $('[data-readbar]', read);
  const open = $('[data-open]', root);
  const cells = $$('.cell input', root);
  const toggle = $('[data-switch] input', root);
  const tell = () => {
    const input = cells.find((c) => c.checked);
    for (const el of out) el.textContent = input.dataset[el.dataset.out] ?? '';
    const [t, b, m] = ['--t', '--b', '--m'].map((v) => parseFloat(input.parentNode.style.getPropertyValue(v)));
    bar.style.setProperty('--t', `${t}%`);
    bar.style.setProperty('--b', `${b}%`);
    bar.style.setProperty('--mm', `${(((m - t) / (100 - t - b)) * 100).toFixed(1)}%`);
  };
  const pick = (input) => {
    input.checked = true;
    tell();
  };
  root.addEventListener('change', ({ target }) => {
    if (target !== toggle) return tell();
    open.hidden = toggle.checked;
    if (!toggle.checked) {
      pick($('[data-tf="M30"]', open));
      open.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } else if (open.contains(cells.find((c) => c.checked))) pick(cells[0]);
  });
  root.addEventListener('keydown', (e) => {
    const step = { ArrowUp: -5, ArrowDown: 5 }[e.key];
    const at = cells.indexOf(e.target);
    if (!step || at < 0) return;
    e.preventDefault();
    const next = cells[at + step];
    if (!next || (open.hidden && open.contains(next))) return;
    next.focus();
    pick(next);
  });
  root.classList.add('is-live');
  read.hidden = false;
  $('[data-switch]', root).hidden = false;
  toggle.checked = true;
  open.hidden = true;
  pick(cells[0]);
}

function settleVersions() {
  const root = $('[data-versions]');
  scene(root, 'top 45%', (tl) => {
    root.classList.add('is-v1');
    tl.call(() => root.classList.remove('is-v1'), null, 0.01);
  });
  return () => root.classList.remove('is-v1');
}

function landCells() {
  scene($('.grid'), 'top 75%', (tl) =>
    tl.from($$('.grid > .row:not([hidden]) .row__cells'), { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.7, ease: 'expo.out', stagger: 0.12, clearProps: 'clipPath' }),
  );
}

function fillFields() {
  scene($('[data-fields]'), 'top 75%', (tl) =>
    tl.from($$('.field'), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'none', stagger: 0.9, clearProps: 'clipPath' }),
  );
}

board();

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  arrange();
  calm.addEventListener('change', arrange);
  addEventListener('resize', heightChanged);
  const watch = new ResizeObserver(() => layoutSize() !== size && arrange());
  [sections[0], $('.caveat')].forEach((el) => watch.observe(el));
  addEventListener(
    'scroll',
    () => {
      noteReader();
      render();
    },
    { passive: true },
  );
  gsap.matchMedia().add(moving, () => {
    setBars();
    exitPrompt();
    landCells();
    fillFields();
    return settleVersions();
  });
  document.fonts.ready.then(arrange);
}
