import { QUESTIONS } from './coding-survival-questions.js';

const W = 192;
const H = 108;
const FLOOR = 84;
const STRIP = 96;
const DESK_X = 68;
const DOOR_X = 176;
const MAX_THREAT = 5;
const TYPE_RATE = 34;
const SPAWN_EVERY = 6;
const WALK = 5;
const KNOCK = 50;

const C = {
  wall: '#121212',
  brick: '#191919',
  floor: '#1c1c1c',
  edge: '#2e2e2e',
  grey: '#3a3a3a',
  grey2: '#5a5a5a',
  muted: '#8c8c8c',
  white: '#ededed',
  red: '#ff514b',
  redDim: '#5a1d1b',
  green: '#39ff88',
  greenDim: '#124a2b',
  bone: '#e8dcc0',
  amber: '#ffb000',
};

// 3x5 pixel font, rows top to bottom.
const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111',
  2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110',
  6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
  ':': '000010000010000', '>': '100010001010100', '.': '000000000000010', '-': '000000111000000',
  '+': '000010111010000', '!': '010010010000010', '?': '110001010000010', '/': '001001010100100',
};

const textWidth = (str, k = 1) => str.length * 4 * k - k;

function text(g, str, x, y, color, k = 1) {
  g.fillStyle = color;
  [...str.toUpperCase()].forEach((ch, i) => {
    const glyph = FONT[ch];
    if (!glyph) return;
    for (let p = 0; p < 15; p++) {
      if (glyph[p] === '1') g.fillRect(x + (i * 4 + (p % 3)) * k, y + Math.floor(p / 3) * k, k, k);
    }
  });
}

const centred = (g, str, y, color, k = 1) => text(g, str, Math.round((W - textWidth(str, k)) / 2), y, color, k);

