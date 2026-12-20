const SVG = 'http://www.w3.org/2000/svg';
const EASE_BACK = 0.8;

function el(tag, className, ...children) {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...children);
  return n;
}

const textOf = (n) => n.textContent;
const list = (className, items) => el('ul', className, ...items.map((n) => el('li', '', textOf(n))));

// Real markup for the card's own .card__pop copy: role and tools go above the plate, each heading with its lines below it.
function buildPanel(card, n) {
  const info = card.querySelector('.card__info');
  const role = el('p', 'pinfo__c', textOf(info.querySelector('.card__pop-role')));
  const stack = list('pinfo__c pinfo__stack', [...info.querySelectorAll('.card__pop-stack > span')]);
  const runs = [...info.querySelectorAll('.card__pop-h')].map((h) => {
    const items = [];
    for (let li = h.nextElementSibling; li?.classList.contains('card__pop-li'); li = li.nextElementSibling) items.push(li);
    return el('div', 'pinfo__c', el('h3', 'pinfo__h', textOf(h)), list('pinfo__list', items));
  });
  const slot = el('div', 'pinfo__slot');
  const low = el('div', 'pinfo__low', ...runs);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'pinfo__svg');
  svg.setAttribute('aria-hidden', 'true');
  const callouts = [role, stack, ...runs];
  svg.innerHTML = `<path class="hud__brk"/>${'<path class="hud__ln" pathLength="1"/><circle class="hud__dot" r="2.5"/>'.repeat(callouts.length)}<text class="hud__fig">FIG. ${n}</text>`;
  callouts.forEach((c, i) => c.style.setProperty('--d', `${0.16 + i * 0.05}s`));
  svg.querySelectorAll('.hud__ln').forEach((l, i) => l.style.setProperty('--d', `${0.16 + i * 0.05}s`));
  const panel = el('div', 'pinfo', el('div', 'pinfo__top', role, stack), slot, low, svg);
  panel.id = `info-${n}`;
  return { panel, slot, low, role, stack, runs, svg };
}

export function offsetIn(node, root) {
  let x = 0;
  let y = 0;
  for (let n = node; n && n !== root; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

// Leader: a 45° run off the plate, then straight up or down into the callout.
function leader([ax, ay], [bx, by]) {
  const run = Math.min(Math.abs(bx - ax), Math.abs(by - ay));
  return `M${ax} ${ay}L${bx} ${ay + Math.sign(by - ay) * run}L${bx} ${by}`;
}

function mountCard(card, reduced) {
  const n = card.querySelector('.card__index').textContent;
  const media = card.querySelector('.card__media');
  const title = card.querySelector('.card__title');
  const p = buildPanel(card, n);
  const button = el('button', 'card__more label', 'Info');
  button.type = 'button';
  button.id = `more-${n}`;
  title.id = `title-${n}`;
  button.setAttribute('aria-labelledby', `${button.id} ${title.id}`);
  button.setAttribute('aria-controls', p.panel.id);
  button.setAttribute('aria-expanded', 'false');
  card.append(button, p.panel);

  const state = { t: 0 };
  const pull = { x: 0, y: 0, k: 1 };
  let geo = null;
  let open = false;
  const lines = [...p.svg.querySelectorAll('.hud__ln')];
  const dots = [...p.svg.querySelectorAll('.hud__dot')];
  const brk = p.svg.querySelector('.hud__brk');
  const fig = p.svg.querySelector('.hud__fig');

  function layout() {
    const from = offsetIn(media, card);
    const slot = offsetIn(p.slot, card);
    const k = Math.min(EASE_BACK, slot.w / from.w, slot.h / from.h);
    const low = offsetIn(p.low, card);
    geo = {
      from,
      k,
      x: slot.x + (slot.w - from.w * k) / 2,
      y: slot.y + (slot.h - from.h * k) / 2,
      role: offsetIn(p.role, card),
      stack: offsetIn(p.stack, card),
      low,
      runs: p.runs.map((r) => offsetIn(r, card)),
    };
  }

  function draw() {
    const { from, role, stack, low, runs } = geo;
    pull.k = 1 + (geo.k - 1) * state.t;
    pull.x = (geo.x - from.x) * state.t;
    pull.y = (geo.y - from.y) * state.t;
    const transform = state.t ? `translate(${pull.x}px, ${pull.y}px) scale(${pull.k})` : '';
    for (const node of [media, card.querySelector('.card__live')]) if (node) node.style.transform = transform;

    const [x0, y0, w, h] = [from.x + pull.x, from.y + pull.y, from.w * pull.k, from.h * pull.k];
    const o = 5 + 16 * (1 - state.t);
    const L = 14;
    const [l, t, r, b] = [x0 - o, y0 - o, x0 + w + o, y0 + h + o];
    brk.setAttribute('d', `M${l} ${t + L}V${t}H${l + L}M${r - L} ${t}H${r}V${t + L}M${r} ${b - L}V${b}H${r - L}M${l + L} ${b}H${l}V${b - L}`);
    fig.setAttribute('x', l);
    fig.setAttribute('y', t - 7);
    // Results sits under Built, so its leader leaves the plate's side and runs down the channel right of Built.
    const runTop = (i) => Math.min(Math.max(runs[i].y - p.low.scrollTop, low.y), low.y + low.h);
    const ends = [
      [[x0 + w * 0.46, y0], [role.x + role.w * 0.62, role.y + role.h]],
      [[x0 + w * 0.8, y0], [stack.x + stack.w * 0.7, stack.y + stack.h]],
      [[x0 + w * 0.2, y0 + h], [runs[0].x + runs[0].w * 0.12, runTop(0)]],
      ...(runs[1] ? [[[x0 + w, y0 + h * 0.72], [runs[1].x + runs[1].w - 8, runTop(1)]]] : []),
    ];
    ends.forEach(([a, port], i) => {
      lines[i].setAttribute('d', leader(a, port));
      dots[i].setAttribute('cx', a[0]);
      dots[i].setAttribute('cy', a[1]);
    });
  }

  function set(want) {
    if (want === open) return;
    open = want;
    button.setAttribute('aria-expanded', String(open));
    card.classList.toggle('is-info', open);
    if (reduced) return;
    if (open) {
      p.low.scrollTop = 0;
      layout();
    }
    gsap.to(state, { t: open ? 1 : 0, duration: open ? 0.45 : 0.25, ease: open ? 'expo.out' : 'power2.out', overwrite: true, onUpdate: draw });
  }

  button.addEventListener('click', () => set(!open));
  if (!reduced) {
    const redraw = () => {
      if (!open) return;
      layout();
      draw();
    };
    p.low.addEventListener('scroll', redraw, { passive: true });
    new ResizeObserver(redraw).observe(p.panel);
  }
  return { pull, close: () => set(false) };
}

// Phone gallery: an Info button and panel on every card. Scrolling and snapping are plain CSS; the WebGL plates read `pull` for the ease-back.
export function createPhone(cards, { reduced }) {
  const items = cards.map((card) => mountCard(card, reduced));
  const closeAll = () => items.forEach((it) => it.close());
  matchMedia('(max-width: 760px)').addEventListener('change', closeAll);
  if (!reduced) {
    const leaving = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.intersectionRatio < 0.5 && items[cards.indexOf(e.target)].close()),
      { threshold: 0.5 },
    );
    cards.forEach((c) => leaving.observe(c));
  }
  return { pulls: items.map((it) => it.pull) };
}
