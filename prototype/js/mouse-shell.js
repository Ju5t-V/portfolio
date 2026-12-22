const VERT = `
varying vec3 vP;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

// Flat shading from screen-space derivatives, so the mesh needs no normals. side 0 draws left of the cut, side 1 right of it.
const FRAG = `
uniform vec3 uColor;
uniform float uCut, uSide, uW;
varying vec3 vP;
void main() {
  float x = gl_FragCoord.x / uW;
  if (uSide > 0.5 ? x < uCut : x >= uCut) discard;
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
  if (dot(n, vP) > 0.0) n = -n;
  float key = max(dot(n, normalize(vec3(0.5, 0.8, 0.6))), 0.0);
  float fill = max(dot(n, normalize(vec3(-0.6, -0.2, 0.4))), 0.0);
  float rim = pow(1.0 - max(dot(n, normalize(-vP)), 0.0), 2.0);
  gl_FragColor = vec4(uColor * (0.22 + 0.75 * key + 0.3 * fill) + rim * 0.3, 1.0);
}`;

const HEADER_BYTES = 32;
const SIDES = [
  { file: '../assets/mouse/original.bin', color: [0.86, 0.45, 0.43] },
  { file: '../assets/mouse/standard.bin', color: [0.92, 0.92, 0.9] },
];

// Layout (written by .pm/evidence/P13/stl-to-bin.py): u32 verts, u32 tris, f32 min[3], f32 max[3], u16 positions, u16 indices.
function parse(THREE, buffer) {
  const [verts, tris] = new Uint32Array(buffer, 0, 2);
  const box = new Float32Array(buffer, 8, 6);
  const q = new Uint16Array(buffer, HEADER_BYTES, verts * 3);
  const positions = new Float32Array(verts * 3);
  for (let i = 0; i < positions.length; i++) {
    const axis = i % 3;
    positions[i] = box[axis] + (q[i] / 65535) * (box[axis + 3] - box[axis]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, HEADER_BYTES + verts * 6, tris * 3), 1));
  return { geometry, box };
}

function hasWebGL() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(gl);
}

async function start(root, reduced) {
  const canvas = root.querySelector('.shell__gl');
  const range = document.querySelector('.wipe__range');
  const [THREE, ...buffers] = await Promise.all([
    import('../vendor/three@0.170.0/three.custom.min.js'),
    ...SIDES.map(({ file }) => fetch(new URL(file, import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(file))))),
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 1000);

  const parts = buffers.map((buffer, i) => {
    const { geometry, box } = parse(THREE, buffer);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: 2,
      uniforms: {
        uColor: { value: new THREE.Vector3(...SIDES[i].color) },
        uCut: { value: 0.5 },
        uSide: { value: i },
        uW: { value: 1 },
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, material, box };
  });
  const { box } = parts[0];
  const centre = [0, 1, 2].map((a) => (box[a] + box[a + 3]) / 2);
  scene.children.forEach((mesh) => mesh.position.set(-centre[0], -centre[1], -centre[2]));
  const radius = Math.hypot(...[0, 1, 2].map((a) => box[a + 3] - box[a])) / 2;

  let yaw = -0.5;
  let pitch = 1;
  let spin = !reduced;
  let inView = false;
  let frame = 0;

  const draw = () => {
    frame = 0;
    scene.rotation.set(pitch, yaw, 0);
    renderer.render(scene, camera);
  };
  const kick = () => {
    if (!frame && inView) frame = requestAnimationFrame(step);
  };
  let last = 0;
  function step(now) {
    if (spin) yaw += Math.min(now - last, 64) * 0.00035;
    last = now;
    draw();
    if (spin) frame = requestAnimationFrame(step);
  }

  const size = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const fit = 2 * Math.atan(Math.min(1, camera.aspect) * Math.tan((camera.fov * Math.PI) / 360));
    camera.position.set(0, 0, (radius * 0.8) / Math.sin(fit / 2));
    for (const { material } of parts) material.uniforms.uW.value = canvas.width;
    kick();
  };
  new ResizeObserver(size).observe(canvas);

  const cut = (value) => {
    for (const { material } of parts) material.uniforms.uCut.value = value / 100;
    root.style.setProperty('--cut', value);
    kick();
  };
  range.addEventListener('input', () => cut(Number(range.value)));

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    spin = false;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag.x) * 0.008;
    pitch += (e.clientY - drag.y) * 0.008;
    drag = { x: e.clientX, y: e.clientY };
    kick();
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => (drag = null));

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) {
      last = performance.now();
      kick();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }).observe(root);

  for (const el of root.querySelectorAll('[hidden]')) el.hidden = false;
  document.querySelector('.wipe').hidden = false;
  root.classList.add('is-live');
  size();
}

export function mountShell(root, reduced) {
  new IntersectionObserver(
    ([entry], io) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      if (!hasWebGL()) return;
      start(root, reduced).catch(() => {});
    },
    { rootMargin: '600px 0px' },
  ).observe(root);
}
