import * as THREE from '../vendor/three@0.170.0/three.custom.min.js';
import { offsetIn } from './gallery-phone.js';

THREE.ColorManagement.enabled = false;

const CAM_Z = 800;
const PHONE_PAD = 100;

const vert = /* glsl */ `
uniform vec2 uSize;
uniform float uVel, uSway, uCurl;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.xy *= uSize;
  float nx = uv.x * 2.0 - 1.0;
  float ny = uv.y * 2.0 - 1.0;
  p.z -= uVel * (1.0 - ny * ny) * 0.22 * uSize.y;
  p.y += uVel * (1.0 - nx * nx) * 0.06 * uSize.y;
  p.z -= uSway * (1.0 - nx * nx) * 0.28 * uSize.x;
  p.x += uSway * (1.0 - ny * ny) * 0.05 * uSize.x;
  p.z += (uCurl + abs(uVel) + abs(uSway)) * pow(abs(nx), 3.0) * 0.16 * uSize.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const frag = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uAlpha, uImgAspect, uReady, uLens, uContain;
uniform vec3 uBg;
varying vec2 vUv;
vec2 cover(vec2 uv) {
  float a = uSize.x / uSize.y;
  // Contain samples past the picture's edge, where the clamped texture repeats its border.
  vec2 s = (a > uImgAspect) != (uContain > 0.5) ? vec2(1.0, uImgAspect / a) : vec2(a / uImgAspect, 1.0);
  return (uv - 0.5) * s + 0.5;
}
void main() {
  vec2 c = vUv - 0.5;
  vec3 col = texture2D(uTex, cover(0.5 + c * (1.0 - uLens * dot(c, c)))).rgb;
  col = mix(uBg * 0.92, col, uReady);
  gl_FragColor = vec4(col, uAlpha);
}`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Position on the track for a card `d` slots from focus: upcoming cards wait down-right, past ones leave up-left toward the camera.
function pose(d, cw, ch) {
  const x0 = cw * 0.1;
  if (d >= 0) {
    const k = d * (1 + 0.12 * d);
    return { x: x0 + cw * 0.85 * k, y: -ch * 1.25 * k, z: -d * cw * 0.7, rx: -Math.min(d * 0.3, 0.45), ry: Math.min(d * 0.5, 0.8), a: clamp(1 - d * 0.32, 0, 1) };
  }
  return { x: x0 + cw * 1.0 * d, y: -ch * 1.25 * d, z: -d * cw * 0.35, rx: Math.max(d * 0.3, -0.45), ry: Math.max(d * 0.5, -0.8), a: clamp(1 + d * 2, 0, 1) };
}

// HUD callouts, in reveal order (clockwise from top-left). u/v: the leader's anchor on the plate as a fraction of its rect.
const WIDE = [
  { keys: ['tl'], side: 'l', u: 0, v: 0, top: true },
  { keys: ['tr'], side: 'r', u: 1, v: 0, top: true },
  { keys: ['r'], side: 'r', u: 1, v: 0.62 },
  { keys: ['b'], side: 'r', u: 0.84, v: 1 },
  { keys: ['l'], side: 'l', u: 0, v: 0.78 },
];
const NARROW = [
  { keys: ['tl', 'tr', 'l'], side: 'l', u: 0, v: 0.3 },
  { keys: ['r', 'b'], side: 'r', u: 1, v: 0.55 },
];
const DELAYS = [0.26, 0.33, 0.39, 0.44, 0.48];
const FLOAT = [
  { f: 12, T: 3.2 },
  { f: 8, T: 4.4 },
  { f: 5, T: 3.8 },
  { f: 10, T: 4.9 },
  { f: 6, T: 3.5 },
];
const GAP = 48;

