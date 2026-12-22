import { $, $$, calm, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';

const sections = $$('main > section');
const chart = $('[data-chart]');
const svg = $('svg', chart);
const list = $('[data-steps]');
const steps = $$('li', list);
const readout = $('[data-readout]');
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* The candle's own numbers, printed on the drawing by scripts/onebar-day.ts */
const { y0: Y0, k: K, series: raw, order, fill, trail, flat, rungs: levels } = svg.dataset;
const series = raw.split(',').map(Number);
const rungs = levels.split(',').map((r) => r.split(':').map(Number));
const [ORDER, FILL, TRAIL, FLAT] = [order, fill, trail, flat].map(Number);
const yOf = (pts) => Number(Y0) - pts * Number(K);
const line = (key) => $(`[data-line="${key}"]`, svg);
const mark = (key) => $(`[data-mark="${key}"]`, svg);
const [BRACKET, SL_Y] = [Number(line('sl').getAttribute('x1')) / 1000, line('sl').getAttribute('y1')];

/* The part of a left-to-right line that is drawn once it has reached x */
function upTo(points, x) {
  const i = points.findIndex(([px]) => px > x);
  if (i < 0) return points;
  if (i === 0) return points.slice(0, 1);
  const [a, b] = [points[i - 1], points[i]];
  return [...points.slice(0, i), [x, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))]];
}
const pathOf = (points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
const day = series.map((p, i) => [i / (series.length - 1), p]);

/* What each step of the list becomes true, as a share of the day */
const WHEN = [0, ORDER, BRACKET, TRAIL, 0.99, FLAT];
const ORDERED = [0, 1, 2, 3, 5];
const TEXTS = [
  'The candle opens',
  'Buy stop set at the previous day high',
  'Stops and target scaled by ATR',
  'Buy stop filled. The stop loss sits below it',
  'In profit: the stop trails price, up only',
  'The trade closed before midnight',
  'Midnight. The candle closes',
];
const phase = (s) => [ORDER, BRACKET, FILL, TRAIL, FLAT, 0.99].filter((t) => s >= t).length;
const chartLabel = chart.getAttribute('aria-label');
const readoutText = readout.textContent;
const posts = $$('[data-post]', chart);
const names = $$('[data-name]', chart);
const sides = $$('[data-side]', chart);
const finished = $$('[data-line], [data-wick], [data-mark], [data-body], [data-floor], [data-price]', svg).map((el) => [el, [...el.attributes].map((a) => [a.name, a.value])]);

const set = (el, attrs) => Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
const show = (el, on) => el.style.setProperty('visibility', on ? 'visible' : 'hidden');

/* The stop as drawn: it eases up to each EA level with the scroll, a little late, so a 30 px rock changes under a quarter of the view */
const GROW = 0.03;
const grown = (s, from, over = GROW) => clamp((s - from) / over);
function stopLevels(s) {
  let level = Number(SL_Y);
  return rungs.filter(([at]) => s >= at).map(([at, pts], i) => {
    level = lerp(level, yOf(pts), grown(s, at, i ? GROW : GROW * 2));
    return [at, level];
  });
}

/* The day as it is at one moment: the body from the open to price, the wicks to the extremes so far, the floor under the trade */
function drawDay(s) {
  const past = upTo(day, s);
  const pts = past.map(([, p]) => p);
  const price = pts.at(-1);
  const [high, low] = [Math.max(...pts, 0), Math.min(...pts, 0)];
  const [top, bottom] = [yOf(Math.max(price, 0)), yOf(Math.min(price, 0))];
  set($('[data-body]', svg), { y: top.toFixed(1), height: (bottom - top).toFixed(1) });
  for (const post of posts) post.style.transform = `translateY(${(top / 10).toFixed(2)}%) scaleY(${((bottom - top) / 1000).toFixed(4)})`;
  set($('[data-wick="hi"]', svg), { y1: yOf(high).toFixed(1), y2: top.toFixed(1) });
  set($('[data-wick="lo"]', svg), { y1: bottom.toFixed(1), y2: yOf(low).toFixed(1) });
  $('[data-price]', svg).setAttribute('d', pathOf(past.map(([x, p]) => [x * 1000, yOf(p)])));
  mark('px').setAttribute('d', `M${(s * 1000).toFixed(1)} ${yOf(price).toFixed(1)}h.01`);

  const filled = s >= FILL;
  const pending = filled ? FILL * 1000 : 1000;
  line('order').setAttribute('x2', pending);
  line('sl').setAttribute('x2', pending);
  line('tp').setAttribute('x2', s >= FLAT ? FLAT * 1000 : 1000);
  const climbed = stopLevels(s);
  const floor = $('[data-floor]', svg);
  floor.setAttribute(
    'd',
    `M${FILL * 1000} 1000V${lerp(1000, Number(SL_Y), grown(s, FILL)).toFixed(1)}${climbed.map(([at, y]) => `H${(at * 1000).toFixed(1)}V${y.toFixed(1)}`).join('')}H${lerp(1000, FLAT * 1000, grown(s, FLAT)).toFixed(1)}V1000Z`,
  );
  show(floor, filled);
  const on = { order: s >= ORDER, tp: s >= BRACKET, sl: s >= BRACKET, fill: filled, close: s >= FLAT, trail: s >= TRAIL + GROW * 1.4, wick: price >= 0 && low < -40 };
  for (const el of [line('order'), line('tp'), line('sl'), mark('fill'), mark('close')]) show(el, on[el.dataset.line ?? el.dataset.mark]);
  for (const el of names) show(el, on[el.dataset.name]);

  const over = { open: price < 0, pdh: !filled, order: !filled };
  for (const el of sides) el.classList.toggle('is-over', over[el.dataset.side]);

  chart.setAttribute('aria-label', `${chartLabel} Now: ${TEXTS[phase(s)]}.`);
  speak(s);
}

/* The big words and the marked step change at most twice a second, so rocking around a step cannot make them flash */
const WORDS_HOLD = 500;
const words = { phase: -1, at: -WORDS_HOLD, later: 0 };
function speak(s) {
  clearTimeout(words.later);
  const next = phase(s);
  if (next === words.phase) return;
  const wait = words.at + WORDS_HOLD - performance.now();
  if (wait > 0) return void (words.later = setTimeout(speak, wait, s));
  Object.assign(words, { phase: next, at: performance.now() });
  const current = ORDERED.findLast((i) => WHEN[i] <= s);
  steps.forEach((li, i) => {
    li.classList.toggle('is-todo', WHEN[i] > s);
    li.classList.toggle('is-on', i === current);
  });
  readout.textContent = TEXTS[next];
}

function finishDay() {
  clearTimeout(words.later);
  Object.assign(words, { phase: -1, at: -WORDS_HOLD });
  for (const [el, attrs] of finished) {
    el.removeAttribute('style');
    for (const [k, v] of attrs) el.setAttribute(k, v);
  }
  for (const el of [...names, ...posts, readout]) el.removeAttribute('style');
  steps.forEach((li) => li.classList.remove('is-todo', 'is-on'));
  readout.textContent = readoutText;
  for (const el of sides) el.classList.remove('is-over');
  chart.setAttribute('aria-label', chartLabel);
}

/* Room for the longest words, so the steps under them never move */
function reserveDay() {
  const heights = TEXTS.map((text) => {
    readout.textContent = text;
    return readout.offsetHeight;
  });
  readout.style.minHeight = `${Math.max(...heights)}px`;
}

/* 4. The trade runs to the wall, bursts through it, and the stop loss ends it in the next candle */
const fig = $('[data-out]');
const trade = $('[data-trade]', fig);
const tradeD = trade.getAttribute('d');
const tradePts = tradeD.slice(1).split('L').map((p) => p.split(' ').map(Number));
const shards = $$('[data-at]', $('[data-shards]', fig));
const endings = $$('[data-hit]', fig);
function drawOut(p) {
  const x = lerp(tradePts[0][0], tradePts.at(-1)[0], clamp(p / 0.86));
  trade.setAttribute('d', pathOf(upTo(tradePts, x)));
  for (const el of shards) el.style.setProperty('--q', (1 - (1 - clamp((x - Number(el.dataset.at)) / 130)) ** 3).toFixed(3));
  for (const el of endings) show(el, p >= 0.86);
}
function finishOut() {
  trade.setAttribute('d', tradeD);
  for (const el of shards) el.style.removeProperty('--q');
  for (const el of endings) el.style.removeProperty('visibility');
}

const holds = [
  { root: $('[data-hold]'), views: 5.5, draw: drawDay, finish: finishDay, reserve: reserveDay },
  { root: $('[data-escape]'), views: 3, draw: drawOut, finish: finishOut, reserve() {} },
].map((h) => ({ ...h, stage: $('.stage', h.root), held: false, runPx: 1, at: null }));
let view = 0;

/* Held only if the stage, with its longest words, fits the screen; px lengths, so a height change moves nothing */
function engage(h) {
  h.root.classList.add('is-held');
  h.reserve();
  const need = Math.ceil(h.stage.getBoundingClientRect().height);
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

/* The thin candle outside the right wall fills with the way up */
const gauge = Object.assign(document.createElement('div'), { className: 'gauge', innerHTML: '<div class="gauge__body"><i></i></div>' });
gauge.setAttribute('aria-hidden', 'true');
document.body.append(gauge);

function render() {
  for (const h of holds) {
    if (!h.held) continue;
    const p = clamp(-h.root.getBoundingClientRect().top / h.runPx);
    if (p !== h.at) h.draw(p);
    h.at = p;
  }
  const room = document.documentElement.scrollHeight - innerHeight;
  gauge.style.setProperty('--p', room > 0 ? clamp(scrollY / room).toFixed(4) : 0);
}

let size = '';
let reader = null;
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

/* Decides which scenes are held. Runs on a new width, text size or motion preference, never on height alone */
function arrange() {
  noteReader();
  holds.forEach(disengage);
  const { root } = holds[0];
  root.style.height = '100svh';
  view = root.offsetHeight;
  root.style.removeProperty('height');
  document.body.style.setProperty('--view', `${view}px`);
  if (!calm.matches) holds.forEach(engage);
  size = layoutSize();
  if (reader) {
    const { top, height } = reader.section.getBoundingClientRect();
    scrollTo({ top: scrollY + top + reader.at * height - innerHeight / 2, behavior: 'instant' });
  }
  ScrollTrigger.refresh();
  render();
}

/* 2. The plain candle is drawn, the spread closes over it, the family is stamped rejected */
function plain() {
  const root = $('[data-plain]');
  const [top, bot] = $$('[data-slab]', root);
  scene(root, 'top 60%', (tl) => {
    tl.from($('[data-gain]', root), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.9, ease: 'expo.out', clearProps: 'transform' })
      .from(top, { yPercent: -101, duration: 0.8, ease: 'power3.in', clearProps: 'transform' }, 1.2)
      .from(bot, { yPercent: 101, duration: 0.8, ease: 'power3.in', clearProps: 'transform' }, 1.2)
      .from($('[data-stamp]', root), { opacity: 0, scale: 1.8, duration: 0.3, ease: 'power4.in', clearProps: 'opacity,transform' }, 2.2);
  });
}

/* 5. One solid candle pulls apart into its six parts as it arrives; a tapped part slides out and stays out */
function plates() {
  $('.how--tap').hidden = false;
  for (const btn of $$('.plate', $('[data-plates]'))) {
    btn.addEventListener('click', () => btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') !== 'true'));
  }
}
function pullApart() {
  const root = $('[data-plates]');
  const parts = $$('.plate', root);
  let shut = [];
  const measure = () => {
    const h = parts[0].offsetHeight;
    const tops = parts.map((b) => b.parentElement.offsetTop + b.offsetTop);
    const mid = (tops[0] + tops.at(-1)) / 2;
    shut = tops.map((t, i) => mid + (i - (parts.length - 1) / 2) * h - t);
  };
  const follow = ({ progress }) => parts.forEach((b, i) => b.style.setProperty('--shut', `${(shut[i] * (1 - progress)).toFixed(1)}px`));
  const st = ScrollTrigger.create({
    trigger: root,
    start: 'top 70%',
    end: 'top 12%',
    onRefreshInit: measure,
    onRefresh: follow,
    onUpdate: follow,
  });
  measure();
  follow(st);
  return () => parts.forEach((b) => b.style.removeProperty('--shut'));
}

/* 6 and 7. Twelve years as twelve candles. They grow as the line reaches them; a picked year shows whole */
function candles(root) {
  const plot = $('.ob-plot', root);
  const rects = $$('[data-candles] rect', plot);
  const cut = $('[data-cut]', plot);
  const draw = $('[data-draw]', plot);
  const picks = $$('[data-year]', plot);
  const read = $('[data-read]', root);
  const state = { p: 1, whole: false };
  const n = rects.length;
  const cutAt = cut ? Number(cut.getAttribute('x1')) / 1000 : 0;
  const paint = () => {
    const p = state.whole ? 1 : state.p;
    rects.forEach((r, i) => r.style.setProperty('transform', `scaleY(${clamp(p * n - i).toFixed(3)})`));
    draw?.setAttribute('width', (p * 1000).toFixed(1));
    cut?.style.setProperty('transform', `scaleY(${clamp((p - cutAt) * n).toFixed(3)})`);
  };
  const follow = ({ progress }) => {
    state.p = calm.matches ? 1 : progress;
    paint();
  };
  ScrollTrigger.create({ trigger: plot, start: 'top 92%', end: 'bottom 55%', onUpdate: follow, onRefresh: follow });
  if (!picks.length) return;
  plot.setAttribute('role', 'group');
  for (const btn of picks) btn.hidden = false;
  read.hidden = false;
  const hint = 'Pick a year to read its start and end balance';
  read.textContent = hint;
  let at = -1;
  const choose = (i) => {
    at = i;
    picks.forEach((b, k) => {
      b.setAttribute('aria-pressed', k === i);
      b.tabIndex = k === Math.max(i, 0) ? 0 : -1;
    });
    rects.forEach((r, k) => r.classList.toggle('is-dim', i >= 0 && k !== i));
    read.textContent = i >= 0 ? picks[i].getAttribute('aria-label') : hint;
    state.whole = i >= 0;
    paint();
  };
  choose(-1);
  picks.forEach((btn, i) => {
    btn.addEventListener('click', () => choose(at === i ? -1 : i));
    btn.addEventListener('keydown', (e) => {
      const to = { ArrowLeft: i - 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowDown: i + 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const next = clamp(to, 0, n - 1);
      choose(next);
      picks[next].focus();
    });
  });
  plot.addEventListener('focusout', (e) => {
    if (!plot.contains(e.relatedTarget) && at >= 0) choose(-1);
  });
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  arrange();
  calm.addEventListener('change', arrange);
  const watch = new ResizeObserver(() => layoutSize() !== size && arrange());
  [sections[0], list].forEach((el) => watch.observe(el));
  addEventListener(
    'scroll',
    () => {
      noteReader();
      render();
    },
    { passive: true },
  );
  plates();
  $$('[data-candle-chart], .ob-split').forEach(candles);
  gsap.matchMedia().add(moving, () => {
    document.body.classList.add('is-moving');
    setBars();
    ledgers();
    exitPrompt();
    plain();
    const close = pullApart();
    return () => {
      close();
      document.body.classList.remove('is-moving');
    };
  });
  document.fonts.ready.then(arrange);
}
