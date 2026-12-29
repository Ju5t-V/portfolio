import { $, $$, calm, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';

const sections = $$('main > section');
const hold = $('[data-hold]');
const stage = $('[data-stage]', hold);
const floor = $('[data-floor]', hold);
const ground = $('[data-ground]', hold);
const rooms = $$('[data-room]', ground);
const bars = $$('[data-bar]', ground);
const doors = $$('[data-door]', ground);
const steps = $$('[data-step]', hold);
const pegs = $$('.peg', ground).map((el) => ({
  el,
  home: rooms.indexOf(el.closest('[data-room]')),
  path: el.dataset.path.split(' ').map(Number),
}));
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (q) => q * q * (3 - 2 * q);

/* One act per bar: the stopped lie down at FALL, the rest walk through from WALK on. LEAD and TAIL are still time at each end */
const LEAD = 0.35;
const TAIL = 0.3;
const FALL = 0.06;
const WALK = 0.2;
const SPREAD = 0.65;
const VIEWS = 6.5;
const run = { held: false, px: 1, at: null, need: 0 };

function release() {
  run.held = false;
  run.at = null;
  hold.classList.remove('is-held');
  for (const v of ['--need', '--run', '--foot']) hold.style.removeProperty(v);
  for (const { el } of pegs) {
    el.classList.remove('is-up');
    el.style.removeProperty('transform');
  }
}

/* Every spot a mark stands on, and the points it walks through, measured from its own final place */
function measure() {
  const base = ground.getBoundingClientRect();
  const spot = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2, h: r.height };
  };
  const cells = rooms.map((room) => [...room.children].map(spot));
  const gaps = doors.map(spot);
  const u = cells[0][0].h;
  for (const peg of pegs) {
    const end = spot(peg.el);
    const from = ({ x, y }) => [x - end.x, y - end.y];
    peg.legs = peg.path.map((cell, k) => {
      const door = gaps[k];
      const x = door.x + ((cell % 3) - 1) * u * 0.62;
      const points = [cells[k][cell], { x, y: door.y - door.h / 2 - u * 0.4 }, { x, y: door.y + door.h / 2 + u * 0.4 }];
      return [...points.map(from), k + 1 < peg.path.length ? from(cells[k + 1][peg.path[k + 1]]) : [0, 0]];
    });
    peg.knock = rooms.length - 1 === peg.home ? from({ x: gaps.at(-1).x + (peg.path[0] % 2 ? u : -u) * 0.6, y: gaps.at(-1).y - gaps.at(-1).h / 2 - u * 0.5 }) : null;
  }
  /* The nearest to the door leave first */
  doors.slice(0, -1).forEach((_, k) => {
    const walkers = pegs.filter((p) => p.home > k).sort((a, b) => Math.hypot(a.legs[k][1][0] - a.legs[k][0][0], a.legs[k][1][1] - a.legs[k][0][1]) - Math.hypot(b.legs[k][1][0] - b.legs[k][0][0], b.legs[k][1][1] - b.legs[k][0][1]));
    walkers.forEach((p, i) => ((p.turn ??= [])[k] = walkers.length > 1 ? i / (walkers.length - 1) : 0));
  });
}

function along(points, q) {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let left = q * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
      return points[i].map((v, axis) => v + (points[i + 1][axis] - v) * t);
    }
    left -= lengths[i];
  }
}

function draw(p) {
  const t = p * (LEAD + bars.length + TAIL) - LEAD;
  const act = clamp(Math.floor(t), 0, bars.length - 1);
  const q = clamp(t - act);
  const judged = q >= FALL ? act + 1 : act;
  steps.forEach((li, i) => li.classList.toggle('is-on', i === judged));
  bars.forEach((bar, i) => bar.classList.toggle('is-done', i < judged));
  const go = clamp((q - WALK) / (1 - WALK));
  for (const peg of pegs) {
    peg.el.classList.toggle('is-up', peg.home >= judged);
    let at = [0, 0];
    if (peg.home > act) at = along(peg.legs[act], smooth(clamp((go - peg.turn[act] * SPREAD) / (1 - SPREAD))));
    else if (peg.knock && act === bars.length - 1) at = peg.knock.map((v) => v * Math.sin(Math.PI * smooth(go)));
    peg.el.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
  }
}