// The HUD reuses the card's own copy: index, title, tag, the status line split from its action, then the card's .card__pop extras, regrouped into callouts.
function buildPanel(card) {
  const info = card.querySelector('.card__info');
  const parts = card.querySelector('.card__meta .label').textContent.split(' · ');
  const act = /^(Open|Play) /.test(parts.at(-1)) ? parts.pop() : '';
  const line = (cls, text) => Object.assign(document.createElement('span'), { className: `card__pop ${cls}`, textContent: text });
  const n = card.querySelector('.card__index').textContent;
  const pop = (cls) => info.querySelector(`.card__pop-${cls}`);
  const runs = [...info.querySelectorAll('.card__pop-h')].map((h) => {
    const items = [];
    for (let el = h.nextElementSibling; el?.classList.contains('card__pop-li'); el = el.nextElementSibling) items.push(el);
    return [h, items];
  });
  const groups = {};
  const group = (key, ...els) => {
    groups[key] ??= Object.assign(document.createElement('span'), { className: `hud__c hud__c--${key}` });
    groups[key].append(...els.filter(Boolean));
  };
  group('tl', line('card__pop-n', n), info.querySelector('.card__title'), info.querySelector('.card__tag'));
  group('tr', line('card__pop-status', parts.join(' · ')), pop('role'));
  group('l', pop('stack'));
  for (const [h, items] of runs) group(/^(Results|Credit)$/.test(h.textContent) ? 'b' : 'r', h, ...items);
  if (act) group('b', line('card__pop-act', `${act} →`));
  // Keeps the button's accessible name to title and tag.
  Object.values(groups).forEach((g) => g.querySelectorAll('.card__pop').forEach((el) => (el.ariaHidden = 'true')));
  info.replaceChildren(...['tl', 'tr', 'r', 'b', 'l'].map((k) => groups[k]).filter((g) => g?.childElementCount));
  const pair = '<path class="hud__ln" pathLength="1"/><circle class="hud__dot" r="2.5"/>';
  info.insertAdjacentHTML('afterbegin', `<svg class="hud__svg" aria-hidden="true"><path class="hud__brk"/>${pair.repeat(5)}<text class="hud__fig"></text></svg>`);
  const svg = info.firstElementChild;
  svg.lastElementChild.textContent = `FIG. ${n}`;
  return {
    info,
    groups,
    lines: [...svg.querySelectorAll('.hud__ln')],
    dots: [...svg.querySelectorAll('.hud__dot')],
    brk: svg.querySelector('.hud__brk'),
    fig: svg.querySelector('.hud__fig'),
    slots: [],
  };
}

// Leader line: a 45° run off the anchor, then level into the callout's port.
function elbow([ax, ay], [bx, by]) {
  const run = Math.min(Math.abs(bx - ax), Math.abs(by - ay));
  return `M${ax.toFixed(1)} ${ay.toFixed(1)}L${(ax + Math.sign(bx - ax) * run).toFixed(1)} ${by.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`;
}

