import { $, $$, calm, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';
import { mountFlight } from './cannon-critters-flight.js';

const clear = { clearProps: 'transform,opacity' };

/* 3. They land on their shelf, one after the other */
function collection() {
  for (const crew of $$('.crew')) {
    scene(crew, 'top 85%', (tl) =>
      tl.from($$('img', crew), { y: -70, opacity: 0, duration: 0.6, ease: 'bounce.out', stagger: 0.09, ...clear }),
    );
  }
}

/* 4. The answer comes down like a stamp */
function votes() {
  for (const vote of $$('.vote')) {
    scene(vote, 'top 85%', (tl) => tl.from(vote, { scale: 1.8, opacity: 0, duration: 0.3, ease: 'power3.in', ...clear }, 0.15));
  }
}

function tally() {
  for (const squares of $$('.tally__sq')) {
    scene(squares, 'top 85%', (tl) => tl.from(squares.children, { scale: 0, duration: 0.2, stagger: 0.04, ...clear }));
  }
}

/* GSAP only runs as a classic script, not as a module */
const load = (file) =>
  new Promise((done, failed) => {
    const src = new URL(`../vendor/gsap@3.13.0/${file}`, import.meta.url).href;
    document.head.append(Object.assign(document.createElement('script'), { src, onload: done, onerror: failed }));
  });

function motion() {
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add(moving, () => {
    setBars();
    collection();
    votes();
    tally();
    ledgers();
    exitPrompt();
  });
}

/* Only titles below the first screen use the display font, so it waits for the hero pictures too */
document.body.style.setProperty('--font-display', 'Arial, sans-serif');
mountFlight($('[data-hold]'), calm);
/* GSAP waits until the hero pictures are in and painted; without it the shot still follows the scroll */
function later() {
  document.body.style.removeProperty('--font-display');
  load('gsap.min.js')
    .then(() => load('ScrollTrigger.min.js'))
    .then(motion, () => {});
}
const loaded = new Promise((done) => addEventListener('load', done));
const painted = new Promise((done) => new PerformanceObserver(done).observe({ type: 'paint', buffered: true }));
Promise.all([loaded, painted]).then(() => requestAnimationFrame(() => setTimeout(later)));
