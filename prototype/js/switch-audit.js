import { $, $$, calm, count, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';
import { draw, stepAt, tally } from './switch-audit-scan.js';

gsap.registerPlugin(ScrollTrigger);

/* 3. The scan: held while it runs, drawn from the scroll position alone */
const hold = $('[data-hold]');
const stage = $('[data-stage]');
const view = $('[data-view]');
const canvas = $('[data-canvas]');
const says = $$('[data-says] li');
const numbers = $$('[data-n]');
const finals = numbers.map((el) => el.textContent);
const sections = $$('main > section');
const VIEWS = 6;
/* Held, the captions and numbers move, so a screen reader gets the picture's label, which tells the end */
const moves = [$('[data-says]'), $('.tally')];
const run = { held: false, length: 1, at: null };
let size = '';
let reader = null;

function show(p) {
  draw(canvas, p);
  const found = tally(p);
  for (const el of numbers) el.textContent = found[el.dataset.n];
  const step = stepAt(p);
  says.forEach((li, i) => li.classList.toggle('is-on', i === step));
}

function render() {
  if (!run.held) return;
  const p = Math.min(1, Math.max(0, -hold.getBoundingClientRect().top / run.length));
  if (p !== run.at) show(p);
  run.at = p;
}

/* Without room for all of it, or without motion, the finished picture stays */
function disengage() {
  Object.assign(run, { held: false, at: null });
  hold.classList.remove('is-held');
  canvas.hidden = true;
  for (const v of ['--need', '--view', '--run']) hold.style.removeProperty(v);
  numbers.forEach((el, i) => (el.textContent = finals[i]));
  says.forEach((li) => li.classList.remove('is-on'));
  for (const el of moves) el.removeAttribute('aria-hidden');
}

function engage(tall) {
  hold.classList.add('is-held');
  canvas.hidden = false;
  hold.style.setProperty('--need', '0px');
  hold.style.setProperty('--view', '0px');
  const least = stage.offsetWidth > 760 ? 340 : 300;
  const need = Math.ceil(stage.scrollHeight - view.offsetHeight + least);
  if (need > tall) return disengage();
  hold.style.setProperty('--need', `${need}px`);
  hold.style.setProperty('--view', `${tall}px`);
  hold.style.setProperty('--run', `${tall * VIEWS}px`);
  for (const el of moves) el.setAttribute('aria-hidden', 'true');
  Object.assign(run, { held: true, length: tall * (VIEWS - 1), at: null });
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
  const tall = hold.offsetHeight;
  hold.style.removeProperty('height');
  if (!calm.matches) engage(tall);
  size = layoutSize();
  if (reader) {
    const { top, height } = reader.section.getBoundingClientRect();
    scrollTo({ top: scrollY + top + reader.at * height - innerHeight / 2, behavior: 'instant' });
  }
  ScrollTrigger.refresh();
  render();
}

/* 4. Each step opens only after the one before it */
const gate = $('[data-gate]');
const part = Object.fromEntries(['preview', 'confirm', 'result'].map((key) => [key, $(`[data-step="${key}"]`, gate)]));
const press = Object.fromEntries(['preview', 'cancel', 'apply', 'again'].map((key) => [key, $(`[data-${key}]`, gate)]));
const tell = (text) => ($('[data-gate-says]').textContent = text);
const open = (...keys) => Object.entries(part).forEach(([key, li]) => li.classList.toggle('is-shut', !keys.includes(key)));

gate.reset();
$('[data-ports]').disabled = false;
for (const button of Object.values(press)) button.hidden = false;
open();

gate.addEventListener('submit', (e) => e.preventDefault());
gate.addEventListener('change', () => {
  open();
  tell('');
});
press.preview.addEventListener('click', () => {
  const refused = gate.elements.port.value === 'uplink';
  $('[data-commands]').hidden = refused;
  $('[data-refused]').hidden = !refused;
  if (refused) {
    open('preview');
    return tell('Refused. Trunk ports cannot be used for quick actions. Nothing sent.');
  }
  open('preview', 'confirm');
  tell('Preview is open: five commands for Gi1/0/4. Nothing sent yet.');
  press.cancel.focus({ preventScroll: true });
});
press.cancel.addEventListener('click', () => {
  open();
  tell('Cancelled. Nothing sent.');
  press.preview.focus({ preventScroll: true });
});
press.apply.addEventListener('click', () => {
  open('preview', 'result');
  tell('Applied in this drawing. VLAN 110 before, VLAN 130 after.');
  press.again.focus({ preventScroll: true });
});
press.again.addEventListener('click', () => {
  open();
  tell('');
  press.preview.focus({ preventScroll: true });
});

/* Shared scenes, made from top to bottom so their positions refresh in order */
gsap.matchMedia().add(moving, () => {
  const chips = $$('[data-to]');
  const gap = (chip, axis) => {
    const from = $(`[data-from="${chip.dataset.to}"]`).getBoundingClientRect();
    const home = chip.parentElement.getBoundingClientRect();
    return from[axis] - home[axis];
  };
  gsap.from(chips, {
    x: (_, chip) => gap(chip, 'left'),
    y: (_, chip) => gap(chip, 'top'),
    ease: 'power1.inOut',
    stagger: 0.25,
    scrollTrigger: { trigger: '[data-slips]', start: 'clamp(top 62%)', endTrigger: '[data-sheet]', end: 'bottom 72%', scrub: true, invalidateOnRefresh: true },
  });
});
arrange();
gsap.matchMedia().add(moving, () => {
  for (const pair of $$('.pair')) {
    const by = { ease: 'none', scrollTrigger: { trigger: pair, start: 'clamp(top 98%)', end: 'top 62%', scrub: true } };
    gsap.from($('.pair__scan', pair), { xPercent: -45, ...by });
    gsap.from($('.pair__cmdb', pair), { xPercent: 90, ...by });
  }
  for (const el of $$('[data-count]')) {
    scene(el, 'top 85%', (tl) => tl.add(count(el, { from: 0, to: Number(el.textContent), duration: 1.1 })));
  }
  setBars();
  ledgers();
  exitPrompt();
});

addEventListener('scroll', () => (render(), noteReader()), { passive: true });
new ResizeObserver(() => layoutSize() !== size && arrange()).observe(sections[0]);
calm.addEventListener('change', arrange);
document.fonts.ready.then(arrange);
