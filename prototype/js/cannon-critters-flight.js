import { $, $$ } from './case-motion.js';

const VIEWS = 5;
/* Shares of the run: the ring settles, the shot, the landing, the pen */
const FIRE = 0.2;
const LAND = 0.62;
const KEEP = 0.84;
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => v * v * (3 - 2 * v);

export function mountFlight(hold, calm) {
  const stage = $('[data-stage]', hold);
  const sky = $('.sky', hold);
  const flyer = $('.flyer', sky);
  const ring = $('.ring', sky);
  const kept = $('.kept', sky);
  const card = $('.catch', sky);
  const puffs = $$('.puff', sky).map((el) => ({ el, at: Number(el.style.getPropertyValue('--at')) }));
  const moments = $$('.moments li', hold);
  const sections = $$('main > section');
  const run = { held: false, px: 1, need: 0 };
  const now = { p: 0 };
  let [size, seen, view, reader] = ['', 0, 0, null];

  function draw() {
    const { p } = now;
    const flown = clamp((p - FIRE) / (LAND - FIRE));
    ring.style.setProperty('--off', (1 - smooth(clamp(p / (FIRE * 0.75)))).toFixed(3));
    flyer.style.setProperty('--flown', flown.toFixed(4));
    flyer.style.setProperty('--grow', (0.25 + 0.75 * clamp(flown * 6)).toFixed(3));
    flyer.style.visibility = flown > 0 && p < KEEP ? '' : 'hidden';
    for (const { el, at } of puffs) el.classList.toggle('is-on', flown > at + 0.05);
    card.classList.toggle('is-on', flown === 1);
    kept.classList.toggle('is-on', p >= KEEP);
    const step = [FIRE, LAND, KEEP].filter((s) => p >= s).length;
    moments.forEach((li, i) => {
      li.classList.toggle('is-on', i <= step);
      li.classList.toggle('is-now', i === step);
    });
  }

  function release() {
    run.held = false;
    window.gsap?.killTweensOf(now);
    hold.classList.remove('is-held');
    hold.style.removeProperty('--run');
    flyer.removeAttribute('style');
    ring.removeAttribute('style');
  }

  /* Held only if the whole scene fits the screen; px lengths, so a height change moves nothing */
  function engage() {
    hold.classList.add('is-held');
    stage.style.height = 'auto';
    run.need = Math.ceil(stage.getBoundingClientRect().height);
    stage.style.removeProperty('height');
    if (run.need > view + 1) return release();
    hold.style.setProperty('--run', `${view * VIEWS}px`);
    Object.assign(run, { held: true, px: view * VIEWS });
  }

  /* The critter glides to where the scroll is; out of sight, or after a jump, or before GSAP arrives, it is simply there */
  function render(jump) {
    if (!run.held) return;
    const { top, bottom } = hold.getBoundingClientRect();
    const p = clamp(-top / run.px);
    if (jump === true || !window.gsap || top > innerHeight || bottom < 0) {
      window.gsap?.killTweensOf(now);
      now.p = p;
      draw();
    } else gsap.to(now, { p, duration: 0.45, ease: 'power2.out', overwrite: true, onUpdate: draw });
  }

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

  function arrange() {
    noteReader();
    release();
    hold.style.height = '100svh';
    view = hold.offsetHeight;
    hold.style.removeProperty('height');
    hold.style.setProperty('--view', `${view}px`);
    if (!calm.matches) engage();
    size = layoutSize();
    seen = innerHeight;
    window.ScrollTrigger?.refresh();
    const kept = reader;
    putBack(kept);
    render(true);
    requestAnimationFrame(() => putBack(kept));
  }

  /* A phone's address bar changes the height by less than 120px and must not rebuild the scene */
  function heightChanged() {
    if (calm.matches || layoutSize() !== size) return;
    const wrong = run.held !== run.need <= Math.min(view, innerHeight) + 1;
    if (wrong || Math.abs(innerHeight - seen) > 120) arrange();
  }

  /* A restored scroll position already counts the held height, so scroll anchoring must not add it again */
  const root = document.documentElement.style;
  if (performance.getEntriesByType('navigation')[0]?.type !== 'navigate') root.overflowAnchor = 'none';
  arrange();
  requestAnimationFrame(() => root.removeProperty('overflow-anchor'));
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
  document.fonts.ready.then(arrange);
}