/* Held only if the whole hall fits under or beside the words; px lengths, so a height change moves nothing */
function engage(view) {
  hold.classList.add('is-held');
  const foot = $('.caveat').offsetHeight;
  hold.style.setProperty('--foot', `${foot}px`);
  const words = $('.steps', hold);
  const stacked = floor.offsetTop > words.offsetTop + 1;
  const tallest = Math.max(...steps.map((li) => li.scrollHeight));
  run.need = Math.ceil(foot + (stacked ? words.offsetHeight + ground.offsetHeight : Math.max(tallest, ground.offsetHeight)));
  if (run.need > view + 1) return release();
  hold.style.setProperty('--run', `${view * VIEWS}px`);
  Object.assign(run, { held: true, px: view * (VIEWS - 1) + foot });
  measure();
}

function render() {
  if (!run.held) return;
  const p = clamp(-hold.getBoundingClientRect().top / run.px);
  if (p !== run.at) draw(p);
  run.at = p;
}

let size = '';
let seen = 0;
let reader = null;
let view = 0;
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

function arrange() {
  noteReader();
  release();
  hold.style.height = '100svh';
  view = hold.offsetHeight;
  hold.style.removeProperty('height');
  hold.style.setProperty('--view', `${view}px`);
  if (!calm.matches) engage(view);
  size = layoutSize();
  seen = innerHeight;
  if (ScrollTrigger.getAll().length) ScrollTrigger.refresh();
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

/* A height change alone keeps the layout unless the scene no longer fits (or now fits), or the screen is far from the one measured; a phone's address bar moves it by less */
function heightChanged() {
  if (calm.matches || layoutSize() !== size) return;
  const wrong = run.held !== run.need <= Math.min(view, innerHeight) + 1;
  if (wrong || Math.abs(innerHeight - seen) > 120) arrange();
}

/* 3, 5, 6 and 7. Each arrives once */
function arrivals() {
  const ease = 'expo.out';
  scene($('.way'), 'top 75%', (tl) => {
    tl.from('.way li', { clipPath: 'inset(0 100% 0 0)', duration: 0.6, ease, stagger: 0.18, clearProps: 'clipPath' });
  });
  for (const glyph of $$('.earns svg')) {
    scene(glyph, 'top 85%', (tl) => tl.from(glyph.querySelectorAll('.g-o'), { y: -26, opacity: 0, duration: 0.5, ease, clearProps: 'transform,opacity' }, 0.15));
  }
  scene($('.split'), 'top 75%', (tl) => {
    tl.from('.split i', { scaleX: 0, transformOrigin: '0 50%', duration: 0.8, ease, stagger: 0.25, clearProps: 'transform' });
  });
  for (const slots of $$('.slots')) {
    scene(slots, 'top 85%', (tl) => tl.from(slots.children, { opacity: 0, duration: 0.2, stagger: 0.02, clearProps: 'opacity' }));
  }
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  arrange();
  calm.addEventListener('change', arrange);
  addEventListener('resize', heightChanged);
  new ResizeObserver(() => layoutSize() !== size && arrange()).observe(sections[0]);
  addEventListener(
    'scroll',
    () => {
      noteReader();
      render();
    },
    { passive: true },
  );
  /* In its own task, so a slow phone can answer a tap between the two */
  setTimeout(() =>
    gsap.matchMedia().add(moving, () => {
      setBars();
      ledgers();
      exitPrompt();
      arrivals();
    }),
  );
  document.fonts.ready.then(arrange);
}
