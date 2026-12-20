const RUN = 7;
const HOLD = 3;
const W = 1280;
const H = 720;
const PAD = 48;
const CHART = { l: PAD, r: W - 132, t: 196, b: 628 };
const C = { bg: '#0b0b0b', grid: 'rgba(237,237,237,0.07)', axis: 'rgba(237,237,237,0.18)', text: '#ededed', muted: '#8c8c8c', red: '#ff514b' };
const MONO = '"IBM Plex Mono", monospace';
const DOT = 'Doto, monospace';

const money = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (t) => Date.parse(`${t}T00:00:00Z`);

function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
}

function axisLabel(v, step) {
  if (step >= 1000) return `${(v / 1000).toFixed(step % 1000 ? 1 : 0)}k`;
  return v.toFixed(0);
}

// Cumulative trades per curve point: earlier years in full plus this year's trades spread over its points.
function tradeCounts(curve, years) {
  const byYear = new Map(years.map((y) => [y.year, y.trades]));
  const pointsIn = new Map();
  for (const p of curve) pointsIn.set(+p.t.slice(0, 4), (pointsIn.get(+p.t.slice(0, 4)) ?? 0) + 1);
  let before = 0;
  let seen = 0;
  let year = +curve[0].t.slice(0, 4);
  return curve.map((p) => {
    const y = +p.t.slice(0, 4);
    if (y !== year) {
      before += byYear.get(year) ?? 0;
      year = y;
      seen = 0;
    }
    seen++;
    return before + Math.round(((byYear.get(y) ?? 0) * seen) / pointsIn.get(y));
  });
}

function figureList(f) {
  return [
    ['Net profit', f['Total Net Profit']],
    ['Profit factor', f['Profit Factor']],
    ['Total trades', f['Total Trades']],
    ['Max equity DD rel.', f['Equity Drawdown Relative']?.split(' (')[0]],
  ];
}

