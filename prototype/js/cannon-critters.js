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

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  mountFlight($('[data-hold]'), calm);
  gsap.matchMedia().add(moving, () => {
    setBars();
    collection();
    votes();
    tally();
    ledgers();
    exitPrompt();
  });
}
