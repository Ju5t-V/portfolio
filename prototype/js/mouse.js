import { $, $$, calm, count, exitPrompt, ledgers, moving, scene, setBars } from './case-motion.js';
import { mountShell } from './mouse-shell.js';

mountShell($('[data-shell]'), calm.matches);

function problem() {
  scene($('.facts'), 'top 85%', (tl) =>
    tl.from($$('.facts div'), { opacity: 0, y: 20, duration: 0.5, ease: 'expo.out', stagger: 0.12, clearProps: 'transform,opacity' }),
  );
}

function changes() {
  scene($('.steps'), 'top 80%', (tl) =>
    tl.fromTo($$('.steps li'), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'expo.out', stagger: 0.12, clearProps: 'clipPath' }),
  );
}

function result() {
  for (const gauge of $$('.gauge')) {
    const max = Number(getComputedStyle(gauge).getPropertyValue('--max'));
    scene(gauge, 'top 78%', (tl) => {
      $$('li', gauge).forEach((row, i) => {
        const bar = $('.gauge__bar', row);
        const num = $('[data-to]', row);
        gsap.set(bar, { scaleX: 0 });
        tl.to(bar, { scaleX: Number(row.style.getPropertyValue('--v')) / max, duration: 0.8, ease: 'expo.out', clearProps: 'transform' }, i * 0.25).add(
          count(num, { from: 0, to: Number(num.dataset.to), duration: 0.8, dp: Number(num.dataset.dp) }),
          i * 0.25,
        );
      });
      tl.from($('.gauge__drop', gauge), { opacity: 0, y: 12, duration: 0.4, ease: 'expo.out', clearProps: 'transform,opacity' }, 0.7);
    });
  }
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add(moving, () => {
    setBars();
    problem();
    changes();
    result();
    ledgers();
    exitPrompt();
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
