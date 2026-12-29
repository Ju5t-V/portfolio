import { $, $$, calm, exitPrompt, moving, scene, setBars } from './case-motion.js';
import { mountTicket } from './how-i-work-ticket.js';

const clear = { clearProps: 'transform,opacity' };

/* 2. The cards are dropped into the rack, column by column */
function crew() {
  const rack = $('.rack');
  scene(rack, 'top 75%', (tl) => {
    $$('.slot', rack).forEach((slot, i) => {
      tl.from($$('.tc', slot), { y: -36, opacity: 0, duration: 0.45, ease: 'expo.out', stagger: 0.07, ...clear }, i * 0.12);
    });
  });
}

/* 4. Each drawing shows its own fault once */
function gates() {
  const [tests, look, review, machine] = $$('.shot');
  scene(tests, 'top 75%', (tl) => {
    tl.fromTo($('svg', tests), { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'steps(16)', clearProps: 'clipPath' });
  });
  scene(look, 'top 75%', (tl) => {
    tl.from($('[data-candle]', look), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.7, ease: 'expo.out', clearProps: 'transform' }, 0.2);
  });
  scene(review, 'top 75%', (tl) => {
    tl.fromTo($('[data-price]', review), { clipPath: 'inset(-5% 105% -5% -5%)' }, { clipPath: 'inset(-5% -5% -5% -5%)', duration: 1.4, ease: 'power1.inOut', clearProps: 'clipPath' })
      .from($('[data-exit]', review), { scale: 0, transformOrigin: '50% 50%', duration: 0.25, ease: 'back.out(2)', clearProps: 'transform' });
  });
  scene(machine, 'top 70%', (tl) => {
    tl.from($('[data-squeezed]', machine), { scaleY: 124 / 88, transformOrigin: '50% 100%', duration: 0.6, ease: 'power3.inOut', clearProps: 'transform' }, 0.6)
      .from($('[data-extra]', machine), { opacity: 0, duration: 0.2, clearProps: 'opacity' }, 0.95);
  });
}

/* 5. Every step down adds a red tab */
function steps() {
  const list = $('[data-steps]');
  scene(list, 'top 75%', (tl) => {
    [...list.children].forEach((card, i) => {
      tl.from(card, { y: -48, opacity: 0, duration: 0.5, ease: 'expo.out', ...clear }, i * 0.35)
        .from($$('.nick', card), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.2, stagger: 0.09, clearProps: 'transform' }, i * 0.35 + 0.3);
    });
  });
}

/* 6. The sheets come up out of the dark; the test is the row that stays lit */
function memory() {
  const files = $('[data-files]');
  scene(files, 'top 80%', (tl) => {
    tl.from(files.children, { y: 60, opacity: 0, duration: 0.6, ease: 'expo.out', stagger: 0.1, ...clear });
  });
  const turn = $('[data-turn]');
  scene(turn, 'top 75%', (tl) => {
    tl.fromTo(turn.children, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.6, ease: 'expo.out', stagger: 0.3, clearProps: 'clipPath' });
  });
}

/* 7. One uncut strip, then 14 cuts */
function cost() {
  const reel = $('[data-reel]');
  const parts = [...reel.children].slice(0, -1);
  scene(reel, 'top 85%', (tl) => {
    const whole = (_, el) => (el.offsetWidth + parseFloat(getComputedStyle(reel).columnGap) + 1) / el.offsetWidth;
    tl.from(parts, { scaleX: whole, transformOrigin: '0 50%', duration: 0.12, ease: 'power2.out', stagger: 0.09, clearProps: 'transform' }, 0.2);
  });
  const modes = $('[data-modes]');
  scene(modes, 'top 80%', (tl) => {
    tl.fromTo(modes.children, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.5, ease: 'expo.out', stagger: 0.16, clearProps: 'clipPath' });
  });
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  mountTicket(calm);
  gsap.matchMedia().add(moving, () => {
    setBars();
    crew();
    gates();
    steps();
    memory();
    cost();
    exitPrompt();
  });
}
