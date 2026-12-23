import { $, $$, calm, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';

const sections = $$('main > section');
const hold = $('[data-hold]');
const stage = $('[data-stage]', hold);
const early = $$('[data-early] .slab', hold);
const oldTags = $$('.state--first .lanes--old .tag', hold);
const newTags = $$('[data-early] .tag', hold);
const clamp = (v) => Math.min(1, Math.max(0, v));

/* The slide ends at DONE; only then is the corrected return shown, so the page has two states and nothing between */
const START = 0.28;
const DONE = 0.64;
const LAG = 0.45;
const VIEWS = 3.2;
const run = { held: false, px: 1, at: null, need: 0 };

const lane = (el) => +el.closest('.lane').style.getPropertyValue('--i');

/* A label shows whole or not at all: the new basket's while it is clear of the day's right edge, the old basket's once the white it sits on has come far enough out from under it */
function labels(shift) {
  const width = early[0].offsetWidth;
  for (const tag of newTags) tag.style.visibility = tag.offsetLeft + tag.offsetWidth + shift[lane(tag)] <= width ? '' : 'hidden';
  for (const tag of oldTags) tag.style.visibility = !tag.classList.contains('is-cut') && tag.offsetLeft + tag.offsetWidth <= shift[lane(tag)] ? 'visible' : 'hidden';
}

/* A label or figure that does not fit its plate at this width, height or text size is not shown, never shown cut; a wrong figure with no room for its word goes with it */
function fitTags() {
  const tags = $$('.stage .tag', hold);
  tags.forEach((tag) => tag.classList.toggle('is-cut', false));
  tags.forEach((tag) => {
    const tall = parseFloat(getComputedStyle(tag).fontSize) + 1;
    tag.classList.toggle('is-cut', tag.offsetLeft + tag.offsetWidth > tag.offsetParent.clientWidth + 0.5 || tag.offsetHeight < tall);
  });
  $$('.fig', hold).forEach((fig) => {
    fig.classList.toggle('is-off', false);
    const box = fig.getBoundingClientRect();
    const spill = [...fig.children].some((part) => {
      const r = part.getBoundingClientRect();
      return r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5;
    });
    fig.classList.toggle('is-off', spill);
  });
}

function draw(p) {
  const t = clamp((p - START) / (DONE - START)) * (1 + LAG);
  const shift = early.map((slab, i) => {
    const q = clamp(t - (i / (early.length - 1)) * LAG);
    const share = q * q * (3 - 2 * q) * 1.01;
    slab.style.transform = q ? `translateX(${(share * 100).toFixed(2)}%)` : '';
    return share * slab.offsetWidth;
  });
  labels(shift);
  hold.classList.toggle('is-away', p > START);
  hold.classList.toggle('is-corrected', p >= DONE);
}

function release() {
  run.held = false;
  run.at = null;
  ['is-held', 'is-away', 'is-corrected'].forEach((c) => hold.classList.toggle(c, false));
  for (const v of ['--need', '--run', '--foot']) hold.style.removeProperty(v);
  early.forEach((slab) => slab.removeAttribute('style'));
  for (const tag of [...oldTags, ...newTags]) tag.style.removeProperty('visibility');
}

/* Held only if the stage fits the screen; px lengths, so a height change moves nothing */
function engage(view) {
  hold.classList.add('is-held');
  const foot = $('.caveat').offsetHeight;
  const need = Math.ceil(stage.getBoundingClientRect().height) + foot;
  run.need = need;
  if (need > view + 1) return release();
  hold.style.setProperty('--need', `${need}px`);
  hold.style.setProperty('--foot', `${foot}px`);
  hold.style.setProperty('--run', `${view * VIEWS}px`);
  Object.assign(run, { held: true, px: view * VIEWS - Math.max(need, view) + foot });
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
  document.body.style.setProperty('--view', `${view}px`);
  if (!calm.matches) engage(view);
  size = layoutSize();
  seen = innerHeight;
  fitTags();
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

/* A height change alone keeps the layout unless the scene no longer fits (or now fits), or the screen is far from the one measured; a phone's address bar moves it by less */
function heightChanged() {
  if (calm.matches || layoutSize() !== size) return;
  const wrong = run.held !== run.need <= Math.min(view, innerHeight) + 1;
  if (wrong || Math.abs(innerHeight - seen) > 120) arrange();
}

/* 2. The held rows leave the middle: the top quarter to the left, the bottom quarter to the right */
function split() {
  const root = $('[data-split]');
  const side = (name) => $$(`[data-basket="${name}"] [data-plate]`, root);
  const middle = $('[data-basket="none"]', root);
  const reach = (el) => middle.getBoundingClientRect().left - el.getBoundingClientRect().left;
  const slide = { duration: 0.7, ease: 'expo.out', stagger: 0.05, clearProps: 'transform' };
  scene(root, 'top 55%', (tl) => {
    tl.from(side('long'), { x: (_, el) => reach(el), ...slide })
      .from(side('short').reverse(), { x: (_, el) => reach(el), ...slide }, 0)
      .from($('ol', middle), { opacity: 0, duration: 0.5, clearProps: 'opacity' }, 0.45);
  });
}

/* 3. The wrong figures land beside the board, each with its flag already on it */
function wrongs() {
  const root = $('[data-wrongs]');
  scene(root, 'top 70%', (tl) => {
    tl.from(root.children, { x: 80, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.08, clearProps: 'transform,opacity' });
  });
}

/* 5. The five start days are one choice: touch, mouse or arrow keys; the day first published starts picked */
function starts() {
  const list = $('[data-starts]');
  const lanes = $$('[data-start]', list);
  const pick = (lane, focus) => {
    lanes.forEach((l) => {
      l.setAttribute('aria-checked', String(l === lane));
      l.tabIndex = l === lane ? 0 : -1;
    });
    if (focus) lane.focus();
  };
  list.setAttribute('role', 'radiogroup');
  $('.start--sum', list).setAttribute('role', 'none');
  lanes.forEach((l) => l.setAttribute('role', 'radio'));
  pick($('.start--first', list) ?? lanes[0]);
  list.addEventListener('click', (e) => {
    const lane = e.target.closest('[data-start]');
    if (lane) pick(lane);
  });
  list.addEventListener('keydown', (e) => {
    const now = lanes.findIndex((l) => l.getAttribute('aria-checked') === 'true');
    const to = { ArrowDown: now + 1, ArrowRight: now + 1, ArrowUp: now - 1, ArrowLeft: now - 1, Home: 0, End: lanes.length - 1 }[e.key];
    if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    pick(lanes[Math.min(lanes.length - 1, Math.max(0, to))], true);
  });
}

/* 5 to 7. Each arrives once: the lanes grow out of zero, the range bar out of zero, the new line is typed under the struck one */
function arrivals() {
  const list = $('[data-starts]');
  scene(list, 'top 75%', (tl) => {
    tl.from($$('.start__b i', list), { scaleX: 0, duration: 0.7, ease: 'expo.out', stagger: 0.08, clearProps: 'transform' });
  });
  const axis = $('.range__axis');
  const bar = $('.range__bar', axis);
  scene(axis, 'top 80%', (tl) => {
    const from = $('.range__zero', axis).getBoundingClientRect().left + 3 - bar.getBoundingClientRect().left;
    tl.from(bar, { scaleX: 0, transformOrigin: `${from}px 50%`, duration: 0.9, ease: 'expo.out', clearProps: 'transform' });
  });
  const diff = $('.diff');
  scene(diff, 'top 80%', (tl) => {
    tl.fromTo($('del', diff), { '--s': 0 }, { '--s': 1, duration: 0.5, ease: 'power2.out', clearProps: '--s' }, 0.2).from($('ins', diff), { clipPath: 'inset(0 100% 0 0)', duration: 0.6, ease: 'steps(9)', clearProps: 'clipPath' }, 0.8);
  });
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
  gsap.matchMedia().add(moving, () => {
    setBars();
    ledgers();
    exitPrompt();
    split();
    wrongs();
    arrivals();
  });
  starts();
  document.fonts.ready.then(arrange);
}