export function createTester(canvas, data) {
  const g = canvas.getContext('2d');
  const { curve, deposit } = data;
  const n = curve.length;
  const t0 = day(curve[0].t);
  const span = day(curve[n - 1].t) - t0;
  const xs = curve.map((p) => CHART.l + ((day(p.t) - t0) / span) * (CHART.r - CHART.l));
  const trades = tradeCounts(curve, data.years);
  const years = [];
  for (let y = new Date(t0 - 1).getUTCFullYear() + 1; y <= +curve[n - 1].t.slice(0, 4); y++) years.push([y, CHART.l + ((Date.UTC(y, 0, 1) - t0) / span) * (CHART.r - CHART.l)]);
  const header = `${data.expert} · ${data.symbol} ${data.timeframe} · ${data.from} → ${data.to}`;
  const figures = figureList(data.figures);
  const state = { phase: 'run', progress: 0, balance: curve[0].b, date: curve[0].t, trades: 0, last: curve[n - 1].b, n };

  let t = 0;
  let raf = 0;
  let prev = 0;
  let lo = 0;
  let hi = 1;
  let runMax = [];
  let runMin = [];
  {
    let mx = -Infinity;
    let mn = Infinity;
    runMax = curve.map((p) => (mx = Math.max(mx, p.b)));
    runMin = curve.map((p) => (mn = Math.min(mn, p.b)));
  }

  function target(i, bal) {
    const top = Math.max(runMax[i], bal);
    const bottom = Math.min(runMin[i], bal, deposit);
    const range = Math.max(top - bottom, deposit * 0.3);
    return [bottom - range * 0.08, top + range * 0.14];
  }

  function draw(snap, dt) {
    const p = Math.min(1, t / RUN);
    const f = p * (n - 1);
    const i = Math.floor(f);
    const frac = f - i;
    const bal = i + 1 < n ? curve[i].b + (curve[i + 1].b - curve[i].b) * frac : curve[n - 1].b;
    const xNow = i + 1 < n ? xs[i] + (xs[i + 1] - xs[i]) * frac : xs[n - 1];
    const [tl, th] = target(i, bal);
    const k = snap ? 1 : 1 - Math.exp(-dt * 9);
    lo += (tl - lo) * k;
    hi += (th - hi) * k;
    const hold = t >= RUN;
    Object.assign(state, { phase: hold ? 'hold' : 'run', progress: p, balance: bal, date: curve[i].t, trades: trades[i] });

    const Y = (v) => CHART.b - ((v - lo) / (hi - lo)) * (CHART.b - CHART.t);
    g.fillStyle = C.bg;
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';

    g.font = `400 21px ${MONO}`;
    g.fillStyle = C.muted;
    g.textAlign = 'left';
    g.fillText(header, PAD, 62);
    g.textAlign = 'right';
    g.fillStyle = hold ? C.text : C.red;
    g.fillText(hold ? 'TEST COMPLETE 100%' : `TESTING… ${Math.floor(p * 100)}%`, W - PAD, 62);
    g.fillStyle = C.axis;
    g.fillRect(PAD, 80, W - PAD * 2, 2);
    g.fillStyle = hold ? C.text : C.red;
    g.fillRect(PAD, 80, (W - PAD * 2) * p, 2);

    g.textAlign = 'left';
    g.fillStyle = C.text;
    g.font = `900 66px ${DOT}`;
    g.fillText(money(bal), PAD - 4, 160);
    const bw = g.measureText(money(bal)).width;
    g.font = `400 19px ${MONO}`;
    g.fillStyle = C.muted;
    g.fillText(`${data.currency} BALANCE`, PAD + bw + 14, 158);
    g.textAlign = 'right';
    g.fillStyle = C.text;
    g.fillText(state.date, W - PAD, 128);
    g.fillStyle = C.muted;
    g.fillText(`${trades[i].toLocaleString('en-US')} trades`, W - PAD, 158);

    const step = niceStep((hi - lo) / 4);
    g.font = `400 17px ${MONO}`;
    g.textAlign = 'left';
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      const y = Math.round(Y(v)) + 0.5;
      g.fillStyle = C.grid;
      g.fillRect(CHART.l, y, CHART.r - CHART.l, 1);
      g.fillStyle = C.muted;
      g.fillText(axisLabel(v, step), CHART.r + 14, y + 6);
    }
    g.textAlign = 'center';
    for (const [yr, x] of years) {
      g.fillStyle = C.grid;
      g.fillRect(Math.round(x) + 0.5, CHART.t, 1, CHART.b - CHART.t);
      g.fillStyle = C.muted;
      g.fillText(String(yr), x, CHART.b + 28);
    }
    g.fillStyle = C.axis;
    g.fillRect(CHART.l, CHART.b, CHART.r - CHART.l, 1);

    g.save();
    g.setLineDash([4, 6]);
    g.strokeStyle = 'rgba(237,237,237,0.28)';
    g.beginPath();
    g.moveTo(CHART.l, Y(deposit));
    g.lineTo(CHART.r, Y(deposit));
    g.stroke();
    g.restore();

    g.save();
    g.beginPath();
    g.rect(CHART.l, CHART.t - 10, CHART.r - CHART.l + 10, CHART.b - CHART.t + 10);
    g.clip();
    g.beginPath();
    g.moveTo(xs[0], Y(curve[0].b));
    for (let j = 1; j <= i; j++) g.lineTo(xs[j], Y(curve[j].b));
    g.lineTo(xNow, Y(bal));
    const yNow = Math.max(CHART.t, Y(bal));
    g.lineJoin = 'round';
    g.lineWidth = 2.5;
    g.strokeStyle = C.text;
    g.stroke();
    g.lineTo(xNow, CHART.b);
    g.lineTo(xs[0], CHART.b);
    g.closePath();
    const fill = g.createLinearGradient(0, CHART.t, 0, CHART.b);
    fill.addColorStop(0, 'rgba(237,237,237,0.13)');
    fill.addColorStop(1, 'rgba(237,237,237,0)');
    g.fillStyle = fill;
    g.fill();

    g.fillStyle = C.red;
    g.fillRect(Math.round(xNow), CHART.t - 8, 1, CHART.b - CHART.t + 8);
    g.beginPath();
    g.arc(xNow, yNow, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,81,75,0.22)';
    g.beginPath();
    g.arc(xNow, yNow, 15, 0, Math.PI * 2);
    g.fill();
    g.restore();

    if (hold) {
      const a = Math.min(1, (t - RUN) / 0.35);
      g.globalAlpha = a;
      g.textAlign = 'left';
      let x = CHART.l + 40;
      const cols = figures.map(([label, value = '–']) => {
        g.font = `400 16px ${MONO}`;
        const lw = g.measureText(label.toUpperCase()).width;
        g.font = `900 38px ${DOT}`;
        const col = { x, label: label.toUpperCase(), value };
        x += Math.max(lw, g.measureText(value).width) + 40;
        return col;
      });
      const boxW = x - CHART.l - 32;
      g.fillStyle = 'rgba(11,11,11,0.92)';
      g.fillRect(CHART.l + 16, CHART.t + 12, boxW, 108);
      g.strokeStyle = C.axis;
      g.lineWidth = 1;
      g.strokeRect(CHART.l + 16.5, CHART.t + 12.5, boxW - 1, 107);
      cols.forEach((c, j) => {
        g.font = `400 16px ${MONO}`;
        g.fillStyle = C.muted;
        g.fillText(c.label, c.x, CHART.t + 46);
        g.font = `900 38px ${DOT}`;
        g.fillStyle = j === 0 ? C.red : C.text;
        g.fillText(c.value, c.x, CHART.t + 98);
      });
      g.globalAlpha = 1;
    }

    g.font = `400 16px ${MONO}`;
    g.textAlign = 'left';
    g.fillStyle = C.muted;
    g.fillText('Strategy Tester replay of the real MT5 report. Backtests are not a promise of future results.', PAD, H - 26);
    canvas.frameId = (canvas.frameId ?? 0) + 1;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, Math.max(0, (now - prev) / 1000));
    prev = now;
    t += dt;
    let snap = false;
    if (t >= RUN + HOLD) {
      t = 0;
      snap = true;
    }
    draw(snap, dt);
  }

  const fonts = Promise.all([document.fonts.load(`900 66px ${DOT}`), document.fonts.load(`400 21px ${MONO}`)]).catch(() => {});
  const api = {
    state,
    run() {
      if (raf) return;
      prev = performance.now();
      raf = requestAnimationFrame(loop);
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    restart() {
      t = 0;
      draw(true, 0);
    },
    showFinal() {
      t = RUN + HOLD * 0.5;
      draw(true, 0);
      fonts.then(() => draw(true, 0));
    },
  };
  return api;
}

export async function mountTester(canvas) {
  const data = await fetch(canvas.dataset.src).then((r) => {
    if (!r.ok) throw new Error(`${canvas.dataset.src}: HTTP ${r.status}`);
    return r.json();
  });
  const tester = createTester(canvas, data);
  window.__tester = { ...window.__tester, [canvas.dataset.slug]: tester };
  return tester;
}