function seeded(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function shuffled(n, rng) {
  const out = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function fresh(seconds, rng) {
  return {
    t: 0,
    left: seconds,
    phase: 'typing',
    threat: 0,
    score: 0,
    qn: 1,
    q: null,
    order: shuffled(QUESTIONS.length, rng),
    cmd: '> generateQuestion 1',
    typed: 0,
    wait: 0,
    pick: -1,
    lastRight: false,
    spawn: 0.6,
    skels: [],
    bits: [],
    zap: null,
    shake: 0,
    flash: 0,
    flashColor: C.white,
    endWait: 0,
  };
}

function drawRoom(g, s) {
  g.fillStyle = C.wall;
  g.fillRect(0, 0, W, FLOOR);
  g.fillStyle = C.brick;
  for (let r = 0; r * 6 < FLOOR; r++) {
    g.fillRect(0, r * 6 + 5, W, 1);
    for (let x = (r % 2) * 7; x < W; x += 14) g.fillRect(x, r * 6, 1, 5);
  }
  // Doorway the skeletons come through.
  g.fillStyle = C.grey;
  g.fillRect(DOOR_X - 2, 40, 18, 44);
  g.fillStyle = '#050505';
  g.fillRect(DOOR_X, 42, 14, 42);
  // Lamp over the desk.
  g.fillStyle = C.grey;
  g.fillRect(29, 0, 1, 12);
  g.fillRect(25, 12, 9, 3);
  g.fillStyle = 'rgb(255 176 0 / 0.06)';
  g.beginPath();
  g.moveTo(25, 15);
  g.lineTo(34, 15);
  g.lineTo(54, 66);
  g.lineTo(4, 66);
  g.fill();
  g.fillStyle = C.amber;
  g.fillRect(28, 15, 3, 1);
  // Floor.
  g.fillStyle = C.floor;
  g.fillRect(0, FLOOR, W, STRIP - FLOOR);
  g.fillStyle = C.edge;
  g.fillRect(0, FLOOR, W, 1);
  g.fillStyle = '#161616';
  for (let x = 10; x < W; x += 22) g.fillRect(x, FLOOR + 1, 1, STRIP - FLOOR - 1);
  drawDesk(g, s);
  drawCoil(g, s);
}

function drawDesk(g, s) {
  const glow = s.phase === 'typing' || s.phase === 'submit' ? 0.16 : 0.1;
  g.fillStyle = `rgb(57 255 136 / ${glow})`;
  g.fillRect(8, 43, 28, 24);
  g.fillStyle = C.grey;
  g.fillRect(4, 66, 48, 3);
  g.fillRect(6, 69, 2, FLOOR - 69);
  g.fillRect(48, 69, 2, FLOOR - 69);
  // Monitor.
  g.fillStyle = C.grey2;
  g.fillRect(12, 47, 20, 16);
  g.fillRect(21, 63, 2, 3);
  g.fillStyle = '#04140b';
  g.fillRect(13, 48, 18, 14);
  g.fillStyle = C.greenDim;
  for (let i = 0; i < 4; i++) g.fillRect(14, 49 + i * 3, 4 + ((i * 7 + s.qn * 3) % 12), 1);
  if (Math.floor(s.t * 2.5) % 2 === 0) {
    g.fillStyle = C.green;
    g.fillRect(14 + ((s.qn * 5) % 10), 58, 2, 2);
  }
  g.fillStyle = C.grey2;
  g.fillRect(30, 65, 7, 1);
  // Player on a stool, hood up, typing.
  g.fillStyle = C.grey;
  g.fillRect(39, 71, 9, 2);
  g.fillRect(43, 73, 1, FLOOR - 73);
  g.fillStyle = '#262626';
  g.fillRect(35, 67, 8, 3);
  g.fillRect(35, 70, 2, FLOOR - 70);
  g.fillStyle = C.red;
  g.fillRect(40, 55, 6, 13);
  g.fillRect(40, 48, 6, 7);
  const tap = Math.floor(s.t * 8) % 2;
  g.fillRect(35, 58 + tap, 5, 2);
  g.fillStyle = C.bone;
  g.fillRect(39, 50, 2, 4);
  g.fillRect(34, 58 + tap, 1, 2);
  g.fillStyle = '#0a0a0a';
  g.fillRect(39, 51, 1, 1);
}

function drawCoil(g, s) {
  g.fillStyle = C.grey;
  g.fillRect(57, FLOOR - 3, 12, 3);
  g.fillStyle = C.grey2;
  g.fillRect(62, 61, 2, FLOOR - 64);
  g.fillStyle = s.threat >= 4 ? C.redDim : '#7a5400';
  for (let y = 66; y < 80; y += 3) g.fillRect(60, y, 6, 1);
  g.fillStyle = s.threat >= 4 ? C.red : C.amber;
  g.fillRect(60, 56, 6, 5);
  g.fillStyle = C.white;
  g.fillRect(62, 57, 2, 2);
}

function drawSkeleton(g, sk, t) {
  const x = Math.round(sk.x);
  const f = Math.floor(t * 6 + sk.step * 2) % 2;
  const y = FLOOR - f;
  g.fillStyle = C.bone;
  g.fillRect(x + 2, y - 16, 5, 4);
  g.fillRect(x + 3, y - 12, 3, 1);
  g.fillRect(x + 4, y - 11, 1, 7);
  g.fillRect(x + 3, y - 10, 4, 1);
  g.fillRect(x + 3, y - 8, 4, 1);
  g.fillRect(x, y - 10 + f, 4, 1);
  g.fillRect(x + 3, y - 5, 4, 1);
  g.fillRect(x + 3 - f, y - 4, 1, 4 + f);
  g.fillRect(x + 6 + f, y - 4, 1, 4 + f);
  g.fillStyle = C.red;
  g.fillRect(x + 3, y - 15, 1, 1);
}

function drawZap(g, z, rng) {
  const pts = [[63, 57]];
  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    pts.push([63 + (z.x - 63) * k, 57 + (z.y - 57) * k + (rng() - 0.5) * 8]);
  }
  pts.push([z.x, z.y]);
  for (const [color, dy] of [[C.amber, 1], [C.white, 0]]) {
    g.strokeStyle = color;
    g.lineWidth = 1;
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(px, py + dy) : g.moveTo(px, py + dy)));
    g.stroke();
  }
}