export function createGallery({ canvas, cards, section, pulls, onFocus = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 10, 4000);
  camera.position.z = CAM_Z;
  const geo = new THREE.PlaneGeometry(1, 1, 32, 32);
  const hoverOk = matchMedia('(hover: hover)').matches;

  const planes = cards.map((card) => {
    const media = card.querySelector('.card__media');
    const img = media.querySelector('img, canvas');
    const live = img.tagName === 'CANVAS';
    const tex = live ? new THREE.CanvasTexture(img) : new THREE.Texture(img);
    if (live) {
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      if (img.classList.contains('card__game')) tex.magFilter = tex.minFilter = THREE.NearestFilter;
    }
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      uniforms: {
        uTex: { value: tex },
        uSize: { value: new THREE.Vector2(1, 1) },
        uVel: { value: 0 },
        uSway: { value: 0 },
        uCurl: { value: 0 },
        uAlpha: { value: 1 },
        uReady: { value: 0 },
        uLens: { value: live ? 0 : 0.18 },
        uContain: { value: 0 },
        uImgAspect: { value: 16 / 9 },
        uBg: { value: new THREE.Vector3(0.949, 0.949, 0.933) },
      },
    });
    const ready = () => {
      // A placeholder is smaller than its box, and three sizes the mip levels from the box.
      if (!live && img.hasAttribute('data-src')) return;
      // Crossing 760 px can swap the <picture> source for one of another size, which needs fresh GPU storage.
      tex.dispose();
      tex.needsUpdate = true;
      renderer.initTexture(tex);
      mat.uniforms.uImgAspect.value = (img.naturalWidth || img.width) / (img.naturalHeight || img.height);
      gsap.to(mat.uniforms.uReady, { value: 1, duration: 0.6, ease: 'expo.out' });
    };
    (live ? Promise.resolve() : img.decode()).then(ready, () => {});
    img.addEventListener('load', ready);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const hud = buildPanel(card);
    const plane = { card, media, img, mesh, mat, tex, live, hud, k: 0.8, seen: -1, fade: 1, hov: 0, pointer: false, key: false, rect: { x: 0, y: 0, w: 1, h: 1 }, override: null };
    const on = (k, v) => () => {
      plane[k] = v;
      syncHover(plane);
    };
    if (hoverOk) {
      card.addEventListener('pointerenter', on('pointer', true));
      card.addEventListener('pointerleave', on('pointer', false));
    }
    card.addEventListener('focusin', (e) => on('key', e.target.matches(':focus-visible'))());
    card.addEventListener('focusout', on('key', false));
    return plane;
  });
  section.classList.add('is-gl');
  // Held by CSS sticky, not ScrollTrigger's pin: a pin re-parents the section, which reloads the radio iframe and can throw mid-move.
  const run = section.parentElement;

  const N = planes.length;
  const ui = {
    n: section.querySelector('[data-track-n]'),
    copy: section.querySelector('[data-track-copy]'),
    title: section.querySelector('[data-track-title]'),
    tag: section.querySelector('[data-track-tag]'),
    fill: section.querySelector('[data-track-bar] b'),
  };
  const dots = planes.map(() => ui.fill.parentElement.appendChild(document.createElement('i')));
  section.querySelector('[data-track-total]').textContent = String(N).padStart(2, '0');

  let vw = 1;
  let vh = 1;
  let cw = 1;
  let ch = 1;
  let track = false;
  let phone = false;
  let st = null;
  let s = 0;
  let focus = -1;
  let sectionTop = 0;

  function measure() {
    vw = canvas.clientWidth || window.innerWidth;
    vh = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(vh / 2 / CAM_Z));
    camera.updateProjectionMatrix();
    cw = Math.min(vw * 0.5, ((vh * 0.54) * 16) / 9);
    ch = (cw * 9) / 16;
    section.style.setProperty('--cw', `${cw}px`);
    section.style.setProperty('--ch', `${ch}px`);
    const sy = window.scrollY;
    sectionTop = section.getBoundingClientRect().top + sy;
    for (const p of planes) {
      if (phone) {
        // Offsets, not the media's own rect: an open info panel transforms it.
        const c = p.card.getBoundingClientRect();
        const o = offsetIn(p.media, p.card);
        p.top = c.top + sy;
        p.rect = { ...o, x: c.left + o.x, y: p.top + o.y };
      } else {
        const r = p.media.getBoundingClientRect();
        p.rect = { x: r.left, y: r.top + sy, w: r.width, h: r.height };
      }
      if (track && p.card.classList.contains('is-hover')) layoutHud(p);
    }
  }

  // Hovered or keyboard-focused plates ease back in depth so the HUD can open; on the track only the focused plate does, and on touch it always does.
  function syncHover(p) {
    const want = (p.pointer || p.key || (track && !hoverOk)) && (!track || (p.card.classList.contains('is-focus') && !view.moving));
    if (want === p.card.classList.contains('is-hover')) return;
    if (want && track) layoutHud(p);
    p.card.classList.toggle('is-hover', want);
    gsap.to(p, { hov: want ? 1 : 0, duration: want ? 0.5 : 0.3, ease: want ? 'expo.out' : 'power2.out', overwrite: true });
  }

  // Places the callouts around the pushed-back plate in section px, shrinking the plate (0.8 down to 0.7) until every callout clears the header, the readout and the plate.
  function layoutHud(p) {
    const sec = section.getBoundingClientRect();
    const top = section.querySelector('.work__head').getBoundingClientRect().bottom - sec.top + 20;
    const bot = section.querySelector('.track').getBoundingClientRect().top - sec.top - 20;
    const spec = vw >= 1200 ? WIDE : NARROW;
    const { groups } = p.hud;
    for (let k = 0.8; ; k -= 0.02) {
      const pw = cw * k;
      const ph = ch * k;
      const px = (vw - pw) / 2;
      const py = (vh - ph) / 2;
      const colW = Math.min(360, px - GAP - 24);
      const colBottom = { l: top - 24, r: top - 24 };
      let fits = colW >= 200 && py >= top;
      const slots = spec
        .map((sp) => ({ ...sp, els: sp.keys.map((key) => groups[key]).filter((g) => g?.isConnected) }))
        .filter((sp) => sp.els.length)
        .map((sp, i) => {
          let h = 0;
          const rows = sp.els.map((el) => {
            el.style.width = `${colW}px`;
            const row = [el, h];
            h += el.offsetHeight;
            return row;
          });
          return { ...sp, ...FLOAT[i], ph: i * 1.9, x: sp.side === 'l' ? px - GAP - colW : px + pw + GAP, w: colW, h, rows };
        });
      // Each callout sits near its anchor but leaves room for the ones still to come below it in its column.
      slots.forEach((sl, i) => {
        const below = slots.slice(i + 1).filter((o) => o.side === sl.side).reduce((sum, o) => sum + o.h + 24, 0);
        sl.y = Math.max(colBottom[sl.side] + 24, sl.top ? 0 : Math.min(py + ph * sl.v - sl.h / 2, bot - sl.h - below));
        colBottom[sl.side] = sl.y + sl.h;
        fits &&= sl.y + sl.h <= bot;
      });
      if (fits || k < 0.701) {
        p.k = k;
        p.hud.slots = slots;
        break;
      }
    }
    p.hud.lines.forEach((l, i) => {
      const s = p.hud.slots[i];
      l.style.display = p.hud.dots[i].style.display = s ? '' : 'none';
      if (!s) return;
      l.style.setProperty('--d', `${DELAYS[i]}s`);
      l.style.setProperty('--k', i);
      s.rows.forEach(([el]) => {
        el.style.setProperty('--d', `${DELAYS[i]}s`);
        el.style.setProperty('--k', i);
      });
    });
  }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  });

  // The info layer undoes the card's translate and depth so it maps 1:1 onto the section; the plate rect comes from the same projection as the mesh.
  function drawHud(p, X, Y, d, now) {
    const { info, slots, lines, dots, brk, fig } = p.hud;
    info.style.transform = `translate(${(cw / 2 - vw / (2 * d) - X).toFixed(2)}px, ${(ch / 2 - vh / (2 * d) - Y).toFixed(2)}px) scale(${(1 / d).toFixed(5)})`;
    const w = cw * d;
    const h = ch * d;
    const x0 = vw / 2 + X * d - w / 2;
    const y0 = vh / 2 + Y * d - h / 2;
    const o = 8 + 28 * (1 - p.hov);
    const L = 16;
    const [l, t, r, b] = [x0 - o, y0 - o, x0 + w + o, y0 + h + o];
    brk.setAttribute('d', `M${l} ${t + L}V${t}H${l + L}M${r - L} ${t}H${r}V${t + L}M${r} ${b - L}V${b}H${r - L}M${l + L} ${b}H${l}V${b - L}`);
    fig.setAttribute('x', l);
    fig.setAttribute('y', t - 8);
    const sec = now / 1000;
    const amp = 3 * p.hov;
    slots.forEach((s, i) => {
      const ang = (sec * 2 * Math.PI) / s.T + s.ph;
      const sx = s.x + amp * 0.5 * Math.cos(ang) - mouse.sx * s.f;
      const sy = s.y + amp * Math.sin(ang) - mouse.sy * s.f;
      s.rows.forEach(([el, dy]) => (el.style.transform = `translate(${sx.toFixed(1)}px, ${(sy + dy).toFixed(1)}px)`));
      const a = [x0 + s.u * w, y0 + s.v * h];
      // Ports lean away from the plate's middle so corner leaders get a short 45° kick instead of running along an edge.
      const port = [s.side === 'l' ? sx + s.w : sx, clamp(a[1] + (s.v - 0.5) * 44, sy + 14, sy + s.h - 14)];
      lines[i].setAttribute('d', elbow(a, port));
      dots[i].setAttribute('cx', a[0].toFixed(1));
      dots[i].setAttribute('cy', a[1].toFixed(1));
    });
  }

  function setFocus(i) {
    if (i === focus) return;
    focus = i;
    planes.forEach((p, j) => {
      p.card.classList.toggle('is-focus', j === i);
      syncHover(p);
    });
    onFocus(i < 0 ? null : i);
    if (i < 0) return;
    const card = planes[i].card;
    card.classList.remove('is-in');
    void card.offsetWidth;
    card.classList.add('is-in');
    ui.n.textContent = String(i + 1).padStart(2, '0');
    ui.title.textContent = card.querySelector('.card__title').textContent;
    ui.tag.textContent = card.querySelector('.card__tag').textContent;
    dots.forEach((d, j) => {
      d.classList.toggle('is-on', j <= i);
      d.classList.toggle('is-now', j === i);
    });
    gsap.fromTo([ui.n, ui.copy], { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'expo.out', stagger: 0.06, overwrite: true });
  }

  let vel = 0;
  let lastY = window.scrollY;
  let last = performance.now();
  let raf = 0;
  let inView = false;
  let expanding = false;
  // Neighbour plates show only while the track moves: scroll events or the eased track still catching up.
  const view = { show: 0, moving: false };
  let scrolledAt = -1e9;
  window.addEventListener('scroll', () => (scrolledAt = performance.now()), { passive: true });
  function syncMoving(now, lag) {
    const moving = now - scrolledAt < 150 || Math.abs(lag) > 0.01;
    if (moving === view.moving) return;
    view.moving = moving;
    planes.forEach(syncHover);
    gsap.to(view, { show: moving ? 1 : 0, duration: moving ? 0.2 : 0.4, ease: moving ? 'power2.out' : 'power2.inOut', overwrite: true });
  }

  // Push-back: depth k = CAM_Z / (CAM_Z - z), so z = -CAM_Z (1/k - 1); the plate also drops the track's x offset to sit centred inside the HUD, untilted.
  function placeOnTrack(p, i, u, now) {
    const d = i - s;
    const q = pose(d, cw, ch);
    const x = q.x - p.hov * cw * 0.1;
    const z = q.z - p.hov * CAM_Z * (1 / p.k - 1);
    const rx = q.rx * (1 - p.hov);
    const ry = q.ry * (1 - p.hov);
    const a = q.a * p.fade * (i === focus ? 1 : view.show);
    p.mesh.position.set(x, q.y, z);
    p.mesh.rotation.set(rx, ry, 0);
    u.uSize.value.set(cw, ch);
    u.uVel.value = vel * 0.7;
    u.uSway.value = vel * 0.7;
    u.uCurl.value = Math.min(Math.abs(d), 1.2) * (1 - p.hov);
    u.uAlpha.value = a;
    p.mesh.visible = a > 0.01 && (p.override || !p.card.classList.contains('has-live'));
    const cs = p.card.style;
    // CSS y points down, so the X rotation flips sign to match the mesh's XYZ Euler order.
    cs.transform = `translate3d(${x.toFixed(1)}px, ${(-q.y).toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${(-rx).toFixed(4)}rad) rotateY(${ry.toFixed(4)}rad)`;
    cs.setProperty('--depth', (CAM_Z / (CAM_Z - z)).toFixed(4));
    cs.setProperty('--hov', p.hov.toFixed(4));
    if (p.hov > 0.001) drawHud(p, x, -q.y, CAM_Z / (CAM_Z - z), now);
    cs.opacity = a.toFixed(3);
    cs.zIndex = String(100 - Math.round(Math.abs(d) * 10));
    cs.pointerEvents = a > 0.3 ? '' : 'none';
  }

  // Phone: how far through the cards the page is (0 to N - 1), read from native scroll.
  function phoneProgress(y) {
    const next = planes.findIndex((p) => p.top > y);
    if (next === 0) return 0;
    if (next < 0) return N - 1;
    const from = planes[next - 1].top;
    return next - 1 + (y - from) / (planes[next].top - from);
  }

  // Cards dim toward the top and arrive from below at full strength. Progress stops at the ends, so the first and last stay solid toward the hero and the contact section.
  const phoneAlpha = (i) => clamp(i < s ? 1 - (s - i) * 0.9 : 1.5 - (i - s), 0.1, 1);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.max(1 / 240, Math.min((now - last) / 1000, 1 / 4));
    last = now;
    const y = window.scrollY;
    let stageTop = 0;
    if (track && st) {
      const lag = st.progress * (N - 1) - s;
      s = Math.abs(lag) < 1e-4 ? s + lag : s + lag * (1 - Math.exp(-dt * 7));
      syncMoving(now, lag);
      vel += (clamp(lag * 1.2, -1, 1) - vel) * Math.min(1, dt * 8);
      stageTop = y < st.start ? st.start - y : y > st.end ? st.end - y : 0;
      setFocus(Math.round(s));
      ui.fill.style.transform = `scaleX(${(s / (N - 1)).toFixed(4)})`;
    } else {
      vel += (clamp((y - lastY) / dt / 1800, -1, 1) - vel) * Math.min(1, dt * 7);
      if (phone) {
        s = phoneProgress(y);
        setFocus(Math.round(s));
        ui.fill.style.transform = `scaleY(${(s / (N - 1)).toFixed(4)})`;
        // The canvas rides the page between frames, so plates and text move together while the compositor scrolls.
        canvas.style.transform = `translateY(${y - sectionTop - PHONE_PAD}px)`;
      }
    }
    lastY = y;
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 5);
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 5);
    // On the track the canvas rides inside the section; an expand works in viewport pixels, so shift by the section's offset.
    if (track && expanding && stageTop) camera.setViewOffset(vw, vh, 0, stageTop, vw, vh);
    else camera.clearViewOffset();
    planes.forEach((p, i) => {
      const u = p.mat.uniforms;
      if (track && !p.override) placeOnTrack(p, i, u, now);
      else {
        const r = p.override ? { ...p.override } : { ...p.rect, y: p.rect.y - y };
        if (phone) {
          if (!p.override) {
            const { x, y: dy, k } = pulls[i];
            Object.assign(r, { x: r.x + x, y: r.y + dy, w: r.w * k, h: r.h * k });
            p.card.style.opacity = phoneAlpha(i).toFixed(3);
          }
          r.y += PHONE_PAD;
        }
        p.mesh.position.set(r.x + r.w / 2 - vw / 2, vh / 2 - (r.y + r.h / 2), 0);
        p.mesh.rotation.set(0, 0, 0);
        u.uSize.value.set(r.w, r.h);
        u.uVel.value = p.override ? 0 : vel;
        u.uSway.value = u.uCurl.value = 0;
        u.uAlpha.value = p.fade * (phone && !p.override ? phoneAlpha(i) : 1);
        p.mesh.visible = r.y + r.h > -200 && r.y < vh + 200 && (p.override || !p.card.classList.contains('has-live'));
      }
      const v = p.img.frameId ?? now;
      if (p.live && p.mesh.visible && v !== p.seen) {
        p.seen = v;
        p.tex.needsUpdate = true;
      }
    });
    renderer.render(scene, camera);
  }

  const mm = gsap.matchMedia();
  mm.add('(min-width: 761px)', () => {
    track = true;
    section.classList.add('is-track');
    run.style.height = `${100 + (N - 1) * 70}vh`;
    measure();
    st = ScrollTrigger.create({
      trigger: run,
      start: 'top top',
      end: 'bottom bottom',
      snap: { snapTo: 1 / (N - 1), duration: { min: 0.25, max: 0.7 }, delay: 0.12, ease: 'power2.inOut' },
      invalidateOnRefresh: true,
    });
    return () => {
      track = false;
      st = null;
      s = 0;
      section.classList.remove('is-track');
      run.style.removeProperty('height');
      for (const p of planes) {
        ['transform', 'opacity', 'z-index', 'pointer-events'].forEach((k) => p.card.style.removeProperty(k));
        p.hud.info.style.removeProperty('transform');
      }
      setFocus(-1);
      measure();
    };
  });

  mm.add('(max-width: 760px)', () => {
    phone = true;
    section.classList.add('is-phone');
    const lens = planes.map((p) => p.mat.uniforms.uLens.value);
    planes.forEach(({ mat: { uniforms } }) => {
      uniforms.uLens.value = 0;
      uniforms.uContain.value = 1;
    });
    measure();
    return () => {
      phone = false;
      section.classList.remove('is-phone');
      canvas.style.removeProperty('transform');
      planes.forEach((p, i) => {
        p.mat.uniforms.uLens.value = lens[i];
        p.mat.uniforms.uContain.value = 0;
        p.card.style.removeProperty('opacity');
      });
      setFocus(-1);
      measure();
    };
  });

  planes.forEach((p, i) =>
    p.card.addEventListener('focusin', (e) => {
      if (!track || !st || !e.target.matches(':focus-visible')) return;
      const to = st.start + (i / (N - 1)) * (st.end - st.start);
      requestAnimationFrame(() => window.scrollTo(0, to));
    }),
  );

  function setRunning() {
    const want = inView || expanding;
    if (want && !raf) {
      last = performance.now();
      lastY = window.scrollY;
      raf = requestAnimationFrame(frame);
    } else if (!want && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  measure();
  // Draw every plate once behind the loader: compiling shaders on first sight froze the page long enough to kill a phone flick.
  planes.forEach((p) => {
    renderer.initTexture(p.tex);
    p.mesh.visible = true;
  });
  renderer.render(scene, camera);
  planes.forEach((p) => (p.mesh.visible = false));
  renderer.clear();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  new ResizeObserver(measure).observe(section);
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    setRunning();
  }).observe(section);

  window.addEventListener('pageswap', (e) => {
    const vt = e.viewTransition;
    if (!vt || !expanding) return;
    // The expand already fills the screen; snapshotting the live WebGL canvas makes Chrome abort the transition.
    [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p.catch(() => {}));
    vt.skipTransition();
  });

  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    expanding = false;
    canvas.classList.remove('is-front');
    for (const p of planes) {
      p.override = null;
      p.fade = 1;
    }
    setRunning();
  });

  return {
    expand(card) {
      const p = planes.find((q) => q.card === card);
      const r = p.media.getBoundingClientRect();
      p.override = { x: r.left, y: r.top, w: r.width, h: r.height };
      expanding = true;
      setRunning();
      canvas.classList.add('is-front');
      for (const q of planes) if (q !== p) gsap.to(q, { fade: 0, duration: 0.3 });
      return new Promise((done) =>
        gsap.to(p.override, { x: 0, y: 0, w: vw, h: phone ? window.innerHeight : vh, duration: 0.9, ease: 'power2.inOut', onComplete: done }),
      );
    },
  };
}
