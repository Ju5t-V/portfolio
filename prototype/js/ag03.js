import { $, $$, calm, exitPrompt, setBars } from './case-motion.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const show = (el, on) => el.style.setProperty('visibility', on ? 'visible' : 'hidden');
const phone = matchMedia('(max-width: 760px)');

function put(bead, path, at) {
  const { x, y } = path.getPointAtLength(at);
  bead.setAttribute('cx', x);
  bead.setAttribute('cy', y);
}

/* Checkboxes take Space only; a real key takes Enter too */
for (const key of $$('.well__in')) {
  key.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) key.click();
  });
}

/* 1. Every press sends one signal down the cable and off the screen */
const cord = $('[data-cord]');
const heroBead = $('.press [data-bead]');
$('[data-hero]').addEventListener('change', () => {
  if (calm.matches) return;
  const end = Math.min(cord.getTotalLength(), 700 + innerWidth);
  show(heroBead, true);
  gsap.killTweensOf(heroBead);
  gsap.to(heroBead, {
    duration: 1.3,
    ease: 'power1.inOut',
    onUpdate() {
      put(heroBead, cord, this.ratio * end);
    },
    onComplete: () => show(heroBead, false),
  });
});

/* 2. Four sources, one line */
const join = $('[data-join]');
const dot = $('[data-dot]');
const wires = $$('.join__wires path', join);
const joinSays = $('[data-join-says]');
$$('.deck', join).forEach((deck, i) => {
  deck.disabled = false;
  const arrive = () => {
    show(dot, false);
    joinSays.textContent = `${$('.deck__name', deck).textContent} runs AG03Toggle.exe mute toggle`;
  };
  deck.addEventListener('click', () => {
    joinSays.textContent = '';
    gsap.killTweensOf(dot);
    if (calm.matches) return void requestAnimationFrame(arrive);
    const box = dot.parentElement;
    const length = wires[i].getTotalLength();
    show(dot, true);
    gsap.to(dot, {
      duration: 0.8,
      ease: 'power2.inOut',
      onUpdate() {
        const { x, y } = wires[i].getPointAtLength(this.ratio * length);
        dot.style.transform = `translate(${(x / 800) * box.offsetWidth}px, ${(y / 200) * box.offsetHeight}px)`;
      },
      onComplete: arrive,
    });
  });
});

/* 3. The trip. Each leg: from, to, wire, and the share of the wire it starts and ends at */
const maps = $$('[data-map]').map((svg) => {
  const [exeIn, exeOut, gate] = svg.dataset.stops.split(',').map(Number);
  const wire = (key) => {
    const el = $(`[data-wire="${key}"]`, svg);
    return { el, hot: $(`[data-hot="${key}"]`, svg), length: el.getTotalLength() };
  };
  return {
    svg,
    bounds: svg.dataset.bounds.split(',').map(Number),
    wires: { pc: wire('pc'), out: wire('out'), in: wire('in') },
    legs: [
      [0.06, 0.14, 'pc', 0, exeIn],
      [0.18, 0.25, 'pc', exeOut, gate],
      [0.32, 0.38, 'pc', gate, 1],
      [0.4, 0.48, 'out', 0, 1],
      [0.5, 0.59, 'in', 0, 1],
      [0.61, 0.65, 'pc', exeOut, 1],
      [0.65, 0.72, 'out', 0, 1],
      [0.77, 0.87, 'in', 0, 1],
    ],
  };
});
const STEP_AT = [0, 0.1, 0.18, 0.28, 0.4, 0.61, 0.73, 0.88];
const TAG_AT = [
  [0.4, 0.49],
  [0.5, 0.6],
  [0.65, 0.73],
  [0.77, 0.875],
];
const OUTPUT = [
  [0.88, 'CH1 Mute ON confirmed.'],
  [0, ''],
];
const steps = $$('[data-steps] li');
/* The step, then the drawing's words, set apart */
const said = (li) => {
  const extra = $('small', li);
  return extra ? `${li.textContent.replace(extra.textContent, '').trim()}: ${extra.textContent}` : li.textContent;
};
const now = $('[data-now]');
const nowText = now.textContent;

