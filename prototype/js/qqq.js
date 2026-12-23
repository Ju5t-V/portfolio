import { $, $$, calm, exitPrompt, moving, scene, setBars } from './case-motion.js';

const sections = $$('main section');
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const part = (p, from, to) => clamp((p - from) / (to - from));
const show = (el, on) => el.style.setProperty('visibility', on ? 'visible' : 'hidden');
const set = (el, attrs) => Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));

function upTo(points, x) {
  const i = points.findIndex(([px]) => px > x);
  if (i < 0) return points;
  if (i === 0) return points.slice(0, 1);
  const [a, b] = [points[i - 1], points[i]];
  return [...points.slice(0, i), [x, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))]];
}

/* 3. Three drawn days that share one opening. The scroll is the clock; the picked day is the one on the court */
const picks = $$('[data-pick]');
const days = $$('[data-day]').map((el) => {
  const get = (s) => $(s, el);
  const court = get('.court');
  const boxes = $$('[data-box]', el);
  return {
    el,
    court,
    boxes,
    svg: get('svg'),
    out: get('[data-out]'),
    key: el.dataset.day,
    side: el.dataset.side,
    fill: Number(el.dataset.fill ?? Infinity),
    exit: Number(el.dataset.exit ?? Infinity),
    price: get('[data-price]'),
    now: get('[data-now]'),
    trade: get('[data-trade]'),
    entry: get('[data-entry]'),
    edge: get('[data-edge]'),
    fillMark: get('[data-mark="fill"]'),
    exitMark: get('[data-mark="exit"]'),
    names: $$('[data-name]', el),
    say: get('[data-say]'),
    end: get('[data-say]').textContent,
    label: court.getAttribute('aria-label'),
    points: get('[data-price]').getAttribute('d').slice(1).split('L').map((p) => p.split(' ').map(Number)),
    range: Number(boxes[0].getAttribute('width')),
    finished: $$('svg *', el).map((n) => [n, [...n.attributes].map((a) => [a.name, a.value])]),
  };
});
let picked = 'up';
const pickedDay = () => days.find((d) => d.key === picked);

const LAST = days[0].points.at(-1)[0];
const [OPENING, WIDE, DONE] = [0.2, 0.31, 0.93];
const timeOf = (p, range) => (p < OPENING ? lerp(75, range, p / OPENING) : lerp(range, LAST, part(p, WIDE, DONE)));

/* The range is seen close up while it is built, then the view pulls out to the whole day */
const CLOSE = [-6, 368, 258, 264];
const WHOLE = [0, 0, 1000, 1000];
const viewAt = (p) => {
  const t = part(p, OPENING, WIDE);
  const eased = t * t * (3 - 2 * t);
  return CLOSE.map((v, i) => lerp(v, WHOLE[i], eased).toFixed(2)).join(' ');
};

/* What is true at one moment of the drawn day */
function sayOf(day, x) {
  if (x < day.range) return '30 minutes build the range';
  if (x < day.fill) return x >= LAST ? day.end : 'One trade per day at most';
  if (x < day.fill + 90) return day.side === 'buy' ? 'Price above range high: buy' : 'Price below range low: short';
  if (x < day.exit) return 'Stop at the other side of the range';
  return day.end;
}

function drawDay(day, p) {
  const x = timeOf(p, day.range);
  const past = upTo(day.points, x);
  const wide = p >= WIDE;
  day.svg.setAttribute('viewBox', viewAt(p));
  show(day.out, wide);
  const opening = past.filter(([px]) => px <= day.range).map(([, y]) => y);
  const [hi, lo] = [Math.min(...opening), Math.max(...opening)];
  for (const box of day.boxes) set(box, { y: hi, height: Math.max(lo - hi, 2), width: Math.min(x, day.range) });
  day.price.setAttribute('d', `M${past.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}`);
  day.now.setAttribute('d', `M${past.at(-1).map((v) => v.toFixed(1)).join(' ')}h.01`);
  show(day.edge, x >= day.range);
  const open = x >= day.fill;
  const width = Math.max(Math.min(x, day.exit) - day.fill, 0.1);
  if (day.trade) {
    day.trade.setAttribute('width', width.toFixed(1));
    day.entry.setAttribute('d', day.entry.getAttribute('d').replace(/H.*/, `H${(day.fill + width).toFixed(1)}`));
    for (const el of [day.trade, day.entry, day.fillMark]) show(el, open);
    show(day.exitMark, x >= day.exit);
  }
  const px = (width / 1000) * day.court.clientWidth;
  for (const el of day.names) {
    const kind = el.dataset.name;
    show(el, kind === 'range' ? wide : open && (kind === 'stop' || px >= el.offsetWidth + 12));
  }
  const words = sayOf(day, x);
  if (day.say.textContent === words) return;
  day.say.textContent = words;
  day.court.setAttribute('aria-label', `${day.label} Now: ${words}.`);
}

const place = () => days.forEach((d) => d.el.classList.toggle('is-off', d.key !== picked));

const court = {
  root: $('[data-hold="day"]'),
  views: 5,
  start() {
    $('.picks').hidden = false;
    place();
    /* Room for the longest words, so the court never moves */
    const { say } = pickedDay();
    const kept = say.textContent;
    const heights = days
      .flatMap((d) => [d.end, ...[0, d.range, d.fill, d.fill + 100].filter(Number.isFinite).map((x) => sayOf(d, x))])
      .map((words) => {
        say.textContent = words;
        return say.offsetHeight;
      });
    say.textContent = kept;
    for (const d of days) d.say.style.minHeight = `${Math.max(...heights)}px`;
  },
  draw(p) {
    drawDay(pickedDay(), p);
  },
  finish() {
    $('.picks').hidden = true;
    for (const d of days) {
      d.el.classList.remove('is-off');
      d.svg.setAttribute('viewBox', WHOLE.join(' '));
      d.out.style.removeProperty('visibility');
      for (const [n, attrs] of d.finished) {
        n.removeAttribute('style');
        for (const [k, v] of attrs) n.setAttribute(k, v);
      }
      for (const n of d.names) n.style.removeProperty('visibility');
      d.say.style.removeProperty('min-height');
      d.say.textContent = d.end;
      d.court.setAttribute('aria-label', d.label);
    }
  },
};

