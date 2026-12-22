import { mountSignatures } from './signatures.js';
import { startClock, fallbackTitle } from './chrome.js';
import { createGame } from './coding-survival-game.js';
import { mountArcade } from './arcade.js';
import { mountTester } from './tester.js';
import { createPhone, offsetIn } from './gallery-phone.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const has3d = !root.classList.contains('no-3d');
gsap.registerPlugin(ScrollTrigger);

startClock(document.querySelector('[data-clock]'));
const cards = [...document.querySelectorAll('.card')];
mountSignatures(cards, reduced);
const phone = createPhone(cards, { reduced });

// Live cards animate only while on screen, the overlay is shut and they hold the gallery's focus.
const players = [];
let focused = null;
let arcadeOpen = false;
function syncPlayers() {
  for (const pl of players) {
    const want = pl.onScreen && !arcadeOpen && (focused === null || focused === pl.index);
    if (want === pl.active) continue;
    pl.active = want;
    if (want) pl.start();
    else pl.stop();
  }
}
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) players.find((pl) => pl.card === e.target).onScreen = e.isIntersecting;
  syncPlayers();
});
function addPlayer(card, start, stop) {
  players.push({ card, index: cards.indexOf(card), onScreen: false, active: false, start, stop });
  seen.observe(card);
}

const gameCard = document.querySelector('.card--b');
const attract = createGame(gameCard.querySelector('.card__game'), { mode: 'attract', reduced });
if (reduced) attract.advance(9);
else addPlayer(gameCard, attract.run, attract.pause);

for (const canvas of document.querySelectorAll('.card__tester')) {
  mountTester(canvas).then(
    (tester) => {
      tester.showFinal();
      if (reduced) return;
      addPlayer(
        canvas.closest('.card'),
        () => {
          tester.restart();
          tester.run();
        },
        () => {
          tester.pause();
          tester.showFinal();
        },
      );
    },
    (err) => console.warn('Strategy Tester replay unavailable:', err.message),
  );
}

// Test hook: ?t=3 shortens the playable countdown to 3 s.
const tParam = Number(new URLSearchParams(location.search).get('t'));
const arcade = mountArcade({
  dialog: document.querySelector('.arcade'),
  opener: gameCard.querySelector('.card__hit'),
  reduced,
  seconds: tParam >= 1 && tParam <= 600 ? tParam : 60,
  onToggle(open) {
    arcadeOpen = open;
    syncPlayers();
  },
});

function mountRadioLive(card) {
  const media = card.querySelector('.card__media');
  const frame = document.createElement('iframe');
  frame.className = 'card__live';
  frame.title = 'PKR-UHF2W board, live 3D model';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.setAttribute('loading', 'lazy');
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  frame.src = 'https://pkr-uhf2w.vercel.app/?embed';
  const place = () => {
    const { x, y, w, h } = offsetIn(media, card);
    Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  };
  card.prepend(frame);
  card.classList.add('has-live');
  const ro = new ResizeObserver(place);
  ro.observe(media);
  ro.observe(card);
}
// The board brings its own copy of three.js, so it must not compete with the page's first load.
if (!reduced && has3d) {
  const mountOnceScrolled = () => {
    if (scrollY <= 0) return;
    removeEventListener('scroll', mountOnceScrolled);
    mountRadioLive(document.querySelector('.card--a'));
  };
  addEventListener('scroll', mountOnceScrolled, { passive: true });
  mountOnceScrolled();
}

// Cards 09 and 10 fetch their pictures only when the visitor gets near them: the gallery's focus on cards 7 and up, or the cards scrolling into view when there is no gallery.
function wakeLate() {
  for (const el of document.querySelectorAll('[data-src], [data-srcset]')) {
    if (el.dataset.srcset) el.srcset = el.dataset.srcset;
    if (el.dataset.src) {
      el.src = el.dataset.src;
      el.removeAttribute('data-src');
    }
  }
}
if (reduced || !has3d) {
  const near = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      wakeLate();
    },
    { rootMargin: '100% 0px' },
  );
  near.observe(document.querySelector('.card--i'));
}

