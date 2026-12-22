import { $, $$, count, exitPrompt, ledgers, mountClip, moving, roomy, scene, setBars } from './case-motion.js';

for (const clip of $$('.clip video')) mountClip(clip, $('.clipbtn', clip.parentElement));

function graph() {
  scene($('.graph__nodes'), 'top 80%', (tl) => {
    tl.fromTo($('.graph__wire'), { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: 'power2.inOut', clearProps: 'transform' }, 0).from(
      $$('.node'),
      { y: 24, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.09, clearProps: 'transform,opacity' },
      0.1,
    );
  });
}

function build() {
  scene($('.spp'), 'top 75%', (tl) => {
    const slowest = Number(getComputedStyle($('.spp')).getPropertyValue('--max'));
    $$('.spp__rows li').forEach((row, i) => {
      const bar = $('.spp__bar', row);
      const num = $('[data-to]', row);
      gsap.set(bar, { scaleX: 0 });
      tl.to(bar, { scaleX: Number(row.style.getPropertyValue('--s')) / slowest, duration: 0.7, ease: 'expo.out', clearProps: 'transform' }, i * 0.12).add(
        count(num, { from: 0, to: Number(num.dataset.to), duration: 0.7, dp: 1 }),
        i * 0.12,
      );
    });
  });
}

function specs() {
  scene($('.specs'), 'top 78%', (tl) =>
    tl.from($$('.specs div'), { opacity: 0, y: 18, duration: 0.45, ease: 'expo.out', stagger: 0.1, clearProps: 'transform,opacity' }),
  );
}

function reel(media) {
  const section = $('.frames');
  const track = $('.reel');
  media.add(`${moving} and ${roomy}`, () => {
    section.classList.add('is-sticky');
    const size = () => {
      const run = Math.max(0, track.scrollWidth + parseFloat(getComputedStyle(track).paddingLeft) - innerWidth);
      section.style.height = `${$('.frames__stage', section).offsetHeight + $('.line', section).offsetHeight + run}px`;
      return run;
    };
    gsap.to(track, {
      x: () => -size(),
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.3, invalidateOnRefresh: true },
    });
    return () => {
      section.classList.remove('is-sticky');
      section.style.removeProperty('height');
      gsap.set(track, { clearProps: 'transform' });
    };
  });
}

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  const media = gsap.matchMedia();
  media.add(moving, () => {
    setBars();
    graph();
    build();
    specs();
    ledgers();
    exitPrompt();
  });
  reel(media);
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
