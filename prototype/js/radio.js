import { startClock, fallbackTitle } from './chrome.js';
import { mountSpectrum } from './spectrum.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
gsap.registerPlugin(ScrollTrigger);
startClock($('[data-clock]'));

function hero() {
  import('./dots.js')
    .then(({ createDotField }) =>
      createDotField($('.r-hero__canvas'), {
        lines: (a) => (a > 0.9 ? ['PKR-UHF2W'] : ['PKR-', 'UHF2W']),
        target: 1900,
        ambient: 700,
        reduced,
      }),
    )
    .then(async (field) => {
      if (!reduced) {
        ScrollTrigger.create({
          trigger: '.r-hero',
          start: 'top top',
          end: 'bottom top',
          onUpdate: ({ progress }) => field.setWarp(progress * 0.75),
        });
      }
      root.dataset.phase = 'assembling';
      await field.assemble();
      root.dataset.phase = 'assembled';
    })
    .catch(() => {
      fallbackTitle($('.r-hero h1'));
      root.dataset.phase = 'assembled';
    });
  if (!reduced) {
    gsap.from(['.chip', '.r-hero__tag'], { y: 14, duration: 0.6, ease: 'expo.out', stagger: 0.14 });
  }
}

function board() {
  const cells = $$('.cell');
  if (reduced) return;
  const nums = cells.map((cell) =>
    $$('[data-to]', cell).map((el) => {
      const from = Number(el.dataset.from ?? 0);
      el.textContent = from.toFixed(Number(el.dataset.dp ?? 0));
      return { el, from, to: Number(el.dataset.to), dp: Number(el.dataset.dp ?? 0) };
    }),
  );
  gsap.set($$('.cell__bar'), { scaleX: 0 });
  const delays = [0, 0.14, 0.24, 0.3];
  ScrollTrigger.create({
    trigger: '.board',
    start: 'top 70%',
    once: true,
    onEnter: () =>
      cells.forEach((cell, i) => {
        gsap.to($('.cell__bar', cell), { scaleX: 1, duration: 1.4, delay: delays[i], ease: 'expo.out' });
        for (const n of nums[i]) {
          const o = { v: n.from };
          gsap.to(o, {
            v: n.to,
            duration: 1.4,
            delay: delays[i],
            ease: 'expo.out',
            onUpdate: () => (n.el.textContent = o.v.toFixed(n.dp)),
          });
        }
      }),
  });
}

function steps() {
  if (reduced) return;
  for (const step of $$('.step')) {
    ScrollTrigger.create({ trigger: step, start: 'top 62%', end: 'bottom 38%', toggleClass: 'is-active' });
  }
}

function strip() {
  const nodes = $$('.strip__nodes li');
  const fill = $('.strip__fill');
  const head = $('.strip__head');
  const track = $('.strip__track');
  const vertical = matchMedia('(max-width: 760px)');
  const set = (p) => {
    const v = vertical.matches;
    const len = v ? track.offsetHeight : track.offsetWidth;
    fill.style.transform = v ? `scaleY(${p})` : `scaleX(${p})`;
    head.style.transform = v ? `translateY(${p * len}px)` : `translateX(${p * len}px)`;
    nodes.forEach((n, i) => n.classList.toggle('is-lit', p >= i / (nodes.length - 1) - 0.001));
  };
  if (reduced) return set(1);
  set(0);
  ScrollTrigger.create({
    trigger: '.ptt',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: ({ progress }) => set(gsap.utils.clamp(0, 1, (progress - 0.08) / 0.8)),
    onRefresh: ({ progress }) => set(gsap.utils.clamp(0, 1, (progress - 0.08) / 0.8)),
  });
}

function hardParts() {
  const cards = $$('.hcard');
  const scans = cards.map((c) => c.appendChild(Object.assign(document.createElement('span'), { className: 'hcard__scan' })));
  if (reduced) return;
  gsap.set(cards, { clipPath: 'inset(0% 0% 100% 0%)' });
  const delays = [0, 0.12, 0.2];
  ScrollTrigger.create({
    trigger: '.hard__cards',
    start: 'top 78%',
    once: true,
    onEnter: () =>
      cards.forEach((card, i) => {
        const tl = gsap.timeline({ delay: delays[i] });
        tl.to(card, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power2.inOut' }, 0)
          .fromTo(scans[i], { opacity: 1, y: 0 }, { y: () => card.offsetHeight, duration: 0.9, ease: 'power2.inOut' }, 0)
          .to(scans[i], { opacity: 0, duration: 0.3 }, 0.8);
      }),
  });
}

hero();
board();
steps();
strip();
mountSpectrum({
  canvas: $('.band__canvas'),
  section: $('.band'),
  freqEl: $('[data-freq]'),
  stateEl: $('[data-state]'),
  reduced,
});
hardParts();