const heroP = has3d
  ? import('./dots.js').then(({ createDotField }) =>
      createDotField(document.querySelector('.hero__canvas'), {
        lines: (aspect) => (aspect > 1.25 ? ['VOON SHAO ZHE'] : ['VOON', 'SHAO', 'ZHE']),
        whiteOut: true,
        reduced,
      }),
    )
  : Promise.resolve(null);
const galleryP = reduced || !has3d
  ? Promise.resolve(null)
  : import('./gallery.js').then(({ createGallery }) =>
      createGallery({
        canvas: document.querySelector('.work__gl'),
        cards,
        section: document.querySelector('.work'),
        pulls: phone.pulls,
        onFocus(i) {
          focused = i;
          if (i >= cards.length - 4) wakeLate();
          syncPlayers();
        },
      }),
    );
const fontsP = document.fonts.ready;

// Shared links carry ?skip, ?ref or utm tags and go straight to the page.
function skipsLoader() {
  const keys = [...new URLSearchParams(location.search).keys()];
  return Boolean(location.hash) || keys.some((k) => k === 'skip' || k === 'ref' || k.startsWith('utm_'));
}

async function runLoader(tasks) {
  const loader = document.querySelector('.loader');
  if (reduced || !has3d || skipsLoader()) {
    loader.remove();
    return;
  }
  root.dataset.phase = 'loading';
  const bar = loader.querySelector('[data-bar]');
  const count = loader.querySelector('[data-count]');
  const dots = Array.from({ length: 24 }, () => bar.appendChild(document.createElement('i')));
  let done = 0;
  tasks.forEach((t) => t.finally(() => done++));
  const t0 = performance.now();
  await new Promise((resolve) => {
    let shown = 0;
    const tick = (now) => {
      const time = Math.min(1, Math.max(0, now - t0) / 1000);
      const target = Math.min(1 - (1 - time) ** 3, 0.3 + (0.7 * done) / tasks.length);
      shown += (target - shown) * 0.18;
      if (target > 0.999 && shown > 0.995) shown = 1;
      count.textContent = String(Math.round(shown * 100)).padStart(3, '0');
      const lit = Math.round(shown * dots.length);
      dots.forEach((d, i) => d.classList.toggle('on', i < lit));
      if (shown === 1) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await new Promise((r) => setTimeout(r, 180));
  gsap.to(loader, { yPercent: -100, duration: 0.9, ease: 'power2.inOut', onComplete: () => loader.remove() });
  await new Promise((r) => setTimeout(r, 380));
}

function wireCards(gallery) {
  for (const card of cards) {
    const hit = card.querySelector('.card__hit');
    card.querySelector('.card__act').addEventListener('click', () => hit.click());
    if (hit.matches('[data-open]')) {
      hit.addEventListener('click', async (e) => {
        if (!gallery || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        await gallery.expand(card);
        location.href = hit.href;
      });
      continue;
    }
    hit.addEventListener('click', () => arcade.open());
  }
}

const [hero, gallery] = await Promise.all([
  heroP.catch(() => null),
  galleryP.catch(() => null),
  runLoader([heroP, galleryP, fontsP]),
]);
wireCards(gallery);
root.classList.add('is-live');
// The gallery has just grown the page above the linked section, so a fresh visit to #contact needs a second jump.
if (location.hash && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

if (!hero) {
  if (has3d) fallbackTitle(document.querySelector('.hero h1'));
  root.dataset.phase = 'assembled';
} else {
  document.querySelector('[data-dots]').textContent = String(hero.count).padStart(4, '0');
  root.dataset.phase = 'assembling';
  hero.assemble().then(() => (root.dataset.phase = 'assembled'));
  if (!reduced) {
    const chrome = document.querySelector('.hero .chrome');
    const pct = document.querySelector('[data-scroll]');
    ScrollTrigger.create({
      trigger: '.hero',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: ({ progress }) => {
        hero.setWarp(progress);
        chrome.style.opacity = String(Math.max(0, 1 - progress * 2.5));
        pct.textContent = String(Math.round(progress * 100)).padStart(3, '0');
      },
    });
  }
}
