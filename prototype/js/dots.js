import * as THREE from '../vendor/three@0.170.0/three.custom.min.js';

THREE.ColorManagement.enabled = false;

const INK = [0.929, 0.929, 0.929];
const RED = [1, 0.318, 0.294];
const FOV = 35;
const CAM_Z = 10;
const K = 26;
const DAMP = 7;

const dotVert = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
uniform float uScale;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uScale * aSize / -mv.z;
  gl_Position = projectionMatrix * mv;
  vColor = aColor;
}`;

const dotFrag = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vColor, smoothstep(0.5, 0.3, d));
}`;

const postVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const postFrag = /* glsl */ `
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime, uGlitch, uWarp, uWhite;
varying vec2 vUv;
float hash(float n) { return fract(sin(n) * 43758.5453); }
vec2 barrel(vec2 uv, float k) {
  vec2 c = uv * 2.0 - 1.0;
  c *= 1.0 + k * dot(c, c);
  return c * 0.5 + 0.5;
}
void main() {
  vec2 uv = barrel(vUv, 0.045 + uWarp * 0.22);
  float row = floor(uv.y * 48.0);
  float tear = step(0.82, hash(row + floor(uTime * 24.0)));
  uv.x += uGlitch * tear * (hash(row * 7.0 + floor(uTime * 30.0)) - 0.5) * 0.08;
  float ca = uGlitch * 0.005 + uWarp * 0.0025;
  vec3 col = vec3(
    texture2D(tScene, uv + vec2(ca, 0.0)).r,
    texture2D(tScene, uv).g,
    texture2D(tScene, uv - vec2(ca, 0.0)).b
  );
  vec2 g = uv * vec2(uRes.x / uRes.y, 1.0) * 12.0;
  vec2 gd = abs(fract(g) - 0.5) / fwidth(g);
  float grid = 1.0 - clamp(min(gd.x, gd.y) - 0.5, 0.0, 1.0);
  col += vec3(0.055) * grid * (1.0 - uWarp);
  col *= 0.9 + 0.1 * sin(gl_FragCoord.y * 2.0944);
  vec2 edge = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  col *= edge.x * edge.y;
  col *= smoothstep(1.25, 0.35, length(vUv - 0.5) * 1.6);
  col = mix(col, vec3(0.949, 0.949, 0.933), uWhite);
  gl_FragColor = vec4(col, 1.0);
}`;

function sampleText(lines, w, h, target) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  const font = (s) => `900 ${s}px Archivo, Arial, sans-serif`;
  g.font = font(100);
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  const lineH = 0.9;
  const size = Math.min((100 * w * 0.84) / widest, (h * 0.6) / (lines.length * lineH));
  g.font = font(size);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  const y0 = h * 0.47 - ((lines.length - 1) * size * lineH) / 2;
  lines.forEach((l, i) => g.fillText(l, w / 2, y0 + i * size * lineH));
  const data = g.getImageData(0, 0, w, h).data;
  let filled = 0;
  for (let i = 3; i < data.length; i += 16) if (data[i] > 128) filled++;
  const step = Math.max(3, Math.sqrt((filled * 4) / target));
  const pts = [];
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      if (data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 128) pts.push(x, y);
    }
  }
  return { pts, step };
}

