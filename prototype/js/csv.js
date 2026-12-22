import { $, $$, calm, count, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';

const strip = $('[data-strip]');
const stripPos = $('[data-strip-pos]');
const sections = $$('main > section');
const holds = { stream: $('[data-hold="stream"]'), crash: $('[data-hold="crash"]') };
const fmt = (n) => n.toLocaleString('en-US');
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/* What each held scene wants on the strip at its current progress; a scene that isn't held has no entry */
const said = {};
let refilling = false;

function stillSays(name) {
  const { top, bottom } = holds[name].getBoundingClientRect();
  const mid = innerHeight / 2;
  if (name === 'stream') return top < mid ? ['completed'] : ['pending'];
  return top < mid && bottom > mid ? ['stalled', 'worker stopped'] : null;
}

function againSays() {
  const { top, bottom } = $('[data-grid="again"]').getBoundingClientRect();
  return refilling && top < innerHeight && bottom > 0 ? ['processing'] : null;
}

/* The strip's only writer, always from where the reader is; 'stalled' is Processing with the worker gone */
function tellStrip() {
  const says = (name) => (name in said ? said[name] : stillSays(name));
  const [state, pos = ''] = says('crash') ?? againSays() ?? says('stream');
  if (strip.dataset.state === state && stripPos.textContent === pos) return;
  strip.dataset.state = state;
  const now = state === 'stalled' ? 'processing' : state;
  for (const li of $$('li', strip)) {
    if (li.dataset.s === now) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  }
  stripPos.textContent = pos;
}

let view = 0;

/* Held only if the stage, measured in every state, fits under the strip; px lengths, so a height change moves nothing */
function held(name, { screens, states, draw, reset }) {
  const hold = holds[name];
  const stage = $('.stage', hold);
  const room = view - strip.offsetHeight;
  const tallest = () => Math.max(...states.map((p) => (draw(p), Math.ceil(stage.getBoundingClientRect().height))));
  let trigger;
  const release = () => {
    trigger?.kill();
    delete said[name];
    hold.classList.remove('is-held');
    for (const v of ['--grid', '--need', '--run']) hold.style.removeProperty(v);
    reset();
  };

  hold.classList.add('is-held');
  const over = tallest() - room;
  if (over > 0) hold.style.setProperty('--grid', `${$('.grid', hold).offsetWidth - over}px`);
  const need = tallest();
  if (need > room) {
    release();
    return () => {};
  }
  hold.style.setProperty('--need', `${need}px`);
  hold.style.setProperty('--run', `${view * screens}px`);
  const follow = ({ progress }) => {
    said[name] = draw(progress);
    tellStrip();
  };
  trigger = ScrollTrigger.create({
    trigger: hold,
    start: () => `top ${strip.offsetHeight}px`,
    end: `+=${view * screens - room}`,
    onUpdate: follow,
    onRefresh: follow,
  });
  return release;
}

function stream() {
  const grid = $('[data-grid="stream"]');
  const cells = [...grid.children];
  const steps = $$('[data-steps] li');
  const readout = $('[data-readout]');
  const totals = $('[data-totals]');
  const initial = readout.textContent;
  const label = grid.getAttribute('aria-label');
  let shown = 0;

  const draw = (p) => {
    const n = Math.round(clamp((p - 0.03) / 0.88) * 100);
    for (let i = Math.min(n, shown); i < Math.max(n, shown); i++) cells[i].classList.toggle('is-done', i < n);
    shown = n;
    const done = n === 100;
    grid.setAttribute('aria-label', `A grid of 100 chunks, one per 1000 rows. ${n} are written.`);
    readout.textContent = n === 0 ? 'Waiting · chunk 0 of 100' : `Chunk ${n} of 100 · ${fmt(n * 1000)} rows read`;
    totals.classList.toggle('is-in', done);
    steps.forEach((li, i) => {
      li.classList.toggle('is-done', done || (i < 3 && p > [0.004, 0.012, 0.02][i]));
      li.classList.toggle('is-on', !done && n > 0 && (i === 3 || (i === 4 && n % 2 === 1) || (i === 5 && n % 2 === 0)));
      li.classList.toggle('is-live', i > 5 && n > 0);
    });
    return done ? ['completed'] : p > 0 ? ['processing', n > 0 ? `chunk ${n} / 100` : ''] : ['pending'];
  };

  const reset = () => {
    grid.setAttribute('aria-label', label);
    grid.classList.add('grid--done');
    for (const c of cells) c.classList.remove('is-done');
    for (const li of steps) li.classList.remove('is-done', 'is-on', 'is-live');
    readout.textContent = initial;
    totals.classList.remove('is-in');
  };

  grid.classList.remove('grid--done');
  return held('stream', { screens: 4, states: [0, 0.5, 1], draw, reset });
}

function crash() {
  const grid = $('[data-grid="crash"]');
  const cells = [...grid.children];
  const beats = $$('[data-beats] li');
  const now = $('[data-beat-now]');
  const captions = ['Writing chunk 41', 'Worker died mid-write', 'Checkpoint: 40 chunks committed', 'Redelivered: skips chunks 1 to 40', 'Resumes at chunk 41'];
  const broken = cells[40];
  const staticCaption = now.textContent;
  const label = grid.getAttribute('aria-label');

  const draw = (p) => {
    const beat = p < 0.3 ? -1 : p < 0.45 ? 0 : p < 0.6 ? 1 : p < 0.72 ? 2 : p < 0.82 ? 3 : 4;
    const filled = Math.round(clamp(p / 0.28) * 40);
    const resumed = Math.round(clamp((p - 0.82) / 0.16) * 12);
    cells.forEach((c, i) => {
      c.classList.toggle('is-done', i < filled);
      c.classList.toggle('is-check', i === 39 && beat >= 2 && beat < 4);
      c.classList.toggle('is-resumed', i >= 40 && i < 40 + resumed);
    });
    broken.classList.toggle('is-writing', beat === 0);
    broken.classList.toggle('is-broke', beat >= 1 && resumed === 0);
    broken.style.setProperty('--drop', clamp((p - 0.45) / 0.14));
    beats.forEach((li, i) => li.classList.toggle('is-on', i === beat));
    const caption = beat < 0 ? `${filled} of 100 chunks committed` : captions[beat];
    now.textContent = caption;
    grid.setAttribute('aria-label', `Illustration: a grid of 100 chunks. ${Math.max(filled, 0)} written. ${caption}.`);
    if (p <= 0 || p >= 1) return null;
    if (beat < 0) return ['processing', `chunk ${filled} / 100`];
    if (beat === 0) return ['processing', 'chunk 41 / 100'];
    if (beat <= 2) return ['stalled', 'worker stopped'];
    return ['processing', beat === 3 ? 'redelivered' : 'resumed at chunk 41'];
  };

  const reset = () => {
    grid.setAttribute('aria-label', label);
    cells.forEach((c, i) => {
      c.className = i < 40 ? 'is-done' : i === 40 ? 'is-broke' : '';
    });
    broken.style.removeProperty('--drop');
    beats.forEach((li) => li.classList.remove('is-on'));
    now.textContent = staticCaption;
  };

  return held('crash', { screens: 3.8, states: [0, 0.2, 0.4, 0.5, 0.65, 0.77, 1], draw, reset });
}

function rules() {
  scene($('.rules'), 'top 78%', (tl) =>
    tl.from($$('.rule'), { y: -70, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.55, clearProps: 'transform,opacity' }),
  );
}

function bytes() {
  const row = $('[data-bytes]');
  scene(row, 'top 80%', (tl) => {
    const tiles = $$('.byte', row);
    tiles.forEach((tile, i) => {
      const ch = $('i', tile);
      const last = i === tiles.length - 1;
      gsap.set(ch, { opacity: 0, rotationX: -90, transformPerspective: 500, transformOrigin: '50% 0%' });
      tl.to(ch, { opacity: 1, rotationX: 0, duration: last ? 0.7 : 0.45, ease: last ? 'back.out(2)' : 'expo.out', clearProps: 'transform,opacity' }, i * 0.35 + 0.2);
    });
  });
}

function numbers() {
  for (const group of $$('.big, .trio')) {
    scene(group, 'top 82%', (tl) => {
      for (const el of $$('[data-to]', group)) {
        tl.add(count(el, { from: 0, to: Number(el.dataset.to), duration: 1.4, dp: Number(el.dataset.dp ?? 0), group: true }), 0);
      }
    });
  }
}

/* Where the scene is already behind or in view the finished frame stays, as `scene()` leaves it */
function again() {
  const grid = $('[data-grid="again"]');
  if (grid.getBoundingClientRect().top < innerHeight) return () => {};
  const cells = [...grid.children];
  const readout = $('[data-again-readout]');
  const initial = readout.textContent;
  grid.classList.remove('grid--updated');
  scene(grid, 'top 70%', (tl) => {
    const s = { n: 0 };
    tl.to(s, {
      n: 100,
      duration: 2.2,
      ease: 'none',
      onUpdate() {
        const n = Math.round(s.n);
        refilling = n < 100;
        tellStrip();
        cells.forEach((c, i) => c.classList.toggle('is-upd', i < n));
        readout.textContent = `Chunk ${n} of 100 · nothing added`;
      },
    });
  });
  return () => {
    refilling = false;
    grid.classList.add('grid--updated');
    for (const c of cells) c.classList.remove('is-upd');
    readout.textContent = initial;
  };
}

function rows() {
  for (const row of $$('.row')) {
    scene(row, 'top 85%', (tl) =>
      tl
        .fromTo(row, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'expo.out', clearProps: 'clipPath' })
        .from($$('h3, p', row), { y: 14, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.1, clearProps: 'transform,opacity' }, 0.1),
    );
  }
}