function drawHud(g, s, reduced) {
  text(g, 'THREAT', 4, 4, C.white);
  for (let i = 0; i < MAX_THREAT; i++) {
    g.fillStyle = i < s.threat ? C.red : C.grey;
    g.fillRect(4 + i * 6, 11, 5, 3);
  }
  text(g, 'SCORE', 4, 18, C.muted);
  text(g, String(s.score).padStart(4, '0'), 26, 18, C.white);
  const secs = String(Math.max(0, Math.ceil(s.left)));
  const urgent = s.left <= 10;
  const hide = urgent && !reduced && Math.floor(s.t * 4) % 2 === 1 && !isEnded(s);
  if (!hide) text(g, secs, W - 4 - textWidth(secs, 3), 4, urgent ? C.red : C.white, 3);
  text(g, 'ESCAPE IN', W - 4 - textWidth('ESCAPE IN'), 22, C.muted);
}

function drawStrip(g, s) {
  g.fillStyle = '#050505';
  g.fillRect(0, STRIP, W, H - STRIP);
  g.fillStyle = C.greenDim;
  g.fillRect(0, STRIP, W, 1);
  const line =
    s.phase === 'question' && s.q ? `Q${s.qn} ${s.q.topic}: 1 2 OR 3?` : s.cmd.slice(0, Math.floor(s.typed));
  text(g, line, 4, STRIP + 4, C.green);
  if (Math.floor(s.t * 2) % 2 === 0) {
    g.fillStyle = C.green;
    g.fillRect(4 + textWidth(line) + 2, STRIP + 4, 3, 5);
  }
}

const isEnded = (s) => s.phase === 'won' || s.phase === 'lost';

function drawEnd(g, s, mode) {
  g.fillStyle = 'rgb(0 0 0 / 0.74)';
  g.fillRect(0, 0, W, H);
  const won = s.phase === 'won';
  centred(g, won ? 'YOU ESCAPED' : 'GAME OVER', 30, won ? C.green : C.red, 2);
  centred(g, `SCORE ${String(s.score).padStart(4, '0')}`, 50, C.white);
  if (!won) centred(g, 'A SKELETON REACHED THE DESK', 58, C.muted);
  centred(g, mode === 'play' ? 'PRESS R OR CLICK TO RETRY' : 'CLICK TO PLAY', 70, C.bone);
}

function drawAttract(g, s, reduced) {
  const title = 'CODING SURVIVAL';
  const bw = textWidth(title) + 12;
  const bx = Math.round((W - bw) / 2);
  g.fillStyle = '#050505';
  g.fillRect(bx, 31, bw, 20);
  g.fillStyle = C.red;
  g.fillRect(bx, 31, bw, 1);
  centred(g, title, 35, C.red);
  if (reduced || Math.floor(s.t * 1.6) % 2 === 0) centred(g, 'CLICK TO PLAY', 43, C.white);
}