export async function createDotField(canvas, opts) {
  const { lines, target = 2300, ambient = 900, glitchEvery = 8, whiteOut = false, reduced = false } = opts;
  await document.fonts.load('900 100px Archivo');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x0a0a0a, 1);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.z = CAM_Z;
  const scene = new THREE.Scene();
  const rt = new THREE.WebGLRenderTarget(1, 1);
  const post = new THREE.ShaderMaterial({
    vertexShader: postVert,
    fragmentShader: postFrag,
    uniforms: {
      tScene: { value: rt.texture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uGlitch: { value: 0 },
      uWarp: { value: 0 },
      uWhite: { value: 0 },
    },
  });
  const postScene = new THREE.Scene();
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const dotMat = new THREE.ShaderMaterial({
    vertexShader: dotVert,
    fragmentShader: dotFrag,
    uniforms: { uScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
  });
  const streakMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false });

  let s = null;
  let points = null;
  let streaks = null;
  let warp = 0;
  let assembleAt = Infinity;
  let nextGlitch = Infinity;
  let glitchEnd = 0;
  let clock = 0;
  let last = 0;
  let raf = 0;
  let visible = true;
  const mouse = { x: 1e3, y: 1e3 };

  function build() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    rt.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
    post.uniforms.uRes.value.set(w * dpr, h * dpr);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const visH = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const wpp = visH / h;
    const halfW = (w * wpp) / 2;
    const halfH = visH / 2;

    const { pts, step } = sampleText(lines(w / h), w, h, target);
    const nText = pts.length / 2;
    const n = nText + ambient;
    dotMat.uniforms.uScale.value = step * 0.72 * dpr * CAM_Z;

    const f = () => new Float32Array(n);
    const next = { n, nText, halfW, halfH, wpp, w, h };
    for (const k of ['hx', 'hy', 'sx', 'sy', 'sz', 'px', 'py', 'pz', 'vx', 'vy', 'vz', 'formAt', 'seed', 'jx', 'jy', 'jUntil']) next[k] = f();
    for (let i = 0; i < n; i++) {
      const text = i < nText;
      next.hx[i] = text ? (pts[i * 2] - w / 2) * wpp : 0;
      next.hy[i] = text ? -(pts[i * 2 + 1] - h / 2) * wpp : 0;
      next.sx[i] = (Math.random() * 2 - 1) * halfW * 1.25;
      next.sy[i] = (Math.random() * 2 - 1) * halfH * 1.25;
      next.sz[i] = text ? Math.random() * 4 - 2.5 : Math.random() * 6 - 5;
      next.seed[i] = Math.random();
      next.formAt[i] = text ? (next.hx[i] / halfW + 1) * 0.45 + Math.random() * 0.55 : Infinity;
      const formed = text && (reduced || (s && clock >= assembleAt + next.formAt[i]));
      next.px[i] = formed ? next.hx[i] : next.sx[i];
      next.py[i] = formed ? next.hy[i] : next.sy[i];
      next.pz[i] = formed ? 0 : next.sz[i];
    }

    const color = new Float32Array(n * 3);
    const size = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const red = i < nText ? Math.random() < 0.05 : Math.random() < 0.08;
      color.set(red ? RED : INK.map((c) => c * (i < nText ? 1 : 0.45)), i * 3);
      size[i] = i < nText ? 1 : 0.45 + Math.random() * 0.4;
    }

    if (points) {
      scene.remove(points, streaks);
      points.geometry.dispose();
      streaks.geometry.dispose();
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    pg.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    pg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    points = new THREE.Points(pg, dotMat);
    points.frustumCulled = false;

    const sg = new THREE.BufferGeometry();
    const sColor = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) sColor.set([...color.subarray(i * 3, i * 3 + 3), 0, 0, 0], i * 6);
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('color', new THREE.BufferAttribute(sColor, 3));
    streaks = new THREE.LineSegments(sg, streakMat);
    streaks.frustumCulled = false;
    scene.add(streaks, points);
    s = next;
  }

  function glitch() {
    const t = clock;
    post.uniforms.uGlitch.value = 1;
    glitchEnd = t + 0.32;
    const bands = Array.from({ length: 3 }, () => (Math.random() * 2 - 1) * s.halfH * 0.5);
    for (let i = 0; i < s.nText; i++) {
      const inBand = bands.some((b) => Math.abs(s.hy[i] - b) < s.halfH * 0.06);
      if (inBand) {
        s.jx[i] = (Math.random() - 0.5) * 1.4;
        s.jy[i] = 0;
        s.jUntil[i] = t + 0.18;
      } else if (Math.random() < 0.35) {
        s.jx[i] = (Math.random() - 0.5) * 3;
        s.jy[i] = (Math.random() - 0.5) * 2;
        s.jUntil[i] = t + 0.25 + Math.random() * 0.5;
      }
    }
    nextGlitch = t + glitchEvery * (0.85 + Math.random() * 0.3);
  }

  function simulate(dt) {
    const t = clock;
    const since = t - assembleAt;
    const mr = 0.55;
    for (let i = 0; i < s.n; i++) {
      let tx;
      let ty;
      let tz;
      if (reduced || (i < s.nText && since >= s.formAt[i])) {
        tx = s.hx[i];
        ty = s.hy[i];
        tz = 0;
        if (t < s.jUntil[i]) {
          tx += s.jx[i];
          ty += s.jy[i];
        }
      } else {
        const ph = s.seed[i] * 6.283;
        tx = s.sx[i] + Math.sin(t * 0.3 + ph) * 0.35;
        ty = s.sy[i] + Math.cos(t * 0.26 + ph * 1.7) * 0.35;
        tz = s.sz[i] + Math.sin(t * 0.2 + ph * 2.3) * 0.5;
      }
      let ax = (tx - s.px[i]) * K - s.vx[i] * DAMP;
      let ay = (ty - s.py[i]) * K - s.vy[i] * DAMP;
      const az = (tz - s.pz[i]) * K - s.vz[i] * DAMP;
      const dx = s.px[i] - mouse.x;
      const dy = s.py[i] - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < mr * mr && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = (1 - d / mr) ** 2 * 300;
        ax += (dx / d) * push;
        ay += (dy / d) * push;
      }
      s.vx[i] += ax * dt;
      s.vy[i] += ay * dt;
      s.vz[i] += az * dt;
      s.px[i] += s.vx[i] * dt;
      s.py[i] += s.vy[i] * dt;
      s.pz[i] += s.vz[i] * dt;
    }
  }

  function project(i, w, out, o) {
    const k = 1 + w * w * (2 + s.seed[i] * 5);
    out[o] = s.px[i] * k;
    out[o + 1] = s.py[i] * k;
    out[o + 2] = s.pz[i] + w * w * (9 + s.seed[i] * 9);
  }

  function draw() {
    const pos = points.geometry.attributes.position.array;
    for (let i = 0; i < s.n; i++) project(i, warp, pos, i * 3);
    points.geometry.attributes.position.needsUpdate = true;
    streaks.visible = warp > 0.002;
    if (streaks.visible) {
      const sp = streaks.geometry.attributes.position.array;
      const tail = Math.max(0, warp - 0.09);
      for (let i = 0; i < s.n; i++) {
        project(i, warp, sp, i * 6);
        project(i, tail, sp, i * 6 + 3);
      }
      streaks.geometry.attributes.position.needsUpdate = true;
    }
    post.uniforms.uWarp.value = warp;
    post.uniforms.uWhite.value = whiteOut ? THREE.MathUtils.smoothstep(warp, 0.72, 0.98) : 0;
    post.uniforms.uTime.value = clock;
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    clock += dt;
    if (clock >= nextGlitch) glitch();
    if (clock > glitchEnd) post.uniforms.uGlitch.value = 0;
    simulate(dt);
    draw();
  }

  function start() {
    if (raf || reduced || !visible) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  build();
  if (reduced) draw();
  else start();

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) start();
    else stop();
  }).observe(canvas);

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      build();
      if (reduced) draw();
    }, 150);
  });

  if (!reduced) {
    const toWorld = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width - 0.5) * 2 * s.halfW;
      mouse.y = -((e.clientY - r.top) / r.height - 0.5) * 2 * s.halfH;
    };
    window.addEventListener('pointermove', toWorld, { passive: true });
    window.addEventListener('pointerdown', toWorld, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      mouse.x = mouse.y = 1e3;
    });
  }

  return {
    get count() {
      return s.n;
    },
    assemble() {
      assembleAt = clock;
      nextGlitch = clock + 2.4 + glitchEvery * 0.6;
      return new Promise((r) => setTimeout(r, reduced ? 0 : 2200));
    },
    setWarp(w) {
      if (reduced) return;
      warp = w;
    },
  };
}
