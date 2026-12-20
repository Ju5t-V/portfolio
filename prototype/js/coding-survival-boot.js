const DOT = 0.1;
const TITLE_MS = 950;
const DOT_MS = 170;
const FONT_WAIT_MS = 600;
const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll'];

const title = document.querySelector('.boot__title');

function printTitle(color) {
  const box = title.getBoundingClientRect();
  const style = getComputedStyle(title);
  const size = parseFloat(style.fontSize);
  const dpr = Math.min(devicePixelRatio, 2);
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.font = `${style.fontWeight} ${size * dpr}px ${style.fontFamily}`;
    ctx.fillStyle = color;
    return { canvas, ctx };
  };
  const ink = layer();
  const screen = layer();
  const dot = size * DOT * dpr;
  const text = title.firstChild;
  const cells = [...text.data.matchAll(/\S+/g)].flatMap((word) => {
    const range = document.createRange();
    range.setStart(text, word.index);
    range.setEnd(text, word.index + word[0].length);
    const rect = range.getBoundingClientRect();
    const left = (rect.left - box.left) * dpr;
    const base = (rect.top - box.top) * dpr + ink.ctx.measureText('A').fontBoundingBoxAscent;
    ink.ctx.fillText(word[0].toUpperCase(), left, base);
    const cols = word[0].length * 6;
    return Array.from({ length: cols * 9 }, (_, i) => ({
      x: left + (i % cols) * dot,
      y: base - (Math.floor(i / cols) - 1) * dot,
      at: ((i % cols) / cols) * 0.55 + Math.random() * 0.45,
      drop: (1 + Math.random() * 2) * dot,
    }));
  });
  const pixels = ink.ctx.getImageData(0, 0, ink.canvas.width, ink.canvas.height);
  const inked = ({ x, y }) => pixels.data[(Math.floor(y + dot / 2) * pixels.width + Math.floor(x + dot / 2)) * 4 + 3] > 0;
  const dots = cells.filter(inked);
  const side = dot + 2;
  screen.canvas.setAttribute('aria-hidden', 'true');
  screen.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  title.append(screen.canvas);

  return {
    canvas: screen.canvas,
    draw(ms) {
      screen.ctx.clearRect(0, 0, screen.canvas.width, screen.canvas.height);
      for (const d of dots) {
        const k = Math.min(1, (ms - d.at * (TITLE_MS - DOT_MS)) / DOT_MS);
        if (k > 0) screen.ctx.drawImage(ink.canvas, d.x - 1, d.y - 1, side, side, d.x - 1, d.y - 1 - d.drop * (1 - k) ** 3, side, side);
      }
    },
  };
}

function boot() {
  const figure = document.querySelector('.boot__fig img').animate(
    [
      { clipPath: 'inset(49.6% 46%)', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      { clipPath: 'inset(49.6% 0%)', offset: 0.4, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      { clipPath: 'inset(0% 0%)' },
    ],
    { duration: 600, fill: 'backwards' },
  );
  const rows = [...document.querySelectorAll('.bios div')].map((row, i) =>
    row.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], {
      duration: 280,
      delay: 260 + i * 200,
      easing: 'steps(14)',
      fill: 'backwards',
    }),
  );
  let print = null;
  let frame = 0;
  let over = false;
  const finish = () => {
    over = true;
    cancelAnimationFrame(frame);
    for (const animation of [figure, ...rows]) animation.finish();
    print?.canvas.remove();
    title.style.cssText = '';
    for (const type of INPUTS) removeEventListener(type, finish, true);
  };
  for (const type of INPUTS) addEventListener(type, finish, { capture: true, passive: true });

  const { color } = getComputedStyle(title);
  title.style.cssText = 'position:relative;color:transparent';
  const font = document.fonts.load('900 100px Doto', title.textContent).catch(() => []);
  const late = new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS, []));
  Promise.race([font, late]).then((faces) => {
    if (over) return;
    if (!faces.length) {
      title.style.cssText = '';
      return;
    }
    print = printTitle(color);
    const start = performance.now();
    const tick = (now) => {
      print.draw(now - start);
      if (now - start < TITLE_MS) frame = requestAnimationFrame(tick);
      else finish();
    };
    frame = requestAnimationFrame(tick);
  });
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !scrollY && !location.hash) boot();