for (const btn of picks) {
  btn.addEventListener('click', () => {
    picked = btn.dataset.pick;
    for (const b of picks) b.setAttribute('aria-pressed', b === btn);
    place();
    court.draw(court.at ?? 0);
  });
  btn.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = picks[(picks.indexOf(btn) + step + picks.length) % picks.length];
    next.focus();
    next.click();
  });
}

/* 5. Both sides move at the same speed: the strategy stops first, up and down, and QQQ goes on */
const bars = $$('[data-col]').map((el) => ({ v: Number(el.dataset.col), mark: $('i', el), figure: $('b', el), half: el.closest('.half') }));
/* A figure waits for the longest bar of its half and direction, so the strategy's never shows without QQQ's beside it */
for (const b of bars) b.gate = Math.max(...bars.filter((o) => o.half === b.half && Math.sign(o.v) === Math.sign(b.v)).map((o) => Math.abs(o.v)));
const [most, least] = [Math.max(...bars.map((b) => b.v)), Math.min(...bars.map((b) => b.v))];
const [madeMore, fellLess] = $$('[data-verdict]');
const ask = $('.verdicts__ask');
const later = $('.half--test');
const split = {
  root: $('[data-hold="split"]'),
  views: 3.6,
  start() {},
  draw(p) {
    later.style.setProperty('--cut', part(p, 0, 0.14).toFixed(3));
    const up = part(p, 0.14, 0.47) * most;
    const down = part(p, 0.52, 0.8) * least;
    for (const { v, mark, figure, gate } of bars) {
      const reached = (v > 0 ? up : down) / v;
      mark.style.setProperty('transform', `scaleY(${clamp(reached).toFixed(4)})`);
      show(figure, Math.abs(v > 0 ? up : down) >= gate);
    }
    show(ask, up < most);
    show(madeMore, up >= most);
    show(fellLess, down <= least);
  },
  finish() {
    later.style.removeProperty('--cut');
    for (const { mark, figure } of bars) {
      mark.style.removeProperty('transform');
      figure.style.removeProperty('visibility');
    }
    for (const el of [madeMore, fellLess]) el.style.removeProperty('visibility');
  },
};

const holds = [court, split].map((h) => Object.assign(h, { stage: $('.stage', h.root), held: false, runPx: 1, at: null }));
let view = 0;

/* Held only if the stage, with its longest words, fits the screen; px lengths, so a height change moves nothing */
function engage(h) {
  h.root.classList.add('is-held');
  h.stage.style.height = 'auto';
  h.start();
  const need = Math.ceil(h.stage.getBoundingClientRect().height);
  h.stage.style.removeProperty('height');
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

function putBack(at) {
  if (!at) return;
  const { top, height } = at.section.getBoundingClientRect();
  scrollTo({ top: scrollY + top + at.at * height - innerHeight / 2, behavior: 'instant' });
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
  putBack(reader);
  ScrollTrigger.refresh();
  render();
}

/* 2. Bar by bar, a new high or low pushes the box out. Nothing pulls it back in */
function growRange() {
  const root = $('[data-range]');
  const env = $('[data-env]', root).dataset.env.split(',').map((e) => e.split(':').map(Number));
  const boxes = $$('[data-grow]', root);
  const drawn = $$('[data-bar]', root);
  const stairs = $$('[data-stair]', root);
  const names = $$('.rangefig__n', root);
  const paint = (progress) => {
    const at = clamp(progress) * (env.length - 1);
    const i = Math.floor(at);
    const next = env[Math.min(i + 1, env.length - 1)];
    const [hi, lo] = env[i].map((v, k) => lerp(v, next[k], at - i));
    const width = ((at + 1) / env.length) * 1000;
    for (const b of boxes) set(b, { y: hi.toFixed(1), height: (lo - hi).toFixed(1), width: width.toFixed(1) });
    drawn.forEach((b, k) => show(b, k <= at));
    for (const s of stairs) s.style.setProperty('clip-path', `inset(-5% ${(100 - width / 10).toFixed(2)}% -5% 0)`);
    for (const n of names) show(n, progress >= 1);
  };
  const follow = (st) => paint(st.progress);
  follow(ScrollTrigger.create({ trigger: $('.rangefig__plot', root), start: 'top 85%', end: 'center 60%', onUpdate: follow, onRefresh: follow }));
  return () => paint(1);
}

function landSteps() {
  const list = $('[data-day8]');
  scene(list, 'top 78%', (tl) =>
    tl.from(list.children, { opacity: 0, y: 28, duration: 0.5, ease: 'expo.out', stagger: 0.11, clearProps: 'opacity,transform' }),
  );
}

function growYears() {
  const root = $('[data-years]');
  scene(root, 'top 65%', (tl) =>
    tl.from($$('.years i', root), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.8, ease: 'expo.out', stagger: 0.07, clearProps: 'transform' }),
  );
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  arrange();
  calm.addEventListener('change', () => {
    arrange();
    const kept = reader;
    requestAnimationFrame(() => putBack(kept));
  });
  const watch = new ResizeObserver(() => layoutSize() !== size && arrange());
  watch.observe(sections[0]);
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
    landSteps();
    growYears();
    return growRange();
  });
  document.fonts.ready.then(arrange);
}