function drawMap({ svg, wires: lines, legs, bounds: [x0, x1, y0, y1] }, p) {
  const bead = $('[data-bead]', svg);
  const leg = p < 0.87 && legs.findLast(([from]) => p >= from);
  for (const { hot } of Object.values(lines)) show(hot, false);
  show(bead, Boolean(leg));
  if (leg) {
    const [from, to, key, a, b] = leg;
    const { el, hot, length } = lines[key];
    const at = lerp(a, b, clamp((p - from) / (to - from)));
    put(bead, el, at * length);
    show(hot, at > a);
    hot.setAttribute('stroke-dasharray', `0 ${(a * length).toFixed(1)} ${((at - a) * length).toFixed(1)} 9999`);
  }
  const [bx, by] = ['cx', 'cy'].map((k) => Number(bead.getAttribute(k)));
  $$('[data-tag]', svg).forEach((tag, i) => {
    const on = p >= TAG_AT[i][0] && p <= TAG_AT[i][1];
    show(tag, on);
    if (!on) return;
    const half = tag.firstElementChild.width.baseVal.value / 2;
    const [x, y] =
      svg.dataset.map === 'port'
        ? [Math.max(half + 6, bx - half - 20), clamp(by, y0, y1)]
        : [clamp(bx, x0 + half, x1 - half), by - 44];
    tag.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  });
  const key = $('[data-key]', svg);
  key.classList.toggle('is-dark', p < 0.88);
  key.classList.toggle('is-down', p >= 0.03);
  $('[data-lamp]', svg).classList.toggle('is-dark', p < 0.73);
  for (const plug of $$('[data-plug]', svg)) plug.classList.toggle('is-out', p < 0.3);
  show($('.v-bar', svg), p >= 0.26 && p < 0.92);
  $('[data-out]', svg).textContent = OUTPUT.find(([from]) => p >= from)[1];
}

function drawTrip(p) {
  for (const map of maps) drawMap(map, p);
  const at = STEP_AT.findLastIndex((from) => p >= from);
  steps.forEach((li, i) => {
    li.classList.toggle('is-done', i < at);
    li.classList.toggle('is-on', i === at);
  });
  if (now.textContent !== said(steps[at])) now.textContent = said(steps[at]);
}

function finishTrip() {
  for (const { svg } of maps) {
    for (const el of $$('[style]', svg)) el.removeAttribute('style');
    for (const el of $$('.is-dark, .is-down, .is-out', svg)) el.classList.remove('is-dark', 'is-down', 'is-out');
    $('[data-out]', svg).textContent = OUTPUT[0][1];
  }
  steps.forEach((li) => li.classList.remove('is-done', 'is-on'));
  now.textContent = nowText;
}

const hold = $('[data-hold]');
const stage = $('[data-stage]');
const sections = $$('main > section');
const VIEWS = 6;
const SMALLEST = 0.84;
const trip = { held: false, run: 1, at: null };
let view = 0;
let size = '';
let reader = null;

/* The least height the stage can take: the drawing no smaller than SMALLEST of its own size, so its labels stay readable */
function engage() {
  hold.classList.add('is-held');
  const drawing = $('.map', stage);
  const box = maps.map((m) => m.svg).find((el) => el.getClientRects().length).viewBox.baseVal;
  const words = steps.map((li) => {
    now.textContent = said(li);
    return now.offsetHeight;
  });
  now.style.minHeight = `${Math.max(...words)}px`;
  const rest = [...stage.children].reduce((sum, el) => {
    const s = getComputedStyle(el);
    return el === drawing ? sum : sum + el.offsetHeight + parseFloat(s.marginTop) + parseFloat(s.marginBottom);
  }, parseFloat(getComputedStyle(stage).paddingBottom));
  const need = Math.ceil(rest + box.height * Math.min(SMALLEST, stage.offsetWidth / box.width));
  if (need > view) return disengage();
  hold.style.setProperty('--need', `${need}px`);
  hold.style.setProperty('--view', `${view}px`);
  hold.style.setProperty('--run', `${view * VIEWS}px`);
  Object.assign(trip, { held: true, run: view * (VIEWS - 1), at: null });
}

function disengage() {
  Object.assign(trip, { held: false, at: null });
  hold.classList.remove('is-held');
  for (const v of ['--need', '--view', '--run']) hold.style.removeProperty(v);
  now.style.removeProperty('min-height');
  finishTrip();
}

function render() {
  if (!trip.held) return;
  const p = clamp(-hold.getBoundingClientRect().top / trip.run);
  if (p !== trip.at) drawTrip(p);
  trip.at = p;
}

const layoutSize = () => `${sections[0].offsetWidth}x${getComputedStyle(document.documentElement).fontSize}`;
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
  disengage();
  hold.style.height = '100svh';
  view = hold.offsetHeight;
  hold.style.removeProperty('height');
  if (!calm.matches) engage();
  size = layoutSize();
  if (reader) {
    const { top, height } = reader.section.getBoundingClientRect();
    scrollTo({ top: scrollY + top + reader.at * height - innerHeight / 2, behavior: 'instant' });
  }
  ScrollTrigger.refresh();
  render();
}

/* 4. The second press waits as long as the first takes, then reads its result */
const lanes = $$('[data-lane]').map((ol) => $$('li', ol));
const twiceSays = $('[data-twice-says]');
const waitFill = $('.wait i');
const waitSays = $('.wait span');
const BEAT = 0.75;
let queue = null;
let second = false;
let busy = false;

