const NS = 'http://www.w3.org/2000/svg';
const W = 132;
const H = 36;

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
}

function svg() {
  return el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true', focusable: 'false' });
}

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function dotPath(root, ys, cls = '') {
  const step = W / (ys.length - 1 || 1);
  ys.forEach((y, i) => {
    const c = el('circle', { cx: (i * step).toFixed(1), cy: y.toFixed(1), r: 1.5, class: `sd ${cls}` }, root);
    c.style.animationDelay = `${(i * 34 + (i * i) / 6).toFixed(0)}ms`;
  });
}

function walk(seed, n, start, drift, noise) {
  const rnd = seeded(seed);
  const ys = [];
  let y = start;
  for (let i = 0; i < n; i++) {
    y += drift + (rnd() - 0.5) * noise;
    ys.push(Math.max(3, Math.min(H - 3, y)));
  }
  return ys;
}

const builders = {
  freq(root) {
    const s = svg();
    el('line', { x1: 0, y1: H / 2, x2: W, y2: H / 2, class: 'sl' }, s);
    el('circle', { cx: W / 2, cy: H / 2, r: 14, class: 'sring' }, s);
    el('circle', { cx: W / 2, cy: H / 2, r: 14, class: 'sring sring--late' }, s);
    el('circle', { cx: W / 2, cy: H / 2, r: 3, class: 'sd sd--red sd--on' }, s);
    root.append(s, Object.assign(document.createElement('span'), { className: 'sig__txt', textContent: '430–440 MHz' }));
  },
  terminal(root) {
    const t = document.createElement('span');
    t.className = 'sig__term';
    t.innerHTML = '<span class="sig__type">&gt; generateQuestion</span><span class="sig__cursor"></span>';
    root.append(t);
  },
  chunks(root) {
    const s = svg();
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 22; col++) {
        const c = el('circle', { cx: 3 + col * 6, cy: 5 + row * 9, r: 1.6, class: 'sd' }, s);
        c.style.animationDelay = `${Math.floor((row * 22 + col) / 8) * 70}ms`;
      }
    }
    root.append(s);
  },
  breakout(root) {
    const s = svg();
    el('line', { x1: 0, y1: 14, x2: W, y2: 14, class: 'sl sl--dash' }, s);
    const ys = walk(7, 30, 24, 0, 4).map((y, i) => (i < 20 ? Math.max(16, y) : y - (i - 19) * 1.4));
    dotPath(s, ys);
    root.append(s);
  },
  candle(root) {
    const s = svg();
    el('line', { x1: W / 2, y1: 3, x2: W / 2, y2: H - 3, class: 'sl' }, s);
    el('rect', { x: W / 2 - 6, y: 9, width: 12, height: 18, class: 'sbody' }, s);
    el('line', { x1: 0, y1: H - 2, x2: W, y2: H - 2, class: 'sl sl--dash' }, s);
    root.append(s);
  },
  spread(root) {
    const s = svg();
    dotPath(s, walk(11, 26, H / 2, -0.55, 3));
    dotPath(s, walk(19, 26, H / 2, 0.55, 3), 'sd--red');
    root.append(s);
  },
  range(root) {
    const s = svg();
    el('rect', { x: 2, y: 13, width: 36, height: 12, class: 'sbox' }, s);
    const ys = walk(23, 28, 19, 0, 5).map((y, i) => (i < 8 ? Math.min(24, Math.max(14, y)) : y - (i - 7) * 0.7));
    dotPath(s, ys);
    root.append(s);
  },
  frames(root) {
    const s = svg();
    for (let i = 0; i < 9; i++) el('circle', { cx: 3 + i * 8, cy: H / 2, r: 2, class: `sd${i < 3 ? ' sd--red' : ''}` }, s).style.animationDelay = `${i * 60}ms`;
    root.append(s, Object.assign(document.createElement('span'), { className: 'sig__txt', textContent: '15–17 s · 24 fps' }));
  },
  shell(root) {
    const s = svg();
    [22, 11].forEach((n, row) => {
      for (let col = 0; col < n; col++) el('circle', { cx: 3 + col * 5.5, cy: 10 + row * 14, r: 1.7, class: `sd${row ? ' sd--red' : ''}` }, s).style.animationDelay = `${col * 40}ms`;
    });
    root.append(s, Object.assign(document.createElement('span'), { className: 'sig__txt', textContent: '52 % less bend, simulated' }));
  },
  fib(root) {
    const s = svg();
    for (const y of [8, 17, 22, 28]) el('line', { x1: 0, y1: y, x2: W, y2: y, class: 'sl sl--dash' }, s);
    const ys = walk(31, 28, 4, 0.75, 3).map((y, i) => (i > 20 ? 22 - (i - 20) * 0.3 : y));
    dotPath(s, ys);
    root.append(s);
  },
};

export function mountSignatures(cards, reduced) {
  for (const card of cards) {
    const root = card.querySelector('.sig');
    builders[root.dataset.sig]?.(root);
  }
  if (reduced) {
    cards.forEach((c) => c.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -20% 0px' },
  );
  cards.forEach((c) => io.observe(c));
}
