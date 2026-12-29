import { $, $$ } from './case-motion.js';

const sections = $$('main > section');
const hold = $('[data-hold]');
const stage = $('[data-stage]', hold);
const board = $('.board', hold);
const mover = $('[data-mover]', hold);
const tabs = $$('i', mover);
const rounds = $$('[data-round]', hold);
const whys = $$('[data-why]', hold);
const phone = matchMedia('(max-width: 1000px)');
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => v * v * (3 - 2 * v);

const VIEWS = 6.5;
/* How long the last card takes to fill with ink; a big white plate turning black at once would flash */
const INK = 1.3;
/* The way back is long, so the white card never flashes across the board */
const BACK = 4;
const run = { held: false, px: 1, need: 0 };
const now = { p: 0 };

/* One stop per gate reached. The ticket lands at `land`, is marked at `at` and sets off again at `go`, each a share of the run */
const stops = rounds.flatMap((round, r) =>
  $$('[data-cell]', round).map((cell, c, row) => ({ cell, r, first: c === 0, back: cell.classList.contains('cell--back'), last: r === rounds.length - 1 && c === row.length - 1 })),
);
let clock = 0;
for (const stop of stops) {
  stop.land = clock += stop === stops[0] ? 0.25 : stop.first ? BACK : 1.1;
  stop.at = clock += stop.last ? INK : 0;
  stop.go = clock += stop.back ? 1.6 : stop.last ? 1.6 : 0.55;
}
for (const stop of stops) Object.assign(stop, { land: stop.land / clock, at: stop.at / clock, go: stop.go / clock });

function measure() {
  const base = board.getBoundingClientRect();
  for (const stop of stops) {
    const { left, top, width, height } = stop.cell.getBoundingClientRect();
    stop.box = { x: left - base.left, y: top - base.top, w: width, h: height };
  }
}

function place(p) {
  const i = Math.max(0, stops.findLastIndex((s) => s.go <= p || s.at <= p));
  const from = stops[i];
  const to = stops[Math.min(i + 1, stops.length - 1)];
  const t = to === from || p < from.go ? 0 : clamp((p - from.go) / (to.land - from.go));
  const e = smooth(t);
  const mix = (k) => from.box[k] + (to.box[k] - from.box[k]) * e;
  const lift = from.back ? Math.sin(Math.PI * t) : 0;
  mover.style.width = `${mix('w')}px`;
  mover.style.height = `${mix('h')}px`;
  mover.style.transform = `translate(${mix('x').toFixed(1)}px, ${mix('y').toFixed(1)}px) rotate(${(-6 * lift).toFixed(2)}deg) scale(${(1 + 0.06 * lift).toFixed(3)})`;
  mover.classList.toggle('is-lifted', lift > 0);
  return { i, e };
}

function draw() {
  const { p } = now;
  const { i, e } = place(p);
  const failed = stops.filter((s) => s.back && s.at <= p).length;
  const done = stops.at(-1).at <= p;
  stops.forEach((s) => s.cell.classList.toggle('is-on', s.at <= p));
  tabs.forEach((tab, k) => tab.classList.toggle('is-on', k < failed));
  const { land, at } = stops.at(-1);
  mover.style.setProperty('--filled', clamp((p - land) / (at - land)).toFixed(3));
  const latest = done ? rounds.length : failed;
  whys.forEach((why, k) => why.classList.toggle('is-on', phone.matches ? k === latest - 1 : k < latest));
  rounds.slice(0, -1).forEach((round, r) => {
    const gone = r < stops[i].r ? 1 : r === stops[i].r && stops[i].back ? e : 0;
    round.style.setProperty('--back', gone.toFixed(3));
  });
}

function release() {
  run.held = false;
  gsap.killTweensOf(now);
  hold.classList.remove('is-held');
  hold.style.removeProperty('--run');
  mover.removeAttribute('style');
  rounds.forEach((round) => round.style.removeProperty('--back'));
}

/* Held only if the whole board fits the screen; px lengths, so a height change moves nothing */
function engage(view) {
  hold.classList.add('is-held');
  stage.style.height = 'auto';
  run.need = Math.ceil(stage.getBoundingClientRect().height);
  stage.style.removeProperty('height');
  if (run.need > view + 1) return release();
  hold.style.setProperty('--run', `${view * VIEWS}px`);
  Object.assign(run, { held: true, px: view * VIEWS });
  measure();
}

/* The ticket glides to where the scroll is; out of sight, or after a jump, it is simply there */
function render(jump) {
  if (!run.held) return;
  const { top, bottom } = hold.getBoundingClientRect();
  const p = clamp(-top / run.px);
  if (jump === true || top > innerHeight || bottom < 0) {
    gsap.killTweensOf(now);
    now.p = p;
    draw();
  } else gsap.to(now, { p, duration: 0.45, ease: 'power2.out', overwrite: true, onUpdate: draw });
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

function putBack(at) {
  if (!at) return;
  const { top, height } = at.section.getBoundingClientRect();
  scrollTo({ top: scrollY + top + at.at * height - innerHeight / 2, behavior: 'instant' });
}

export function mountTicket(calm) {
  const arrange = () => {
    noteReader();
    release();
    hold.style.height = '100svh';
    view = hold.offsetHeight;
    hold.style.removeProperty('height');
    hold.style.setProperty('--view', `${view}px`);
    if (!calm.matches) engage(view);
    size = layoutSize();
    seen = innerHeight;
    ScrollTrigger.refresh();
    const kept = reader;
    putBack(kept);
    render(true);
    requestAnimationFrame(() => putBack(kept));
  };
  /* A phone's address bar changes the height by less than 120px and must not rebuild the scene */
  const heightChanged = () => {
    if (calm.matches || layoutSize() !== size) return;
    const wrong = run.held !== run.need <= Math.min(view, innerHeight) + 1;
    if (wrong || Math.abs(innerHeight - seen) > 120) arrange();
  };
  const scrolled = () => {
    noteReader();
    render();
  };
  arrange();
  calm.addEventListener('change', arrange);
  addEventListener('resize', heightChanged);
  new ResizeObserver(() => layoutSize() !== size && arrange()).observe(sections[0]);
  addEventListener('scroll', scrolled, { passive: true });
  document.fonts.ready.then(arrange);
}