const appear = (li, at) => queue.call(() => li.classList.remove('is-todo'), null, at);
function pressAgain() {
  second = true;
  const [wait, ...rest] = lanes[1];
  const from = queue.time();
  const waited = { v: 0 };
  const fill = () => (waitFill.style.transform = phone.matches ? `scaleY(${waited.v})` : `scaleX(${waited.v})`);
  fill();
  waitSays.textContent = 'Waits its turn';
  wait.classList.remove('is-todo');
  queue.to(waited, { v: 1, duration: BEAT * 3 - from, ease: 'none', onUpdate: fill }, from);
  rest.forEach((li, i) => appear(li, BEAT * (3 + i)));
  queue.call(() => (twiceSays.textContent = 'The second press waited, then read on and sent off. Mute is off.'), null, BEAT * 5.3);
}
function press() {
  if (busy) return second ? undefined : pressAgain();
  queue?.kill();
  second = false;
  busy = true;
  twiceSays.textContent = '';
  lanes.flat().forEach((li) => li.classList.add('is-todo'));
  lanes[0][0].classList.remove('is-todo');
  /* One press leaves the second lane showing what it waits for */
  lanes[1][0].classList.remove('is-todo');
  waitFill.style.transform = phone.matches ? 'scaleY(0)' : 'scaleX(0)';
  waitSays.textContent = 'Waiting for a second press';
  queue = gsap.timeline({
    onComplete() {
      busy = false;
      if (!second) waitSays.textContent = 'No second press came';
    },
  });
  lanes[0].slice(1).forEach((li, i) => appear(li, BEAT * (i + 1)));
  queue.call(() => (twiceSays.textContent = 'The first press read off and sent on. Mute is on.'), null, BEAT * 2.3);
  queue.to({}, { duration: BEAT * 3 }, 0);
}
const twice = $('[data-twice]');
twice.disabled = false;
twice.addEventListener('click', () => {
  if (!calm.matches) return press();
  twiceSays.textContent = '';
  requestAnimationFrame(() => (twiceSays.textContent = 'A second press waits its turn, then reads on and sends off.'));
});

/* Under reduced motion the lanes are finished at once, never half run */
calm.addEventListener('change', () => {
  if (!calm.matches) return;
  queue?.kill();
  queue = null;
  busy = second = false;
  lanes.flat().forEach((li) => li.classList.remove('is-todo'));
  waitFill.style.removeProperty('transform');
  waitSays.textContent = 'Waits its turn';
});

/* 6. The command follows the keys */
const picks = $('[data-picks]');
picks.reset();
picks.hidden = false;
picks.addEventListener('change', () => {
  const { control, action } = picks.elements;
  $('[data-args]').textContent = `${control.value} ${action.value}`;
});
picks.addEventListener('submit', (e) => e.preventDefault());

/* 7. One switch, two modes: the line stops at the key, or goes round it */
const modeKey = $('[data-mode-key]');
function runModes() {
  if (calm.matches) return;
  const [mix, dry] = $$('[data-mode-bead]');
  const round = $('[data-way="dry"]');
  const length = round.getTotalLength();
  const stops = modeKey.checked;
  gsap.killTweensOf([mix, dry]);
  show(mix, true);
  show(dry, true);
  mix.setAttribute('cy', 110);
  gsap.fromTo(
    mix,
    { attr: { cx: -20 } },
    { attr: { cx: stops ? 196 : 640 }, duration: stops ? 0.7 : 1.7, ease: stops ? 'power2.out' : 'none', onComplete: () => show(mix, stops) },
  );
  gsap.to(dry, {
    duration: 1.9,
    ease: 'none',
    onUpdate() {
      put(dry, round, lerp(980, length - 960, this.ratio));
    },
    onComplete: () => show(dry, false),
  });
}
modeKey.addEventListener('change', runModes);

gsap.registerPlugin(ScrollTrigger);
arrange();
addEventListener(
  'scroll',
  () => {
    render();
    noteReader();
  },
  { passive: true },
);
new ResizeObserver(() => layoutSize() !== size && arrange()).observe(document.body);
calm.addEventListener('change', arrange);
document.fonts.ready.then(arrange);
setBars();

/* Plays once on arrival, and only if the reader has not seen it yet */
function onArrival(el, start, enter) {
  if (calm.matches || el.getBoundingClientRect().top < innerHeight) return;
  ScrollTrigger.create({ trigger: el, start: `clamp(${start})`, once: true, onEnter: () => calm.matches || enter() });
}
onArrival($('.lanes'), 'top 60%', () => {
  if (queue) return;
  press();
  queue.call(() => second || pressAgain(), null, 0.45);
});
onArrival($('[data-learned] .bytes'), 'top 85%', () => {
  gsap.fromTo(
    $$('[data-learned] .bytes li'),
    { opacity: 0, y: -14 },
    { opacity: 1, y: 0, duration: 0.25, stagger: 0.07, ease: 'power3.out', clearProps: 'opacity,transform' },
  );
});
onArrival($('.modes'), 'top 45%', runModes);
if (!calm.matches) exitPrompt();
