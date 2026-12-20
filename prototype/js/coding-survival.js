import { mountArcade } from './arcade.js';
import { pinRun, passRun } from './coding-survival-run.js';
import { playScenes, setBars } from './coding-survival-scenes.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

let lastOpener = null;
const arcade = mountArcade({
  dialog: document.querySelector('.arcade'),
  opener: { focus: () => lastOpener?.focus() },
  reduced: calm.matches,
  seconds: 60,
  onToggle() {},
});
for (const button of document.querySelectorAll('[data-play]')) {
  button.addEventListener('click', () => {
    lastOpener = button;
    arcade.open();
  });
}

function mountClip(clip, button) {
  let wanted = !calm.matches;
  let inView = false;
  const sync = () => {
    if (wanted && inView) clip.play().catch(() => {});
    else clip.pause();
  };
  const label = () => {
    button.toggleAttribute('data-paused', clip.paused);
    button.setAttribute('aria-label', clip.paused ? 'Play the clip' : 'Pause the clip');
  };
  clip.controls = false;
  button.hidden = false;
  label();
  clip.addEventListener('play', label);
  clip.addEventListener('pause', label);
  button.addEventListener('click', () => {
    wanted = clip.paused;
    sync();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync();
  }).observe(clip);
}
mountClip(document.querySelector('.attack__clip'), document.querySelector('.clipbtn'));

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  const moving = '(prefers-reduced-motion: no-preference)';
  const roomy = '(min-width: 761px) and (min-height: 560px)';
  const run = document.querySelector('.run');
  const bar = run.querySelector('.line__bar');
  const setBar = (progress) => bar.style.setProperty('--n', 2 + progress);
  const media = gsap.matchMedia();
  media.add(`${moving} and ${roomy}`, () => pinRun(run, setBar));
  media.add(`${moving} and (max-width: 760px), ${moving} and (max-height: 559px)`, () => passRun(run, setBar));
  media.add(moving, () => {
    setBars(run);
    playScenes();
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
