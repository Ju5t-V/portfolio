export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const moving = '(prefers-reduced-motion: no-preference)';
export const roomy = '(min-width: 761px) and (min-height: 560px)';

/* Content already on screen when motion starts is left alone, so nothing read is hidden again */
export function scene(trigger, start, build) {
  if (trigger.getBoundingClientRect().top < innerHeight) return;
  const tl = gsap.timeline({ paused: true });
  build(tl);
  ScrollTrigger.create({
    trigger,
    start: `clamp(${start})`,
    onEnter: () => tl.play(),
    onLeave: () => tl.progress(1),
  });
}

/* A copy ticks over the real number, which keeps its place and its final value; `group` adds thousands separators */
export function count(el, { from, to, duration, ease = 'power2.out', dp = 0, group = false }) {
  const final = el.textContent;
  const real = Object.assign(document.createElement('span'), { className: 'tick__real', textContent: final });
  el.replaceChildren(real);
  el.classList.add('is-ticking');
  const tick = Object.assign(document.createElement('span'), { className: 'tick' });
  tick.setAttribute('aria-hidden', 'true');
  el.append(tick);
  const state = { v: from };
  const fmt = (v) => (group ? v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }) : v.toFixed(dp));
  const show = () => (tick.dataset.tick = fmt(state.v));
  show();
  const done = () => {
    el.classList.remove('is-ticking');
    el.textContent = final;
  };
  return gsap.to(state, { v: to, duration, ease, onUpdate: show, onComplete: done, onInterrupt: done, onReverseComplete: done });
}

export function setBars() {
  for (const section of $$('[data-scene]')) {
    const bar = $('.line__bar', section);
    const n = Number(bar.style.getPropertyValue('--n'));
    if (n === 1) continue;
    const follow = ({ progress }) => bar.style.setProperty('--n', n - 1 + progress);
    ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'clamp(top 35%)', onUpdate: follow, onRefresh: follow });
  }
}

export function ledgers() {
  for (const list of $$('.ledger')) {
    scene(list, 'top 80%', (tl) =>
      tl.fromTo(list.children, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: 'expo.out', stagger: 0.09, clearProps: 'clipPath' }),
    );
  }
}

export function exitPrompt() {
  const line = $('.exit__prompt p');
  scene(line, 'top 82%', (tl) => {
    line.classList.add('is-typing');
    tl.fromTo(
      line,
      { '--typed': 2 },
      {
        '--typed': 7,
        duration: 0.5,
        ease: 'steps(5)',
        onComplete() {
          line.classList.remove('is-typing');
          gsap.set(line, { clearProps: '--typed' });
        },
      },
      0.15,
    );
  });
}

export function mountClip(clip, button) {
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
