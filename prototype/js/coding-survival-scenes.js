const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const add = (parent, tag, className) => {
  const el = parent.appendChild(document.createElement(tag));
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  return el;
};

/* Content already on screen when motion starts is left alone, so nothing read is hidden again */
function scene(trigger, start, build) {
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

/* A copy ticks over the real number, which keeps its place and its final value */
function count(el, { from, to, duration, ease, format }) {
  const final = el.textContent;
  const real = document.createElement('span');
  real.className = 'tick__real';
  real.textContent = final;
  el.replaceChildren(real);
  el.classList.add('is-ticking');
  const tick = add(el, 'span', 'tick');
  const state = { v: from };
  const show = () => (tick.dataset.tick = format(state.v));
  show();
  const done = () => {
    el.classList.remove('is-ticking');
    el.textContent = final;
  };
  return gsap.to(state, { v: to, duration, ease, onUpdate: show, onComplete: done });
}

function problem() {
  $$('.pad').forEach((pad, i) =>
    scene(pad, 'top 78%', (tl) =>
      tl.fromTo(
        pad,
        { y: 28, clipPath: `inset(0px 0px ${pad.offsetHeight - 52}px 0px)` },
        { y: 0, clipPath: 'inset(0px -16px -16px 0px)', duration: 0.6, ease: 'expo.out', clearProps: 'transform,clipPath' },
        i * 0.16,
      ),
    ),
  );
}

function attack() {
  const hp = $('.hp');
  scene(hp, 'top 68%', (tl) => {
    const now = $('.hp__now');
    const full = add($('.hp__bar'), 'i', 'hp__full');
    const ticking = count(now, { from: 99, to: 90, duration: 0.5, ease: 'none', format: (v) => Math.round(v) });
    const flash = add(now, 'i', 'hp__flash');
    gsap.set([now, $('.hp__arrow')], { opacity: 0 });
    const hit = 0.4;
    tl.set([now, $('.hp__arrow')], { clearProps: 'opacity' }, hit)
      .to(flash, { opacity: 0, duration: 0.4, ease: 'power2.out' }, hit)
      .to(hp, { keyframes: { x: [0, -9, 7, -4, 2, 0] }, duration: 0.32, ease: 'none', onComplete: () => gsap.set(hp, { clearProps: 'transform' }) }, hit)
      .to(full, { scaleX: 0, duration: 0.5, ease: 'power2.inOut', onComplete: () => full.remove() }, hit)
      .add(ticking, hit);
  });
}

function review() {
  if (getComputedStyle($('.pin')).display !== 'none') {
    scene($('.plate'), 'top 45%', (tl) =>
      tl.from($$('.pin'), { scale: 0.4, opacity: 0, duration: 0.3, ease: 'back.out(1.6)', stagger: 0.14, clearProps: 'transform,opacity' }),
    );
    return;
  }
  scene($('.plate'), 'top 55%', (tl) =>
    [$('.note--b'), $('.note--c'), $('.note--a')].forEach((note, i) => {
      note.classList.add('is-drawing');
      gsap.set(note, { '--draw': 0, '--pop': 0 });
      tl.to(note, { '--pop': 1, duration: 0.15, ease: 'power2.out' }, i * 0.2).to(
        note,
        {
          '--draw': 1,
          duration: 0.5,
          ease: 'power2.inOut',
          onComplete() {
            note.classList.remove('is-drawing');
            gsap.set(note, { clearProps: '--draw,--pop' });
          },
        },
        i * 0.2 + 0.08,
      );
    }),
  );
}

function score() {
  scene($('.score__big'), 'top 66%', (tl) => {
    const land = { opacity: 0, y: -26, duration: 0.28, ease: 'power3.in', clearProps: 'opacity,transform' };
    tl.add(count($('.score__num'), { from: 0, to: 77.67, duration: 0.95, ease: 'power2.out', format: (v) => v.toFixed(2).padStart(5, '0') }), 0)
      .fromTo(
        $('.scale__track'),
        { clipPath: 'inset(-48px 100% -16px 0px)' },
        { clipPath: 'inset(-48px 0% -16px 0px)', duration: 0.75, ease: 'power2.inOut', clearProps: 'clipPath' },
        0,
      )
      .from($('.scale__mark--bench'), land, 0.48)
      .from($('.scale__mark--mean'), land, 0.67)
      .from($('.scale__t--mean'), { opacity: 0, duration: 0.15, clearProps: 'opacity' }, 0.9)
      .from($('.score__grade'), { opacity: 0, scale: 1.3, duration: 0.25, ease: 'expo.out', clearProps: 'opacity,transform' }, 0.95);
  });
  const light = (items, gap) => (tl) =>
    items.forEach((item, i) => {
      item.classList.add('is-off');
      tl.add(() => item.classList.remove('is-off'), 0.05 + i * gap);
    });
  scene($('.dots'), 'top 72%', light($$('.dots .on'), 0.035));
  scene($('.tests ul'), 'top 75%', light($$('.tests li'), 0.11));
}

function limits() {
  for (const list of $$('.ledger')) {
    scene(list, 'top 80%', (tl) =>
      tl.fromTo(
        list.children,
        { clipPath: 'inset(0% 100% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: 'expo.out', stagger: 0.09, clearProps: 'clipPath' },
      ),
    );
  }
}

function exit() {
  const line = $('.exit__prompt .tty__in');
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

export function setBars(skip) {
  for (const section of $$('[data-scene]')) {
    if (section === skip) continue;
    const bar = $('.line__bar', section);
    const n = Number(bar.style.getPropertyValue('--n'));
    if (n === 1) continue;
    const follow = ({ progress }) => bar.style.setProperty('--n', n - 1 + progress);
    ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'clamp(top 35%)', onUpdate: follow, onRefresh: follow });
  }
}

export function playScenes() {
  problem();
  attack();
  review();
  score();
  limits();
  exit();
}
