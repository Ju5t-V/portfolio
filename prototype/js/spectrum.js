const LO = 425;
const HI = 445;
const BAND = [430, 440];
const CELL = 10;
const DOT = 3;

export function mountSpectrum({ canvas, section, freqEl, stateEl, reduced }) {
  const g = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let dpr = 1;
  let cursor = reduced ? 435 : LO;
  let raf = 0;
  let t = 0;
  let last = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    draw();
  }

  const xOf = (f) => ((f - LO) / (HI - LO)) * w;

  function draw() {
    if (!w || !h) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const top = 56;
    const cols = Math.floor(w / CELL);
    const rows = Math.floor((h - top - 16) / CELL);
    const inCursorBand = cursor >= BAND[0] && cursor <= BAND[1];
    for (let c = 0; c < cols; c++) {
      const f = LO + ((c + 0.5) / cols) * (HI - LO);
      const inBand = f >= BAND[0] && f <= BAND[1];
      const ripple = Math.sin(c * 0.34 - t * 2.4) * Math.sin(c * 0.09 + t * 0.7);
      const peak = Math.exp(-((f - cursor) ** 2) / 0.35);
      const amp = inBand ? 0.3 + 0.2 * ripple + (inCursorBand ? 0.45 : 0.1) * peak : 0.06 + 0.04 * ripple + 0.1 * peak;
      const lit = Math.round(amp * rows);
      const x = c * CELL + (CELL - DOT) / 2;
      for (let r = 0; r < rows; r++) {
        const y = h - 16 - (r + 1) * CELL + (CELL - DOT) / 2;
        if (r < lit) {
          g.fillStyle = peak > 0.4 && inBand && inCursorBand ? '#ff514b' : inBand ? '#ededed' : '#5a5a5a';
        } else {
          g.fillStyle = '#1f1f1f';
        }
        g.fillRect(x, y, DOT, DOT);
      }
    }
    g.font = '500 11px "IBM Plex Mono", monospace';
    g.textBaseline = 'top';
    g.setLineDash([3, 4]);
    g.lineWidth = 1;
    g.strokeStyle = '#ff514b';
    g.fillStyle = '#ff514b';
    for (const f of BAND) {
      const x = Math.round(xOf(f)) + 0.5;
      g.beginPath();
      g.moveTo(x, top - 8);
      g.lineTo(x, h - 16);
      g.stroke();
      g.textAlign = f === BAND[1] ? 'right' : 'left';
      g.fillText(`${f}.000`, x + (f === BAND[1] ? -6 : 6), top - 8);
    }
    g.textAlign = 'left';
    g.fillText('BAND LOCK', xOf(BAND[0]) + 6, top + 8);
    g.setLineDash([]);
    g.strokeStyle = '#ededed';
    const cx = Math.round(xOf(cursor)) + 0.5;
    g.beginPath();
    g.moveTo(cx, top - 8);
    g.lineTo(cx, h - 16);
    g.stroke();
    g.fillStyle = '#8c8c8c';
    g.fillText(`${LO} MHz`, 8, 14);
    g.textAlign = 'right';
    g.fillText(`${HI} MHz`, w - 8, h - 14);
    g.textAlign = 'left';
  }

  function readout() {
    freqEl.textContent = cursor.toFixed(3);
    const ok = cursor >= BAND[0] && cursor <= BAND[1];
    stateEl.textContent = ok ? 'In band · 430–440 MHz' : 'Permit refused · outside band';
    stateEl.classList.toggle('is-ok', ok);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    t += Math.min((now - last) / 1000, 1 / 30);
    last = now;
    draw();
  }

  new ResizeObserver(resize).observe(canvas);
  readout();
  if (reduced) return;

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: ({ progress }) => {
      cursor = LO + gsap.utils.clamp(0, 1, (progress - 0.05) / 0.9) * (HI - LO);
      readout();
    },
  });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!e.isIntersecting) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }).observe(canvas);
}