export function createGame(canvas, { mode = 'play', reduced = false, seconds = 60, on = () => {} } = {}) {
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const rng = seeded(mode === 'attract' ? 7 : Date.now());
  let s = fresh(seconds, rng);
  let raf = 0;
  let last = 0;

  const emit = (type) => on(type, s);
  const speed = () => WALK * (1 + 0.25 * s.threat);

  function nextQuestion() {
    s.qn += 1;
    s.cmd = `> generateQuestion ${s.qn}`;
    s.typed = 0;
    s.phase = 'typing';
  }

  function resolve() {
    const right = s.pick === s.q.correct;
    s.lastRight = right;
    if (right) {
      s.score += 100;
      s.threat = Math.max(0, s.threat - 1);
      const target = s.skels.reduce((a, b) => (!a || b.x < a.x ? b : a), null);
      s.zap = { x: target ? target.x + 4 : 120, y: target ? FLOOR - 10 : 40, life: 0.3 };
      if (target) {
        s.skels = s.skels.filter((k) => k !== target);
        for (let i = 0; i < 7; i++) {
          s.bits.push({ x: target.x + 2 + rng() * 4, y: FLOOR - 4 - rng() * 12, vx: rng() * 60 - 15, vy: -30 - rng() * 40, life: 2.5 });
        }
        s.skels.forEach((k) => (k.kb = KNOCK));
      }
      s.flash = 0.18;
      s.flashColor = C.white;
      s.shake = 0.12;
    } else {
      s.threat = Math.min(MAX_THREAT, s.threat + 1);
      s.flash = 0.22;
      s.flashColor = C.red;
      s.shake = 0.25;
    }
    s.phase = 'feedback';
    s.wait = 1.1;
    emit('result');
  }

  function update(dt) {
    s.t += dt;
    s.flash = Math.max(0, s.flash - dt);
    s.shake = Math.max(0, s.shake - dt);
    if (s.zap) s.zap = s.zap.life > dt ? { ...s.zap, life: s.zap.life - dt } : null;
    for (const b of s.bits) {
      b.vy += 160 * dt;
      b.x += b.vx * dt;
      b.y = Math.min(FLOOR - 1, b.y + b.vy * dt);
      if (b.y >= FLOOR - 1) b.vx *= 0.8;
      b.life -= dt;
    }
    s.bits = s.bits.filter((b) => b.life > 0);

    if (isEnded(s)) {
      s.endWait += dt;
      if (mode === 'attract' && s.endWait > 3.5) restart();
      return;
    }

    s.left -= dt;
    s.spawn -= dt;
    if (s.spawn <= 0) {
      s.skels.push({ x: DOOR_X + 3, step: rng(), kb: 0 });
      s.spawn = SPAWN_EVERY * (1 - 0.12 * s.threat);
    }
    for (const k of s.skels) {
      k.x += (k.kb - speed()) * dt;
      k.kb = Math.max(0, k.kb - 60 * dt);
    }

    if (s.phase === 'typing' || s.phase === 'submit') {
      s.typed = Math.min(s.cmd.length, s.typed + TYPE_RATE * dt);
      if (s.typed >= s.cmd.length) {
        if (s.phase === 'submit') resolve();
        else {
          s.q = QUESTIONS[s.order[(s.qn - 1) % QUESTIONS.length]];
          s.phase = 'question';
          s.wait = 2.2;
          emit('question');
        }
      }
    } else if (s.phase === 'question' && mode === 'attract') {
      s.wait -= dt;
      if (s.wait <= 0) answer(rng() < 0.8 ? s.q.correct : (s.q.correct + 1) % 3);
    } else if (s.phase === 'feedback') {
      s.wait -= dt;
      if (s.wait <= 0) nextQuestion();
    }

    if (s.skels.some((k) => k.x <= DESK_X)) {
      s.phase = 'lost';
      s.shake = 0.4;
      emit('end');
    } else if (s.left <= 0) {
      s.left = 0;
      s.phase = 'won';
      emit('end');
    }
  }

  function draw() {
    g.save();
    if (s.shake > 0 && !reduced) g.translate(Math.round((rng() - 0.5) * 3), Math.round((rng() - 0.5) * 2));
    drawRoom(g, s);
    for (const k of s.skels) drawSkeleton(g, k, s.t);
    g.fillStyle = C.bone;
    for (const b of s.bits) g.fillRect(Math.round(b.x), Math.round(b.y), 2, 1);
    if (s.zap) drawZap(g, s.zap, rng);
    g.restore();
    drawHud(g, s, reduced);
    drawStrip(g, s);
    if (s.flash > 0 && !reduced) {
      g.globalAlpha = Math.min(0.35, s.flash * 1.6);
      g.fillStyle = s.flashColor;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    if (isEnded(s)) drawEnd(g, s, mode);
    else if (mode === 'attract') drawAttract(g, s, reduced);
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    update(dt);
    draw();
    emit('tick');
  }

  function answer(i) {
    if (s.phase !== 'question' || !(i >= 0 && i < 3)) return;
    s.pick = i;
    s.cmd = `> submitAnswer ${s.qn}`;
    s.typed = 0;
    s.phase = 'submit';
  }

  function restart() {
    s = fresh(seconds, rng);
    emit('start');
    draw();
  }

  draw();
  return {
    get state() {
      return s;
    },
    answer,
    restart,
    ended: () => isEnded(s),
    run() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    advance(seconds) {
      for (let i = 0; i < seconds * 60; i++) update(1 / 60);
      draw();
    },
  };
}