let size = '';
let release = () => {};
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

/* Decides which scenes are held. Runs on a new width, text size or motion preference, never on height alone */
function arrange() {
  noteReader();
  release();
  size = stripSize();
  document.body.style.setProperty('--strip-h', `${strip.offsetHeight}px`);
  holds.stream.style.height = '100svh';
  view = holds.stream.offsetHeight;
  holds.stream.style.removeProperty('height');
  document.body.style.setProperty('--view', `${view}px`);
  const undo = calm.matches ? [] : [stream(), crash()];
  release = () => undo.forEach((f) => f());
  if (reader) {
    const { top, height } = reader.section.getBoundingClientRect();
    scrollTo({ top: scrollY + top + reader.at * height - innerHeight / 2, behavior: 'instant' });
  }
  ScrollTrigger.refresh();
  tellStrip();
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  arrange();
  calm.addEventListener('change', arrange);
  new ResizeObserver(() => stripSize() !== size && arrange()).observe(strip);
  addEventListener(
    'scroll',
    () => {
      noteReader();
      tellStrip();
    },
    { passive: true },
  );
  gsap.matchMedia().add(moving, () => {
    setBars();
    rules();
    bytes();
    numbers();
    rows();
    ledgers();
    exitPrompt();
    return again();
  });
  document.fonts.ready.then(arrange);
}
