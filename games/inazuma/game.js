// イナズマ便 — INAZUMA EXPRESS
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (i) => document.getElementById(i);
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const yen = (n) => '¥' + Math.floor(n).toLocaleString('ja-JP');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

// ================================================================ renderer
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('nogl').hidden = false;
  throw e;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
scene.fog = new THREE.Fog(0xffffff, 95, 345);

let quality = store.get('iz_q', 'high');
let composer, bloom;
function buildComposer() {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
buildComposer();

function resize() {
  const w = innerWidth, h = innerHeight;
  const pr = quality === 'high' ? Math.min(devicePixelRatio || 1, 1.6) : Math.min(devicePixelRatio || 1, 1) * 0.8;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  camera.aspect = w / h;
  baseFov = w / h < 1 ? 78 : w / h < 1.4 ? 68 : 62;
  camera.updateProjectionMatrix();
  fx.width = Math.round(w * Math.min(devicePixelRatio || 1, 2));
  fx.height = Math.round(h * Math.min(devicePixelRatio || 1, 2));
}
let baseFov = 62;
const fx = $('fx');
const fxg = fx.getContext('2d');
addEventListener('resize', resize);

// ================================================================ world bend
// Everything far away curves left/right and dips, like a long winding street.
const U = { bend: { value: new THREE.Vector2() } };
const PV = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 bwp = modelMatrix * mvPosition;
float bdz = min( bwp.z, 0.0 );
bwp.x += uBend.x * bdz * bdz;
bwp.y += uBend.y * bdz * bdz;
mvPosition = viewMatrix * bwp;
gl_Position = projectionMatrix * mvPosition;
`;
function bend(m) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBend = U.bend;
    s.vertexShader = 'uniform vec2 uBend;\n' + s.vertexShader.replace('#include <project_vertex>', PV);
  };
  return m;
}
const M = (o) => bend(new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.7, metalness: 0 }, o)));
const MB = (o) => bend(new THREE.MeshBasicMaterial(o));
const bendX = (z) => U.bend.value.x * Math.min(z, 0) ** 2;
const bendY = (z) => U.bend.value.y * Math.min(z, 0) ** 2;

// ================================================================ textures
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function ctex(w, h, draw, opt = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opt.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (opt.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const FONT = '"Dela Gothic One","M PLUS Rounded 1c",sans-serif';
const T = {};
function buildTextures() {
  T.road = ctex(384, 512, (g, w, h) => {
    g.fillStyle = '#433b52'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    const X = (m) => ((m + 6) / 12) * w;
    g.fillStyle = 'rgba(0,0,0,.12)';
    for (const l of [-4.5, -1.5, 1.5, 4.5]) { g.fillRect(X(l - 0.9) , 0, 14, h); g.fillRect(X(l + 0.75), 0, 14, h); }
    g.fillStyle = '#f4efe6';
    for (const l of [-3, 0, 3]) g.fillRect(X(l) - 4, 0, 8, h * 0.38);
    g.fillRect(X(-5.75) - 5, 0, 10, h); g.fillRect(X(5.75) - 5, 0, 10, h);
  }, { repeat: true });
  T.walk = ctex(256, 256, (g, w, h) => {
    g.fillStyle = '#b8a7a0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,40,60,.35)'; g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); g.beginPath(); g.moveTo(i * 64 + (i % 2) * 0, 0); g.lineTo(i * 64, h); g.stroke(); }
    g.fillStyle = '#ffd23f'; g.fillRect(96, 0, 22, h);
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < h; y += 16) for (let x = 100; x < 116; x += 8) g.fillRect(x, y, 4, 4);
  }, { repeat: true });
  T.glow = ctex(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  T.shadow = ctex(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(20,8,30,.7)'); r.addColorStop(1, 'rgba(20,8,30,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  T.beam = ctex(16, 256, (g, w, h) => {
    const r = g.createLinearGradient(0, h, 0, 0);
    r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  T.warn = ctex(32, 256, (g, w, h) => {
    const r = g.createLinearGradient(0, 0, 0, h);
    r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 0, 3, h * 0.7); g.fillRect(w - 3, 0, 3, h * 0.7);
  });
  T.jumpIcon = ctex(256, 160, (g, w, h) => {
    g.fillStyle = '#22123a'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 20); g.fill();
    g.fillStyle = '#22123a'; g.beginPath(); g.moveTo(w / 2, 22); g.lineTo(w / 2 + 34, 62); g.lineTo(w / 2 + 14, 62); g.lineTo(w / 2 + 14, 84); g.lineTo(w / 2 - 14, 84); g.lineTo(w / 2 - 14, 62); g.lineTo(w / 2 - 34, 62); g.fill();
    g.font = `40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ジャンプ', w / 2, 116);
  });
  T.stripe = ctex(128, 32, (g, w, h) => {
    g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#22123a';
    for (let x = -32; x < w + 32; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
  }, { repeat: true });
  T.chev = ctex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#22123a';
    for (let y = 8; y < h; y += 48) { g.beginPath(); g.moveTo(16, y + 30); g.lineTo(64, y); g.lineTo(112, y + 30); g.lineTo(112, y + 44); g.lineTo(64, y + 14); g.lineTo(16, y + 44); g.fill(); }
  }, { repeat: true });
  T.bag = ctex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#22123a'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#22123a'; g.beginPath();
    [[74, 14], [34, 70], [60, 70], [48, 114], [94, 52], [68, 52], [82, 14]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  });
  T.parcel = ctex(64, 64, (g, w, h) => {
    g.fillStyle = '#d9a46a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.fillRect(26, 0, 12, h);
    g.strokeStyle = 'rgba(80,40,20,.5)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  });
  // window grids: map (wall + panes) and emissive (lit panes)
  T.win = [0, 1, 2].map((v) => {
    const cells = [];
    for (let i = 0; i < 64; i++) cells.push(Math.random());
    const draw = (lit) => (g, w, h) => {
      g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const x = c * 32, y = r * 32, k = cells[r * 8 + c];
        if (v === 0) { // classic two-pane
          if (lit) { g.fillStyle = k > 0.55 ? (k > 0.9 ? '#ffc9e0' : k > 0.75 ? '#fff2d2' : '#ffd08a') : '#000'; g.fillRect(x + 6, y + 8, 20, 17); }
          else { g.fillStyle = '#5c5470'; g.fillRect(x + 5, y + 7, 22, 19); g.fillStyle = '#fff'; g.fillRect(x + 15, y + 7, 2, 19); }
        } else if (v === 1) { // wide balcony windows
          if (lit) { g.fillStyle = k > 0.5 ? (k > 0.85 ? '#bfe9ff' : '#ffd79a') : '#000'; g.fillRect(x + 3, y + 6, 26, 18); }
          else { g.fillStyle = '#4d4763'; g.fillRect(x + 2, y + 5, 28, 20); g.fillStyle = '#e8dcd0'; g.fillRect(x, y + 25, 32, 4); }
        } else { // office strips
          if (lit) { g.fillStyle = k > 0.4 ? '#eaf6ff' : '#000'; g.fillRect(x + 1, y + 10, 30, 12); }
          else { g.fillStyle = '#3f4b66'; g.fillRect(x, y + 9, 32, 14); }
        }
      }
    };
    const map = ctex(256, 256, draw(false), { repeat: true });
    const emis = ctex(256, 256, draw(true), { repeat: true });
    return { map, emis };
  });
  const SIGNS = [['ラーメン', '#ff5a5f', '#fff6e6'], ['カラオケ', '#7b4bd6', '#ffd23f'], ['喫茶', '#2d8f7b', '#fff6e6'], ['居酒屋', '#22123a', '#ff9f43'],
    ['銭湯', '#3a7bd5', '#fff6e6'], ['焼鳥', '#ff9f43', '#22123a'], ['古本', '#fff6e6', '#22123a'], ['くすり', '#ffd23f', '#d6336c'],
    ['寿司', '#fff6e6', '#c92a2a'], ['電器', '#4fe3d6', '#22123a'], ['餃子', '#c92a2a', '#ffd23f'], ['うどん', '#fff6e6', '#2d6a4f'], ['二十四時', '#22123a', '#4fe3d6'], ['質', '#22123a', '#fff6e6']];
  T.signs = SIGNS.map(([txt, bg, fg]) => ctex(96, 320, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = txt.length, fs = Math.min(64, (h - 50) / n);
    g.font = `${fs}px ${FONT}`;
    for (let i = 0; i < n; i++) g.fillText(txt[i], w / 2, 25 + fs * (i + 0.5) + ((h - 50) - fs * n) / 2);
  }));
  const ADS = [['イナズマ便', '雷より速く、お届けします', '#ffd23f', '#22123a'], ['ミルクティー', '新発売・ほうじ茶ラテ', '#ff8fab', '#22123a'],
    ['カラオケ ポコ', '30分 100円', '#7b4bd6', '#fff6e6'], ['電脳堂', 'ゲーム・パソコン・修理', '#4fe3d6', '#22123a'], ['ゆきだるま冷凍', 'つめたいまま、届けます', '#e7f5ff', '#1c4e80']];
  T.ads = ADS.map(([a, b, bg, fg]) => ctex(512, 192, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.fillRect(0, h - 26, w, 26);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `78px ${FONT}`; g.fillText(a, w / 2, 70, w - 30);
    g.font = `bold 30px "M PLUS Rounded 1c",sans-serif`; g.fillText(b, w / 2, 136, w - 30);
  }));
  const SHOPS = ['#ffcf7a', '#ffb3c7', '#c3f0ff', '#d4ffb8'];
  T.shops = SHOPS.map((col, i) => ctex(256, 128, (g, w, h) => {
    g.fillStyle = '#2b2233'; g.fillRect(0, 0, w, h);
    if (i === 3) { // shutter
      g.fillStyle = '#8d8a96'; g.fillRect(6, 10, w - 12, h - 10); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 14; y < h; y += 8) g.fillRect(6, y, w - 12, 2);
      g.fillStyle = '#ff5a5f'; g.font = `bold 22px "M PLUS Rounded 1c",sans-serif`; g.fillText('本日定休', 70, 60);
      return;
    }
    g.fillStyle = col; g.fillRect(8, 14, w - 16, h - 14);
    g.fillStyle = 'rgba(40,20,50,.45)';
    for (let k = 0; k < 9; k++) g.fillRect(16 + k * 26, 40 + Math.random() * 40, 16, 50);
    g.fillStyle = '#2b2233'; g.fillRect(w / 2 - 3, 14, 6, h);
  }));
  T.truck = [['引越のツバメ', '#fff6e6', '#2f6fd6'], ['ゆきだるま冷凍', '#e7f5ff', '#1c4e80'], ['やおや八百', '#fff6e6', '#2d8f4e']].map(([txt, bg, fg]) => ctex(256, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.fillRect(0, h - 60, w, 22);
    g.fillStyle = '#9a96a6'; g.fillRect(w / 2 - 2, 0, 4, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.font = `38px ${FONT}`; g.fillText(txt, w / 2, 100, w - 20);
    g.fillStyle = '#ffb000'; g.fillRect(10, h - 30, 36, 18); g.fillRect(w - 46, h - 30, 36, 18);
  }));
  T.skyline = ctex(2048, 256, (g, w, h) => {
    g.fillStyle = '#fff';
    let x = 0;
    while (x < w) { const bw = rand(30, 110), bh = rand(30, 150) * (0.6 + 0.4 * Math.sin(x / 300) ** 2); g.fillRect(x, h - bh, bw, bh); x += bw + rand(-10, 6); }
    // a lattice tower
    const tx = w * 0.62;
    g.beginPath(); g.moveTo(tx - 40, h); g.lineTo(tx - 6, 20); g.lineTo(tx + 6, 20); g.lineTo(tx + 40, h); g.fill();
    g.fillRect(tx - 2, 0, 4, 24); g.fillRect(tx - 22, 120, 44, 10);
    // hills
    g.beginPath(); g.moveTo(0, h);
    for (let i = 0; i <= 64; i++) g.lineTo((i / 64) * w, h - 60 - 40 * Math.sin(i * 0.37) - 20 * Math.sin(i * 1.3));
    g.lineTo(w, h); g.globalAlpha = 0.55; g.fill();
  });
}

// ================================================================ shared geometry
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  sph: new THREE.SphereGeometry(1, 16, 12),
  plane: new THREE.PlaneGeometry(1, 1),
  floor: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  cone: new THREE.ConeGeometry(1, 1, 14),
};
function mesh(geo, mat, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}

// ================================================================ palettes (districts)
const DISTRICTS = [
  { name: '夕焼け商店街', top: '#3d2b6e', mid: '#ff9d6b', low: '#ffc59a', sun: '#ffe8b0', sunPow: 1, hemiS: '#ffd0b0', hemiG: '#5b3a5e', hemi: 1.25, dir: '#ffb980', dirI: 1.5, win: 0.45, lamp: 0.55, rain: 0, bloom: 0.5 },
  { name: '雷雲通り', top: '#1e2236', mid: '#6b7591', low: '#8790a8', sun: '#000000', sunPow: 0, hemiS: '#9eb0d4', hemiG: '#2a2f40', hemi: 1.0, dir: '#b0c0e0', dirI: 0.7, win: 0.7, lamp: 1.0, rain: 1, bloom: 0.55 },
  { name: 'ちょうちん横丁', top: '#140c2c', mid: '#4a2355', low: '#5e2c5c', sun: '#fff1d0', sunPow: 0.35, hemiS: '#6c5aa0', hemiG: '#1d1024', hemi: 0.85, dir: '#a59cff', dirI: 0.5, win: 0.75, lamp: 1.25, rain: 0, bloom: 0.62 },
  { name: '夜明けの港', top: '#5a86c2', mid: '#ffd9a8', low: '#ffe6c8', sun: '#fff4cc', sunPow: 1, hemiS: '#dbe8ff', hemiG: '#6a5a6a', hemi: 1.3, dir: '#ffe2b8', dirI: 1.4, win: 0.15, lamp: 0.12, rain: 0, bloom: 0.45 },
];
const DLEN = 800; // meters per district
for (const d of DISTRICTS) for (const k of ['top', 'mid', 'low', 'sun', 'hemiS', 'hemiG', 'dir']) d[k] = new THREE.Color(d[k]);
const PAL = { top: new THREE.Color(), mid: new THREE.Color(), low: new THREE.Color(), sun: new THREE.Color(), hemiS: new THREE.Color(), hemiG: new THREE.Color(), dir: new THREE.Color(), sunPow: 1, hemi: 1, dirI: 1, win: 1, lamp: 1, rain: 0, bloom: 0.5 };
function computePalette(d) {
  const f = d / DLEN, i = Math.floor(f), t = clamp((f - i - 0.82) / 0.18, 0, 1);
  const a = DISTRICTS[i % 4], b = DISTRICTS[(i + 1) % 4], s = t * t * (3 - 2 * t);
  for (const k of ['top', 'mid', 'low', 'sun', 'hemiS', 'hemiG', 'dir']) PAL[k].copy(a[k]).lerp(b[k], s);
  for (const k of ['sunPow', 'hemi', 'dirI', 'win', 'lamp', 'rain', 'bloom']) PAL[k] = lerp(a[k], b[k], s);
  return i;
}

// ================================================================ lights & sky
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
scene.add(hemi);
const sunL = new THREE.DirectionalLight(0xffffff, 1);
sunL.position.set(-30, 40, -80);
scene.add(sunL);
const fillL = new THREE.DirectionalLight(0xffffff, 0.5);
fillL.position.set(10, 12, 30);
scene.add(fillL);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: PAL.top }, mid: { value: PAL.mid }, low: { value: PAL.low }, sunCol: { value: PAL.sun }, sunDir: { value: new THREE.Vector3(-0.25, 0.07, -1).normalize() }, flash: { value: 0 }, sunPow: { value: 1 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, mid, low, sunCol, sunDir; uniform float flash, sunPow; varying vec3 vDir;
  void main(){ vec3 d = normalize(vDir); float h = d.y;
    vec3 c = h > 0. ? mix(mid, top, pow(smoothstep(0., .55, h), .8)) : mix(mid, low, smoothstep(0., -.15, h));
    float s = max(dot(d, normalize(sunDir)), 0.);
    c += sunCol * sunPow * (smoothstep(.9975, .9985, s) * 2.2 + pow(s, 14.) * .5 + pow(s, 3.) * .12);
    float band = sin(h * 90. + d.x * 6.) * .5 + .5; c = mix(c, c * 1.06, band * smoothstep(.02,.2,h) * (1.-smoothstep(.2,.5,h)));
    c += vec3(.75,.8,1.) * flash;
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat);
sky.renderOrder = -2;
scene.add(sky);

// ================================================================ static ground: road, sidewalks
const ENV_SPAN = 390, ENV_FRONT = 26;
let road, walkL, walkR, skyline;
const lampMats = [], winMats = [], signMats = [], glowMats = [];
function buildGround() {
  const L = 520;
  const rg = new THREE.PlaneGeometry(12, L, 1, 170).rotateX(-Math.PI / 2).translate(0, 0, 30 - L / 2);
  T.road.repeat.set(1, L / 16);
  road = new THREE.Mesh(rg, M({ map: T.road, roughness: 0.9 }));
  scene.add(road);
  T.walk.repeat.set(1, L / 3);
  const wg = new THREE.BoxGeometry(3, 0.3, L, 1, 1, 170).translate(0, 0.15, 30 - L / 2);
  const wm = M({ map: T.walk, roughness: 0.95 });
  walkL = new THREE.Mesh(wg, wm); walkL.position.x = -7.5; scene.add(walkL);
  walkR = new THREE.Mesh(wg, wm); walkR.position.x = 7.5; scene.add(walkR);
  const gg = new THREE.PlaneGeometry(400, L, 1, 120).rotateX(-Math.PI / 2).translate(0, -0.02, 30 - L / 2);
  scene.add(new THREE.Mesh(gg, M({ color: '#3b2b45', roughness: 1 })));
  skyline = new THREE.Mesh(new THREE.PlaneGeometry(1300, 160), new THREE.MeshBasicMaterial({ map: T.skyline, transparent: true, fog: false, depthWrite: false, color: '#553' }));
  skyline.position.set(0, 52, -470);
  skyline.renderOrder = -1;
  scene.add(skyline);
}

// ================================================================ environment pieces (scroll + wrap)
const env = [];
function addEnv(obj, z, half) { obj.position.z = z; scene.add(obj); env.push({ obj, half }); }

let bldMats = [];
function bldGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d, 1, Math.max(1, Math.round(h / 8)), Math.max(1, Math.round(d / 4)));
  const uv = g.attributes.uv, n = g.attributes.normal, ox = Math.random(), oy = Math.floor(Math.random() * 8) / 8;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    let su = w, sv = h;
    if (nx > 0.5) su = d;
    if (ny > 0.5) { su = 0.01; sv = 0.01; }
    uv.setXY(i, uv.getX(i) * su / 20 + ox, uv.getY(i) * sv / 25.6 + oy);
  }
  g.translate(0, h / 2, 0);
  return g;
}
function signMat(i) {
  const m = M({ map: T.signs[i], emissiveMap: T.signs[i], emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.5 });
  signMats.push(m);
  return m;
}
const mats = {};
function buildBuilding(side) {
  const w = rand(7, 12), d = rand(8, 15), h = pick([rand(6, 10), rand(9, 16), rand(12, 26)]);
  const g = new THREE.Group();
  const body = new THREE.Mesh(bldGeo(w, h, d), pick(bldMats));
  body.position.x = side * (9.2 + w / 2);
  g.add(body);
  const face = side * 9.2;
  // shopfront on the ground floor
  if (Math.random() < 0.85) {
    const sm = pick(mats.shops);
    const sf = mesh(G.plane, sm, d * 0.86, 2.7, 1, face - side * 0.02, 1.4, 0);
    sf.rotation.y = -side * Math.PI / 2;
    g.add(sf);
    const aw = mesh(G.box, pick(mats.awn), 1.3, 0.16, d * 0.9, face - side * 0.6, 3.05, 0);
    aw.rotation.z = side * 0.32;
    g.add(aw);
  }
  // vertical sign sticking out toward the street (seen head-on)
  if (Math.random() < 0.7 && h > 7) {
    const sm = pick(mats.signs);
    const edge = mats.signEdge;
    const sg = mesh(G.box, [edge, edge, edge, edge, sm, sm], 1.0, 3.4, 0.22, face - side * 0.55, rand(4.6, 6.2), rand(-d * 0.3, d * 0.3));
    g.add(sg);
  }
  // roof details
  const r = Math.random();
  if (r < 0.3) {
    const tank = mesh(G.cyl, mats.tank, 1.1, 1.6, 1.1, body.position.x + rand(-1, 1), h + 1.3, rand(-2, 2));
    g.add(tank, mesh(G.box, mats.metal, 1.8, 0.5, 1.8, tank.position.x, h + 0.25, tank.position.z));
  } else if (r < 0.55 && h < 18) {
    const am = pick(mats.ads);
    const bb = mesh(G.box, [mats.metal, mats.metal, mats.metal, mats.metal, am, mats.metal], 7.5, 2.8, 0.3, body.position.x, h + 2.6, d / 2 - 0.5);
    g.add(bb, mesh(G.box, mats.metal, 0.2, 1.4, 0.2, body.position.x - 2.5, h + 0.7, d / 2 - 0.6), mesh(G.box, mats.metal, 0.2, 1.4, 0.2, body.position.x + 2.5, h + 0.7, d / 2 - 0.6));
  } else if (r < 0.75) {
    g.add(mesh(G.box, mats.metal, 0.12, 4, 0.12, body.position.x + rand(-2, 2), h + 2, rand(-2, 2)));
  }
  // roof edge
  g.add(mesh(G.box, mats.edge, w + 0.3, 0.4, d + 0.3, body.position.x, h + 0.2, 0));
  return { g, d };
}
function catenary(x0, y0, z0, x1, y1, z1, sag, n = 12) {
  const p = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.push(new THREE.Vector3(lerp(x0, x1, t), lerp(y0, y1, t) - sag * 4 * t * (1 - t), lerp(z0, z1, t)));
  }
  return new THREE.BufferGeometry().setFromPoints(p);
}
let wireMat;
const lanterns = [];
function buildPole(side, idx) {
  const g = new THREE.Group();
  const x = side * 6.75;
  g.add(mesh(G.cyl, mats.pole, 0.16, 9.5, 0.16, x, 4.75, 0));
  g.add(mesh(G.box, mats.pole, 1.8, 0.14, 0.14, x, 8.6, 0));
  for (const o of [-0.75, 0, 0.75]) {
    g.add(new THREE.Line(catenary(x + o, 8.7, 0, x + o, 8.7, -26, 0.9), wireMat));
    g.add(mesh(G.cyl, mats.white, 0.07, 0.2, 0.07, x + o, 8.78, 0));
  }
  if (idx % 2 === 0) {
    g.add(mesh(G.box, mats.pole, 1.8, 0.1, 0.1, x - side * 0.9, 6.6, 0));
    g.add(mesh(G.box, mats.lamp, 0.7, 0.2, 0.45, x - side * 1.8, 6.5, 0));
    const gl = mesh(G.floor, mats.lampGlow, 9, 1, 9, side * 4.3, 0.04, 0);
    g.add(gl);
  }
  if (side < 0 && idx % 3 === 1) {
    g.add(new THREE.Line(catenary(-6.75, 7.4, -4, 6.75, 7.4, -4, 0.9), wireMat));
    for (let k = 0; k < 7; k++) {
      const t = (k + 0.5) / 7, lx = lerp(-6.75, 6.75, t), ly = 7.4 - 0.9 * 4 * t * (1 - t) - 0.55;
      const lm = k % 2 ? mats.lanternW : mats.lanternR;
      g.add(mesh(G.sph, lm, 0.34, 0.46, 0.34, lx, ly, -4), mesh(G.box, mats.pole, 0.3, 0.08, 0.3, lx, ly + 0.46, -4));
    }
  }
  return g;
}
function buildEnv() {
  wireMat = bend(new THREE.LineBasicMaterial({ color: '#2a2036' }));
  mats.pole = M({ color: '#8f8796', roughness: 0.8 });
  mats.white = M({ color: '#e8e2da' });
  mats.metal = M({ color: '#6d6577', roughness: 0.6, metalness: 0.3 });
  mats.tank = M({ color: '#d7d0c4', roughness: 0.6 });
  mats.edge = M({ color: '#4c3d58', roughness: 0.9 });
  mats.signEdge = M({ color: '#2a2036' });
  mats.lamp = M({ color: '#fff0c8', emissive: '#ffd58a', emissiveIntensity: 2 });
  mats.lampGlow = MB({ map: T.glow, color: '#ffbe6a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  mats.lanternR = M({ color: '#ff5a4a', emissive: '#ff4a2a', emissiveIntensity: 1.5 });
  mats.lanternW = M({ color: '#fff1d6', emissive: '#ffd9a0', emissiveIntensity: 1.5 });
  lampMats.push(mats.lamp, mats.lanternR, mats.lanternW);
  glowMats.push(mats.lampGlow);
  mats.awn = ['#ff5a5f', '#2d8f7b', '#ffd23f', '#7b4bd6', '#f4efe6'].map((c) => M({ color: c, roughness: 0.8 }));
  mats.shops = T.shops.map((t) => M({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.6 }));
  mats.ads = T.ads.map((t) => { const m = M({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.6 }); signMats.push(m); return m; });
  mats.signs = T.signs.map((_, i) => signMat(i));
  const wallCols = ['#f1e3d0', '#d8c6e4', '#b8d4d2', '#e6b9a0', '#9f8fbc', '#f4e7bf', '#c4b0a4'];
  for (const v of T.win) for (const c of wallCols) {
    const m = M({ color: c, map: v.map, emissive: '#ffd9a0', emissiveMap: v.emis, emissiveIntensity: 1, roughness: 0.85 });
    winMats.push(m); bldMats.push(m);
  }
  for (const side of [-1, 1]) {
    let z = ENV_FRONT;
    while (z > ENV_FRONT - ENV_SPAN + 6) {
      const b = buildBuilding(side);
      const zc = z - b.d / 2;
      addEnv(b.g, zc, b.d / 2);
      z -= b.d + (Math.random() < 0.25 ? rand(1.5, 3) : 0.2);
    }
    for (let i = 0; i < ENV_SPAN / 26; i++) addEnv(buildPole(side, i), ENV_FRONT - i * 26 - (side > 0 ? 13 : 0), 0);
  }
}

// ================================================================ player
const PM = {};
const P = { x: 0, vx: 0, y: 0, vy: 0, lane: 1.5, sw: 9, buf: 0, ground: true, flip: -1, flips: 0, inv: 0, throwT: 0, land: 0 };
const laneX = (l) => -4.5 + l * 3;
function shiftLane(d) {
  if (state !== 'play') return;
  const nl = clamp(Math.round(P.lane) + d, 0, 3);
  if (nl === Math.round(P.lane)) { Snd.bump(); return; }
  P.lane = nl; P.sw = 0; Snd.swish();
}
let player, rig, rider, armL, armR, boardGlow, pShadow, thrusterMat;
function buildPlayer() {
  player = new THREE.Group();
  rig = new THREE.Group(); rig.position.y = 0.95; player.add(rig);
  const inner = new THREE.Group(); inner.position.y = -0.95; rig.add(inner);
  const ink = M({ color: '#2a1d45', roughness: 0.5 });
  const yel = M({ color: '#ffd23f', roughness: 0.45 });
  PM.ink = ink; PM.yel = yel;
  thrusterMat = M({ color: '#bffcff', emissive: '#4fe3d6', emissiveIntensity: 3 });
  // board
  inner.add(mesh(G.box, ink, 0.72, 0.12, 1.95, 0, 0.45, 0));
  inner.add(mesh(G.box, yel, 0.76, 0.06, 0.32, 0, 0.5, 0.55), mesh(G.box, yel, 0.76, 0.06, 0.32, 0, 0.5, -0.55));
  inner.add(mesh(G.cyl, thrusterMat, 0.2, 0.07, 0.2, 0, 0.37, 0.6), mesh(G.cyl, thrusterMat, 0.2, 0.07, 0.2, 0, 0.37, -0.6));
  inner.add(mesh(G.box, thrusterMat, 0.05, 0.04, 1.7, 0.37, 0.43, 0), mesh(G.box, thrusterMat, 0.05, 0.04, 1.7, -0.37, 0.43, 0));
  // rider: stands sideways (facing +x), looks forward (-z)
  rider = new THREE.Group(); rider.position.y = 0.51; rider.rotation.y = -0.55; inner.add(rider);
  const pants = M({ color: '#2b3a67' }), jacket = M({ color: '#ff5a5f', roughness: 0.6 }), skin = M({ color: '#f2c6a0' }), shoe = M({ color: '#f4efe6' });
  PM.jacket = jacket;
  for (const z of [-0.3, 0.3]) {
    const leg = mesh(G.box, pants, 0.2, 0.78, 0.22, 0, 0.42, z);
    leg.rotation.x = z > 0 ? -0.18 : 0.18;
    rider.add(leg, mesh(G.box, shoe, 0.28, 0.12, 0.3, 0.02, 0.06, z * 1.08));
  }
  const torso = mesh(G.box, jacket, 0.36, 0.62, 0.48, 0, 1.12, 0);
  torso.rotation.z = -0.12;
  rider.add(torso);
  const helmY = M({ color: '#ffd23f', roughness: 0.45 });
  rider.add(mesh(G.box, helmY, 0.37, 0.1, 0.49, 0, 0.88, 0));
  const head = new THREE.Group(); head.position.set(0.05, 1.62, -0.02); rider.add(head);
  head.add(mesh(G.sph, skin, 0.19, 0.2, 0.19));
  const helm = mesh(new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI / 1.8), helmY, 0.235, 0.24, 0.235, 0, 0.04, 0);
  head.add(helm, mesh(G.box, ink, 0.3, 0.06, 0.06, 0, 0.02, -0.2));
  const visor = mesh(G.box, M({ color: '#1b2a44', emissive: '#4fe3d6', emissiveIntensity: 0.6, roughness: 0.2 }), 0.26, 0.09, 0.05, 0, -0.03, -0.205);
  head.add(visor);
  // delivery bag on the back (-x side)
  const bagM = M({ map: T.bag, roughness: 0.6 });
  rider.add(mesh(G.box, bagM, 0.46, 0.56, 0.56, -0.38, 1.2, 0));
  rider.add(mesh(G.box, ink, 0.08, 0.5, 0.06, -0.16, 1.2, 0.2), mesh(G.box, ink, 0.08, 0.5, 0.06, -0.16, 1.2, -0.2));
  armL = new THREE.Group(); armL.position.set(0, 1.36, -0.27); rider.add(armL);
  armL.add(mesh(G.box, jacket, 0.13, 0.52, 0.13, 0, -0.24, 0), mesh(G.sph, skin, 0.08, 0.08, 0.08, 0, -0.52, 0));
  armR = new THREE.Group(); armR.position.set(0, 1.36, 0.27); rider.add(armR);
  armR.add(mesh(G.box, jacket, 0.13, 0.52, 0.13, 0, -0.24, 0), mesh(G.sph, skin, 0.08, 0.08, 0.08, 0, -0.52, 0));
  armL.rotation.x = 0.9; armR.rotation.x = -0.6;
  // under-glow + shadow
  boardGlow = mesh(G.floor, MB({ map: T.glow, color: '#4fe3d6', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), 2.4, 1, 3.4, 0, 0.03, 0);
  pShadow = mesh(G.floor, MB({ map: T.shadow, transparent: true, depthWrite: false }), 1.6, 1, 2.6, 0, 0.025, 0);
  scene.add(boardGlow, pShadow, player);
}

// trail ribbon
const TRAIL_N = 40;
let trail, trailSamples = [];
function buildTrail() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3));
  const idx = [];
  for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx);
  trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  trail.frustumCulled = false;
  scene.add(trail);
}
const trailCol = new THREE.Color();
function updateTrail() {
  trailSamples.unshift({ x: P.x, y: P.y + 0.4, d: dist });
  while (trailSamples.length > 1 && dist - trailSamples[trailSamples.length - 1].d > 7) trailSamples.pop();
  if (trailSamples.length > 160) trailSamples.length = 160;
  const pos = trail.geometry.attributes.position.array, col = trail.geometry.attributes.color.array;
  trailCol.set(fever > 0 ? '#ffd23f' : trailHex());
  const n = trailSamples.length;
  for (let i = 0; i < TRAIL_N; i++) {
    const s = trailSamples[Math.min(n - 1, Math.floor((i / (TRAIL_N - 1)) * (n - 1)))];
    const z = 0.95 + (dist - s.d);
    const w = 0.15 * (1 - i / TRAIL_N);
    const f = (1 - i / TRAIL_N) * (state === 'play' ? 0.5 : 0.3) * clamp(speed / 20, 0, 1);
    pos.set([s.x - w, s.y, z, s.x + w, s.y, z], i * 6);
    col.set([trailCol.r * f, trailCol.g * f, trailCol.b * f, trailCol.r * f, trailCol.g * f, trailCol.b * f], i * 6);
  }
  trail.geometry.attributes.position.needsUpdate = true;
  trail.geometry.attributes.color.needsUpdate = true;
}

// ================================================================ particles
const PN = 700;
const parts = [];
let pGeo, pPoints;
function buildParticles() {
  pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PN * 3), 3));
  pGeo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(PN), 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * 300. / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); if(d > .5) discard; gl_FragColor = vec4(vC * (1. - d*2.) * 1.6, 1.); }`,
  });
  pPoints = new THREE.Points(pGeo, mat);
  pPoints.frustumCulled = false;
  scene.add(pPoints);
  for (let i = 0; i < PN; i++) parts.push({ life: 0 });
}
let pCursor = 0;
function emit(n, x, y, z, o) {
  const c = new THREE.Color(o.color || '#ffd23f');
  for (let i = 0; i < n; i++) {
    const p = parts[pCursor]; pCursor = (pCursor + 1) % PN;
    const sp = o.speed || 6;
    p.x = x + rand(-0.2, 0.2); p.y = y + rand(-0.2, 0.2); p.z = z + rand(-0.2, 0.2);
    p.vx = (o.vx || 0) + rand(-1, 1) * sp; p.vy = (o.vy || 0) + rand(-0.2, 1) * sp; p.vz = (o.vz || 0) + rand(-1, 1) * sp;
    p.g = o.g ?? 14; p.life = p.max = rand(0.4, 1) * (o.life || 0.8);
    p.size = (o.size || 0.25) * rand(0.6, 1.3);
    p.world = o.world ? 1 : 0;
    const cc = o.colors ? new THREE.Color(pick(o.colors)) : c;
    p.r = cc.r; p.gC = cc.g; p.b = cc.b;
  }
}
function updateParticles(dt, scroll) {
  const pos = pGeo.attributes.position.array, col = pGeo.attributes.color.array, sz = pGeo.attributes.size.array;
  for (let i = 0; i < PN; i++) {
    const p = parts[i];
    if (p.life <= 0) { sz[i] = 0; continue; }
    p.life -= dt;
    p.vy -= p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt + scroll * p.world;
    if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
    const f = clamp(p.life / p.max, 0, 1);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    col[i * 3] = p.r * f; col[i * 3 + 1] = p.gC * f; col[i * 3 + 2] = p.b * f;
    sz[i] = p.size * (0.4 + f * 0.6);
  }
  pGeo.attributes.position.needsUpdate = pGeo.attributes.color.needsUpdate = pGeo.attributes.size.needsUpdate = true;
}

// rain
const RAIN_N = 900;
let rain;
function buildRain() {
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(RAIN_N * 6);
  for (let i = 0; i < RAIN_N; i++) { const x = rand(-22, 22), y = rand(0, 22), z = rand(-60, 8); a.set([x, y, z, x + 0.05, y + 0.9, z + 0.5], i * 6); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#d8e4ff', transparent: true, opacity: 0, depthWrite: false, fog: false }));
  rain.frustumCulled = false;
  scene.add(rain);
}
function updateRain(dt) {
  rain.material.opacity = PAL.rain * 0.45;
  rain.visible = PAL.rain > 0.02;
  if (!rain.visible) return;
  const a = rain.geometry.attributes.position.array;
  const fall = 26 * dt, back = speed * dt * 0.6;
  for (let i = 0; i < RAIN_N; i++) {
    const o = i * 6;
    a[o + 1] -= fall; a[o + 4] -= fall; a[o + 2] += back; a[o + 5] += back;
    if (a[o + 1] < 0 || a[o + 2] > 10) { const x = rand(-22, 22) + P.x, y = rand(14, 24), z = rand(-60, 6); a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = x + 0.05; a[o + 4] = y + 0.9; a[o + 5] = z + 0.5; }
  }
  rain.geometry.attributes.position.needsUpdate = true;
}

// ================================================================ entities (traffic, obstacles, pickups, customers)
const LANES = [-4.5, -1.5, 1.5, 4.5];
const XMAX = 5.25;
const SPAWN = 330;
const ents = [];
const pools = {};
function pooled(key, make) { const p = pools[key] || (pools[key] = []); return p.length ? p.pop() : make(); }
function addEnt(e) { e.obj.position.set(e.x, e.y || 0, e.z); e.obj.rotation.set(0, 0, 0); e.obj.visible = true; scene.add(e.obj); ents.push(e); return e; }
function killEnt(i) { const e = ents[i]; if (P.ride === e) { P.ride = null; P.ground = false; } e.ridden = false; scene.remove(e.obj); if (e.key) (pools[e.key] || (pools[e.key] = [])).push(e.obj); ents.splice(i, 1); }
function clearEnts() { while (ents.length) killEnt(ents.length - 1); }

const CARS = {
  sedan: { hw: 0.92, hl: 2.15, h: 1.45, w: 1.84, l: 4.3 },
  kei: { hw: 0.76, hl: 1.7, h: 1.75, w: 1.52, l: 3.4 },
  taxi: { hw: 0.92, hl: 2.15, h: 1.8, w: 1.84, l: 4.3 },
  van: { hw: 0.98, hl: 2.45, h: 2.05, w: 1.96, l: 4.9 },
  truck: { hw: 1.18, hl: 4.1, h: 3.3, w: 2.36, l: 8.2 },
  bus: { hw: 1.22, hl: 5.2, h: 3.15, w: 2.44, l: 10.4 },
};
const carCols = ['#f4efe6', '#ff5a5f', '#2d8f7b', '#5b6bd6', '#f6a5c0', '#8fd16a', '#3b3550', '#ff9f43'];
let carMats, glassM, tyreM, tailM, chromeM, truckMats, busM, taxiLampM;
function buildCarMats() {
  carMats = carCols.map((c) => M({ color: c, roughness: 0.3, metalness: 0.25 }));
  glassM = M({ color: '#2a3550', roughness: 0.15, metalness: 0.4 });
  tyreM = M({ color: '#1c1622', roughness: 0.9 });
  tailM = M({ color: '#ff3b3b', emissive: '#ff2020', emissiveIntensity: 2.4 });
  chromeM = M({ color: '#c9c4d0', metalness: 0.6, roughness: 0.3 });
  truckMats = T.truck.map((t) => M({ map: t, roughness: 0.7 }));
  busM = M({ color: '#f4efe6', roughness: 0.4 });
  taxiLampM = M({ color: '#fff1c4', emissive: '#ffd27a', emissiveIntensity: 1.6 });
}
let warnMats;
function warnStrip(g, w, hl, col, len = 12) {
  if (!warnMats) warnMats = {};
  const m = warnMats[col] || (warnMats[col] = MB({ map: T.warn, color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  const st = mesh(G.floor, m, w, 1, len, 0, 0.05, hl + len / 2);
  g.add(st);
  g.userData.warn = st;
}
function buildCar(kind) {
  const s = CARS[kind];
  const g = new THREE.Group();
  const col = kind === 'taxi' ? M({ color: '#2f3b52', roughness: 0.3, metalness: 0.3 }) : pick(carMats);
  const wheel = (x, z, r = 0.34) => { const m = mesh(G.cyl, tyreM, r, 0.26, r, x, r, z); m.rotation.z = Math.PI / 2; return m; };
  const blinkL = M({ color: '#ffb000', emissive: '#ff9a00', emissiveIntensity: 0 });
  const blinkR = M({ color: '#ffb000', emissive: '#ff9a00', emissiveIntensity: 0 });
  const rear = s.l / 2;
  if (kind === 'truck') {
    const tm = pick(truckMats);
    g.add(mesh(G.box, [busM, busM, busM, busM, tm, busM], s.w, 2.6, s.l - 2.2, 0, 1.95, 1.1));
    g.add(mesh(G.box, col, s.w * 0.96, 1.9, 2.0, 0, 1.45, -s.l / 2 + 1.0));
    g.add(mesh(G.box, glassM, s.w * 0.9, 0.7, 0.1, 0, 1.9, -s.l / 2 - 0.02));
    g.add(mesh(G.box, chromeM, s.w, 0.25, 0.2, 0, 0.55, rear));
    for (const z of [-2.8, 1.4, 2.6]) g.add(wheel(-s.w / 2 + 0.1, z, 0.48), wheel(s.w / 2 - 0.1, z, 0.48));
    g.add(mesh(G.box, tailM, 0.3, 0.18, 0.06, -s.w / 2 + 0.3, 0.72, rear + 0.11), mesh(G.box, tailM, 0.3, 0.18, 0.06, s.w / 2 - 0.3, 0.72, rear + 0.11));
    g.add(mesh(G.box, blinkL, 0.22, 0.18, 0.06, -s.w / 2 + 0.15, 0.95, rear + 0.11), mesh(G.box, blinkR, 0.22, 0.18, 0.06, s.w / 2 - 0.15, 0.95, rear + 0.11));
  } else if (kind === 'bus') {
    const band = M({ color: pick(['#2d8f7b', '#5b6bd6', '#ff5a5f']), roughness: 0.4 });
    g.add(mesh(G.box, busM, s.w, 2.5, s.l, 0, 1.6, 0));
    g.add(mesh(G.box, band, s.w + 0.02, 0.5, s.l + 0.02, 0, 0.9, 0));
    g.add(mesh(G.box, glassM, s.w + 0.03, 0.85, s.l - 1.2, 0, 2.15, -0.2));
    g.add(mesh(G.box, glassM, s.w * 0.8, 0.7, 0.05, 0, 2.15, rear + 0.01));
    g.add(mesh(G.box, M({ color: '#1c1622', emissive: '#ff9f43', emissiveIntensity: 1.2 }), s.w * 0.6, 0.3, 0.05, 0, 2.7, rear + 0.01));
    for (const z of [-3.4, 3.2]) g.add(wheel(-s.w / 2 + 0.1, z, 0.5), wheel(s.w / 2 - 0.1, z, 0.5));
    g.add(mesh(G.box, tailM, 0.25, 0.4, 0.06, -s.w / 2 + 0.2, 1.0, rear + 0.01), mesh(G.box, tailM, 0.25, 0.4, 0.06, s.w / 2 - 0.2, 1.0, rear + 0.01));
    g.add(mesh(G.box, blinkL, 0.25, 0.2, 0.06, -s.w / 2 + 0.2, 1.35, rear + 0.01), mesh(G.box, blinkR, 0.25, 0.2, 0.06, s.w / 2 - 0.2, 1.35, rear + 0.01));
  } else {
    const tall = kind === 'kei' || kind === 'van';
    const bodyH = tall ? 0.95 : 0.62;
    g.add(mesh(G.box, col, s.w, bodyH, s.l, 0, 0.35 + bodyH / 2, 0));
    if (kind === 'van') {
      g.add(mesh(G.box, col, s.w * 0.98, 0.85, s.l * 0.82, 0, 1.6, 0.3));
      g.add(mesh(G.box, glassM, s.w + 0.02, 0.5, s.l * 0.6, 0, 1.68, 0.1), mesh(G.box, glassM, s.w * 0.8, 0.45, 0.05, 0, 1.65, rear + 0.01));
    } else {
      const ch = kind === 'kei' ? 0.6 : 0.55, cl = kind === 'kei' ? s.l * 0.62 : s.l * 0.48;
      const cz = kind === 'kei' ? 0.15 : 0.25;
      g.add(mesh(G.box, glassM, s.w * 0.86, ch, cl, 0, 0.35 + bodyH + ch / 2, cz));
      g.add(mesh(G.box, col, s.w * 0.88, 0.08, cl * 0.9, 0, 0.35 + bodyH + ch + 0.03, cz));
    }
    if (kind === 'taxi') {
      g.add(mesh(G.box, taxiLampM, 0.5, 0.22, 0.3, 0, 0.35 + bodyH + 0.55 + 0.18, 0.2));
      g.add(mesh(G.box, M({ color: '#ffd23f' }), s.w + 0.02, 0.12, s.l + 0.02, 0, 0.62, 0));
    }
    g.add(mesh(G.box, chromeM, s.w * 0.98, 0.16, 0.14, 0, 0.42, rear));
    for (const z of [-s.l / 2 + 0.75, s.l / 2 - 0.75]) g.add(wheel(-s.w / 2 + 0.12, z), wheel(s.w / 2 - 0.12, z));
    g.add(mesh(G.box, tailM, 0.38, 0.16, 0.06, -s.w / 2 + 0.3, 0.35 + bodyH * 0.65, rear + 0.01), mesh(G.box, tailM, 0.38, 0.16, 0.06, s.w / 2 - 0.3, 0.35 + bodyH * 0.65, rear + 0.01));
    g.add(mesh(G.box, blinkL, 0.14, 0.12, 0.06, -s.w / 2 + 0.06, 0.35 + bodyH * 0.65, rear + 0.015), mesh(G.box, blinkR, 0.14, 0.12, 0.06, s.w / 2 - 0.06, 0.35 + bodyH * 0.65, rear + 0.015));
  }
  g.add(mesh(G.floor, MB({ map: T.shadow, transparent: true, depthWrite: false }), s.w * 1.5, 1, s.l * 1.15, 0, 0.03, 0));
  g.userData.blinkL = blinkL; g.userData.blinkR = blinkR;
  return g;
}

let barM, barLampM, coneM, coneW, rampM, rampEdge, boltM, postM;
function buildObsMats() {
  barM = M({ map: T.stripe, roughness: 0.6 });
  barLampM = M({ color: '#ffb000', emissive: '#ff8a00', emissiveIntensity: 2 });
  postM = M({ color: '#e8e2da' });
  coneM = M({ color: '#ff7a2f', roughness: 0.6 });
  coneW = M({ color: '#f4efe6' });
  rampM = M({ map: T.chev, roughness: 0.6 });
  rampEdge = M({ color: '#4fe3d6', emissive: '#4fe3d6', emissiveIntensity: 2.2 });
  boltM = M({ color: '#ffd23f', emissive: '#ffc21a', emissiveIntensity: 1.9, roughness: 0.3 });
}
function buildBarrier(w) {
  const g = new THREE.Group();
  const t = T.stripe.clone(); t.needsUpdate = true; t.repeat.set(w / 1.6, 1);
  const m = M({ map: t, roughness: 0.6 });
  g.add(mesh(G.box, m, w, 0.46, 0.18, 0, 0.8, 0));
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) {
    g.add(mesh(G.box, postM, 0.12, 0.85, 0.12, x, 0.42, 0), mesh(G.box, postM, 0.12, 0.06, 0.7, x, 0.03, 0));
    g.add(mesh(G.cyl, barLampM, 0.1, 0.14, 0.1, x, 1.07, 0));
  }
  if (w > 6) for (let x = -w / 2 + 2; x < w / 2 - 1; x += 3) g.add(mesh(G.cyl, barLampM, 0.09, 0.12, 0.09, x, 1.06, 0));
  warnStrip(g, w, 0.1, '#ffb000', 14);
  if (!buildBarrier.icon) buildBarrier.icon = MB({ map: T.jumpIcon, transparent: true, depthWrite: false });
  for (let x = -w / 2 + 1.5; x <= w / 2 - 1.4 || x === -w / 2 + 1.5; x += 4) g.add(mesh(G.plane, buildBarrier.icon, 2.4, 1.5, 1, w < 4 ? 0 : x, 2.5, 0));
  return g;
}
function buildCone() {
  const g = new THREE.Group();
  g.add(mesh(G.cone, coneM, 0.27, 0.72, 0.27, 0, 0.42, 0), mesh(G.cyl, coneW, 0.17, 0.12, 0.17, 0, 0.48, 0), mesh(G.box, coneM, 0.5, 0.06, 0.5, 0, 0.03, 0));
  return g;
}
let rampGeo;
function buildRamp() {
  if (!rampGeo) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(4.4, 0); sh.lineTo(4.4, 1.15); sh.lineTo(0, 0);
    rampGeo = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false });
    rampGeo.rotateY(Math.PI / 2);
    rampGeo.translate(-1.3, 0, 2.2);
    // planar uv on top so chevrons point forward
    const p = rampGeo.attributes.position, uv = rampGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 1.3) / 2.6, (2.2 - p.getZ(i)) / 2.2);
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(rampGeo, rampM));
  const e1 = mesh(G.box, rampEdge, 0.1, 0.1, 4.6, -1.3, 0.62, 0), e2 = mesh(G.box, rampEdge, 0.1, 0.1, 4.6, 1.3, 0.62, 0);
  e1.rotation.x = e2.rotation.x = Math.atan2(1.15, 4.4);
  g.add(e1, e2, mesh(G.box, rampEdge, 2.7, 0.1, 0.1, 0, 1.18, -2.2));
  warnStrip(g, 2.6, 2.2, '#4fe3d6', 10);
  return g;
}
let boltGeo;
function buildBolt() {
  if (!boltGeo) {
    const s = new THREE.Shape();
    [[0.12, 0.5], [-0.26, -0.04], [-0.02, -0.04], [-0.14, -0.5], [0.27, 0.08], [0.04, 0.08]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    boltGeo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    boltGeo.center();
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(boltGeo, boltM));
  return g;
}
let strikeRing, strikeCol;
function buildStrike() {
  if (!strikeRing) {
    strikeRing = MB({ map: T.glow, color: '#ff4060', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    strikeCol = MB({ color: '#fff6c8', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  }
  const g = new THREE.Group();
  const ring = mesh(G.floor, strikeRing, 3, 1, 3, 0, 0.06, 0);
  const tg = new THREE.RingGeometry(0.8, 1.0, 32).rotateX(-Math.PI / 2);
  const edge = new THREE.Mesh(tg, strikeRing); edge.position.y = 0.07;
  const col = new THREE.Group(); col.visible = false;
  let y = 0, x = 0;
  for (let k = 0; k < 7; k++) { const h = rand(4, 7), nx = rand(-0.8, 0.8); const seg = mesh(G.box, strikeCol, 0.28, h, 0.28, (x + nx) / 2, y + h / 2, 0); seg.rotation.z = Math.atan2(x - nx, h); col.add(seg); y += h; x = nx; }
  col.add(mesh(G.floor, strikeRing, 6, 1, 6, 0, 0.08, 0));
  g.add(ring, edge, col);
  g.userData = { ring, edge, col };
  return g;
}
function spawnStrike(lane, extra) {
  const e = spawnStatic('strike', 'strike', buildStrike, LANES[lane], extra, { hw: 0.9, hl: 0.8, h: 99, solid: false, near: true });
  e.obj.userData.col.visible = false;
  return e;
}
const CUST_COLS = ['#5b6bd6', '#2d8f7b', '#f6a5c0', '#ff9f43', '#8fd16a', '#7b4bd6'];
let beamM, ringM, diaM, boxM, custSkin;
function buildCustMats() {
  beamM = MB({ map: T.beam, color: '#ffd23f', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  ringM = MB({ map: T.glow, color: '#ffd23f', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  diaM = M({ color: '#ffd23f', emissive: '#ffc21a', emissiveIntensity: 2 });
  boxM = M({ color: '#4fe3d6', roughness: 0.5 });
  custSkin = M({ color: '#f2c6a0' });
}
function buildCustomer() {
  const g = new THREE.Group();
  const c = M({ color: pick(CUST_COLS), roughness: 0.6 });
  const fig = new THREE.Group(); fig.scale.setScalar(1.2); g.add(fig);
  fig.add(mesh(new THREE.CapsuleGeometry(0.26, 0.6, 4, 10), c, 1, 1, 1, 0, 0.62, 0));
  fig.add(mesh(G.sph, custSkin, 0.22, 0.22, 0.22, 0, 1.36, 0));
  fig.add(mesh(G.sph, M({ color: pick(['#2a1d45', '#7a4a2a', '#c9a15a']) }), 0.235, 0.16, 0.235, 0, 1.47, 0.02));
  const arm = new THREE.Group(); arm.position.set(0.28, 1.05, 0); fig.add(arm);
  arm.add(mesh(G.box, c, 0.12, 0.55, 0.12, 0, 0.25, 0));
  g.add(mesh(G.box, boxM, 0.8, 0.9, 0.7, -0.8, 0.45, 0), mesh(G.box, M({ color: '#22123a' }), 0.82, 0.08, 0.72, -0.8, 0.92, 0));
  const beam = mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), beamM, 1.5, 26, 1.5, 0, 13, 0);
  const ring = mesh(G.floor, ringM, 4, 1, 4, 0, 0.18, 0);
  const dia = mesh(new THREE.OctahedronGeometry(1), diaM, 0.42, 0.6, 0.42, 0, 3.2, 0);
  g.add(beam, ring, dia);
  g.userData = { arm, dia, ring, beam, fig };
  return g;
}

// ================================================================ game state
let state = 'boot';
let speed = 0, dist = 0, battery = 100, fever = 0, feverG = 0, score = 0, combo = 0, comboT = 0, maxCombo = 0, slowT = 0, shake = 0;
let nextRow = 0, nextOrder = 0, order = null, distIdx = -1, T0 = 0, flashT = 0, thunderT = 0;
let stats = {};
const packages = [];
const keys = { left: false, right: false, rep: 0 };
const MODES = [
  { id: 'normal', name: 'いつもの営業', desc: 'バッテリーが切れるまで走る', key: 'iz_best' },
  { id: 'rush', name: '60秒ラッシュ', desc: '注文ひっきりなし。60秒でチップを稼げ', key: 'iz_best_rush' },
  { id: 'storm', name: '雷雨サバイバル', desc: '落雷をよけながら嵐の街を走る', key: 'iz_best_storm' },
  { id: 'free', name: 'おさんぽ便', desc: '電池が減らない練習モード', key: null },
];
let mode = store.get('iz_mode', 'normal');
if (!MODES.find((m) => m.id === mode)) mode = 'normal';
const bests = {};
for (const m of MODES) if (m.key) bests[m.id] = store.get(m.key, 0);
let timeLeft = 0, runT = 0;
const ORDERS = [['ラーメン', 420], ['ピザ', 480], ['たこ焼き', 360], ['ケーキ', 560], ['花束', 520], ['古本', 300], ['ゲーム機', 640], ['かき氷', 380], ['おでん', 400], ['焼きそば', 360]];
const NAMES = ['田中さん', '佐藤さん', '鈴木さん', '高橋さん', '山本さん', '伊藤さん', '渡辺さん', '中村さん', '小林さん', '加藤さん', '吉田さん', '松本さん'];

function mult() { return 1 + Math.min(2, Math.floor(combo / 8) * 0.5); }
let flipChain = 0, flipChainT = 0;
function scoreFlip(big) {
  P.flips++; stats.flips++;
  // repeated flips with nothing else in between are worth less and less
  const v = Math.round(150 * Math.pow(0.5, flipChain) * (big ? 1.5 : 1));
  // only big-air flips (ramps, bumps off cars) build combo and the gauge
  if (v >= 20) { addScore(v); if (big) { bumpCombo(); feed(12); } }
  popAt(big ? '大技宙返り！' : '宙返り！', 't', P.x, P.y + 3, 0, v >= 20 ? '+' + v : '');
  flipChain++; flipChainT = 4;
  Snd.trick();
}
function freshTrick() { flipChain = 0; }
function addScore(n) { score += n * mult() * (PW.double > 0 ? 2 : 1); }
function bumpCombo(n = 1) {
  combo += n; comboT = 3.6; maxCombo = Math.max(maxCombo, combo);
  const c = $('combo'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
}
function breakCombo() { combo = 0; comboT = 0; }
// drain grows with time on shift, so every run ends eventually
function drainRate() { return Math.min(8, 2.8 + runT * 0.018) * (mode === 'storm' ? 1.0 : 1); }
// n = battery units; sec = what it is worth on the 60秒ラッシュ clock
function charge(n, sec = 0) {
  if (mode === 'rush') { timeLeft = clamp(timeLeft + sec, 0, 99); return; }
  if (mode === 'free' && n < 0) return;
  battery = clamp(battery + n, 0, 100);
}
function feed(n) {
  if (fever > 0) return;
  feverG = clamp(feverG + n, 0, 100);
  if (feverG >= 100) startFever();
}
function startFever() {
  stats.fevers++;
  if (P.ride) dismount(true);
  fever = 7; feverG = 100;
  pop('イナズマモード！', 'y big', innerWidth / 2, innerHeight * 0.38, '無敵・加速・はじき飛ばせ');
  Snd.fever();
  emit(60, P.x, 1, 0, { colors: ['#ffd23f', '#fff6e6', '#4fe3d6'], speed: 9, life: 0.9, size: 0.35 });
}

// ================================================================ popups
const pops = $('pops');
function pop(text, cls, x, y, sub) {
  const d = document.createElement('div');
  d.className = 'pop ' + (cls || '');
  d.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); }
  d.style.left = clamp(x, 110, innerWidth - 110) + 'px'; d.style.top = clamp(y, 90, innerHeight - 90) + 'px';
  pops.appendChild(d);
  setTimeout(() => d.remove(), 1000);
}
const _v = new THREE.Vector3();
function toScreen(x, y, z) {
  _v.set(x + bendX(z), y + bendY(z), z).project(camera);
  return [(_v.x * 0.5 + 0.5) * innerWidth, (-_v.y * 0.5 + 0.5) * innerHeight, _v.z < 1];
}
function popAt(text, cls, x, y, z, sub) { const [sx, sy] = toScreen(x, y, z); pop(text, cls, sx, sy, sub); }

// ================================================================ spawning director
function spawnCar(lane, kind, k, extra = 0) {
  const s = CARS[kind];
  const obj = pooled('car_' + kind, () => buildCar(kind));
  obj.userData.blinkL.emissiveIntensity = obj.userData.blinkR.emissiveIntensity = 0;
  return addEnt({ type: 'car', key: 'car_' + kind, kind, obj, x: LANES[lane], lane, z: -(SPAWN + extra) * k, k, hw: s.hw, hl: s.hl, h: s.h, solid: true, near: true, minGap: 9 });
}
function spawnStatic(type, key, make, x, extra, props) {
  const obj = pooled(key, make);
  return addEnt(Object.assign({ type, key, obj, x, z: -(SPAWN + extra), k: 1, minGap: 9 }, props));
}
function spawnBolts(points) {
  for (const [x, y, extra] of points) spawnStatic('bolt', 'bolt', buildBolt, x, extra, { y, by: y, hw: 0.5, hl: 0.6 });
}
function laneSet(n) {
  const l = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  return l.slice(0, n);
}
function carKind(diff) {
  const r = Math.random();
  if (r < 0.08 + diff * 0.08) return 'truck';
  if (r < 0.13 + diff * 0.1) return 'bus';
  if (r < 0.33) return 'kei';
  if (r < 0.48) return 'taxi';
  if (r < 0.62) return 'van';
  return 'sedan';
}
// ---------- 渋滞ゾーン: past ¥100,000 the street fills up with cars
let jam = 0;
const JAM_AT = [100000, 200000, 300000];
function checkJam() {
  const lv = JAM_AT.filter((v) => score >= v).length;
  if (lv <= jam) return;
  jam = lv;
  const t = ['渋滞ゾーン突入！', '大渋滞！', '超・大渋滞！！'][lv - 1];
  pop(t, 'c big', innerWidth / 2, innerHeight * 0.34, lv === 1 ? '車がめちゃくちゃ増えるぞ！' : '車がさらに増えた！');
  shake = Math.max(shake, 0.4);
  Snd.jam();
  $('vig').className = 'hurt';
  setTimeout(() => { if ($('vig').className === 'hurt') $('vig').className = ''; }, 500);
}
function spawnJamRow(diff) {
  // three lanes full of cars, one lane open; a second wave follows with the gap one lane over
  const open = Math.floor(rand(0, 4));
  for (let l = 0; l < 4; l++) if (l !== open) spawnCar(l, carKind(diff), rand(0.6, 0.72), rand(0, 5));
  spawnBolts([0, 1, 2, 3].map((i) => [LANES[open], 0.9, -4 + i * 2.6]));
  if (Math.random() < 0.45 + jam * 0.15) {
    const open2 = open === 0 ? 1 : open === 3 ? 2 : open + (Math.random() < 0.5 ? -1 : 1);
    const gap = speed * (0.95 - jam * 0.08); // time to slide one lane over
    for (let l = 0; l < 4; l++) if (l !== open2) spawnCar(l, carKind(diff), rand(0.6, 0.72), gap + rand(0, 4));
    spawnBolts([0, 1, 2].map((i) => [LANES[open2], 0.9, gap - 2 + i * 2.6]));
    return gap;
  }
  return 0;
}
function spawnRow() {
  const diff = clamp(dist / 3500, 0, 1);
  if (jam > 0 && Math.random() < 0.55 + jam * 0.12) {
    const extra = spawnJamRow(diff);
    nextRow = dist + extra + speed * (lerp(0.75, 0.6, (jam - 1) / 2) + rand(0, 0.2));
    return;
  }
  const w = [
    ['traffic', 5],
    ['barrier', dist > 250 ? 1.6 + diff : 0],
    ['wall', dist > 500 ? 0.7 + diff * 0.8 : 0],
    ['cones', 1.1],
    ['ramp', dist > 150 ? 1.1 : 0],
    ['snake', 1.3],
  ];
  let tot = w.reduce((a, b) => a + b[1], 0), r = Math.random() * tot, type = 'traffic';
  for (const [k, v] of w) { if ((r -= v) < 0) { type = k; break; } }
  if (order && order.target && order.target.z > -(SPAWN - 30) && type === 'wall') type = 'traffic';

  if (type === 'traffic') {
    const n = 1 + (Math.random() < 0.35 + diff * 0.45 ? 1 : 0) + (Math.random() < diff * 0.55 ? 1 : 0);
    const lanes = laneSet(n);
    const free = [0, 1, 2, 3].filter((l) => !lanes.includes(l));
    lanes.forEach((l, i) => {
      const e = spawnCar(l, carKind(diff), rand(0.6, 0.76), i * rand(0, 6));
      if (i === 0 && n <= 2 && dist > 300 && Math.random() < 0.25 + diff * 0.3) {
        const to = free.filter((f) => Math.abs(f - l) === 1);
        if (to.length) e.change = { to: pick(to), state: 0 };
      }
    });
    if (free.length && Math.random() < 0.6) {
      const fl = LANES[pick(free)];
      spawnBolts([0, 1, 2, 3, 4].map((i) => [fl, 0.9, -6 + i * 2.6]));
    }
  } else if (type === 'barrier') {
    const left = Math.random() < 0.5, wide = Math.random() < 0.5;
    const w = wide ? 6 : 3;
    const x = left ? -6 + w / 2 + 0.05 : 6 - w / 2 - 0.05;
    spawnStatic('barrier', 'bar' + w, () => buildBarrier(w), x, 0, { hw: w / 2, hl: 0.25, h: 1.05, solid: true, jumpable: true });
    if (Math.random() < 0.5) spawnCar(left ? (wide ? 3 : 2) : wide ? 0 : 1, carKind(diff), rand(0.62, 0.74), 8);
  } else if (type === 'wall') {
    spawnStatic('barrier', 'bar12', () => buildBarrier(11.8), 0, 0, { hw: 5.9, hl: 0.25, h: 1.05, solid: true, jumpable: true });
    spawnStatic('deco', 'jumpsign', buildJumpSign, 0, -16, {});
    spawnBolts([-1, 0, 1].map((i) => [i * 1.8, 2.2, 0]));
  } else if (type === 'cones') {
    const l = Math.floor(rand(0, 3)), dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < 5; i++) spawnStatic('cone', 'cone', buildCone, LANES[l] + dir * (i * 0.75 - 1.5), i * 3.2, { hw: 0.3, hl: 0.3, h: 0.75, soft: true });
    if (Math.random() < 0.6) spawnCar((l + 2) % 4, carKind(diff), rand(0.62, 0.76), 4);
  } else if (type === 'ramp') {
    const l = Math.floor(rand(0, 4));
    spawnStatic('ramp', 'ramp', buildRamp, LANES[l], 0, { hw: 1.3, hl: 2.2, ramp: true });
    const pts = [];
    for (let i = 0; i < 7; i++) { const t = (i + 1) / 8; pts.push([LANES[l], 1.4 + 4 * Math.sin(t * Math.PI) * 1.05, -4 - t * 30]); }
    spawnBolts(pts);
    // traffic to fly over
    if (Math.random() < 0.75) spawnCar(l, pick(['sedan', 'kei', 'van', 'truck']), rand(0.62, 0.7), 16);
    if (diff > 0.2 && Math.random() < 0.5) spawnCar((l + 2) % 4, carKind(diff), rand(0.62, 0.76), 6);
  } else if (type === 'snake') {
    const a = Math.floor(rand(0, 4));
    const pts = [];
    for (let i = 0; i < 10; i++) pts.push([clamp(LANES[a] + Math.sin(i * 0.6) * 3, -4.8, 4.8), 0.9, i * 2.4]);
    spawnBolts(pts);
    if (Math.random() < 0.5 + diff * 0.4) spawnCar((a + 2) % 4, carKind(diff), rand(0.62, 0.76), 10);
  }
  if (mode !== 'free' && dist > 280 && dist > lastPowerAt + 650 && Math.random() < 0.22) {
    lastPowerAt = dist;
    spawnPower(pick(['magnet', 'magnet', 'double', 'double', 'shield']), LANES[Math.floor(rand(0, 4))], 30);
  }
  if (mode === 'storm' && dist > 300 && dist > lastStrikeAt + speed * 1.6 && Math.random() < lerp(0.35, 0.5, diff)) {
    // never drop lightning into a lane where a car arrives at about the same moment
    const extra = rand(12, 22), arr = (SPAWN + extra) / Math.max(1, speed);
    const free = [0, 1, 2, 3].filter((l) => !ents.some((o) => o.type === 'car' && Math.abs(o.x - LANES[l]) < 1.6 && Math.abs(-o.z / Math.max(1, speed * o.k) - arr) < 1.0));
    if (free.length >= 2) {
      const l = pick(free);
      spawnStrike(l, extra);
      lastStrikeAt = dist;
      if (diff > 0.5 && Math.random() < 0.2) { const o = free.filter((f) => Math.abs(f - l) >= 2); if (o.length) spawnStrike(pick(o), extra + 12); }
    }
  }
  nextRow = dist + speed * (lerp(1.05, 0.7, diff) + rand(0, 0.28));
}
function buildJumpSign() {
  const g = new THREE.Group();
  const t = ctex(256, 128, (c, w, h) => {
    c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, h); c.fillStyle = '#22123a';
    c.font = `64px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ジャンプ', w / 2, h / 2 + 4);
  });
  const p = mesh(G.floor, MB({ map: t, transparent: true, opacity: 0.85 }), 6, 1, 3, 0, 0.04, 0);
  g.add(p);
  return g;
}
function spawnOrder() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const [item, tip] = pick(ORDERS);
  const name = pick(NAMES);
  const tgt = spawnStatic('target', 'cust', buildCustomer, side * 7.3, 0, { hw: 0, hl: 0, side });
  tgt.obj.rotation.y = side > 0 ? -0.6 : 0.6;
  tgt.obj.userData.beam.visible = true;
  tgt.obj.userData.dia.visible = true;
  tgt.obj.userData.ring.visible = true;
  tgt.obj.userData.fig.position.y = 0;
  beamM.color.set('#ffd23f');
  order = { target: tgt, side, item, tip, name, thrown: false };
  $('orderWho').textContent = `${name} ・ ${item}`;
  $('orderSide').textContent = side < 0 ? '左' : '右';
  $('order').classList.add('on');
  Snd.order();
}

// ================================================================ actions
function mount(e) {
  if (P.flip >= 0 && P.flip < 0.55) { P.flip = -1; charge(-10, -1); breakCombo(); pop('着地失敗！', 'c', innerWidth / 2, innerHeight * 0.45, '-10⚡'); Snd.crash(0.5); }
  else if (P.flip >= 0) { P.flip = -1; scoreFlip(true); }
  P.ride = e; e.ridden = true; e.near = false; e.over = false;
  P.y = e.h; P.vy = 0; P.ground = true; P.land = 0.25; P.rideT = 0;
  stats.rides++;
  addScore(120); bumpCombo(); feed(10);
  popAt('車サーフィン！', 'y', P.x, e.h + 2.2, 0, '+120');
  Snd.land(); Snd.trick();
}
function dismount(bumped) {
  const e = P.ride;
  if (!e) return;
  e.ridden = false; e.passed = true; e.hit = true; e.solid = false;
  P.ride = null; P.ground = false;
  if (bumped) {
    P.vy = 8.5; P.flip = -1; Snd.jump();
    popAt(P.rideT > 3 ? 'ふり落とされた！' : '乗りかえろ！', 't', P.x, P.y + 2, 0);
  }
}
function jump() {
  if (state !== 'play') return;
  if (P.ground && P.ride) { const e = P.ride; dismount(false); P.vy = 9.6; P.flip = -1; Snd.jump(); emit(10, P.x, e.h + 0.3, 0.3, { color: '#ffd23f', speed: 3, life: 0.4, size: 0.18 }); return; }
  if (P.ground) {
    P.vy = 9.6; P.ground = false; P.flip = -1;
    Snd.jump();
    emit(10, P.x, 0.3, 0.3, { color: '#4fe3d6', speed: 3, life: 0.4, size: 0.18 });
  } else if (P.flip < 0 && P.y > 0.45) {
    P.flip = 0;
    if (P.vy < 4) P.vy = Math.max(P.vy, 4);
    Snd.flip();
  } else P.buf = 0.18;
}
const IDEAL = 0.62;
function throwPkg() {
  if (state !== 'play') return;
  P.throwT = 0.35;
  if (!order || order.thrown) { Snd.whiff(); return; }
  const e = order.target, t = -e.z / Math.max(speed, 1);
  if (t > 1.6) { pop('まだ遠い！', 't', innerWidth / 2, innerHeight * 0.55); Snd.whiff(); return; }
  const grade = Math.abs(t - IDEAL) <= 0.1 ? 'perfect' : 'good';
  order.thrown = true;
  order.grade = grade;
  const obj = pooled('pkg', () => mesh(G.box, M({ map: T.parcel, roughness: 0.7 }), 0.5, 0.42, 0.5));
  scene.add(obj);
  packages.push({ obj, t: 0, dur: 0.42, sx: P.x, sy: P.y + 1.3, grade, ord: order });
  Snd.throw();
}
function landPackage(pk) {
  freshTrick();
  const o = pk.ord, e = o.target;
  const perfect = pk.grade === 'perfect';
  const tip = Math.round(o.tip * (perfect ? 1.6 : 1) + speed * 6);
  addScore(tip);
  charge(perfect ? 16 : 9, perfect ? 2 : 1);
  feed(perfect ? 28 : 12);
  bumpCombo(perfect ? 3 : 1);
  stats.deliv++; if (perfect) stats.perfect++;
  popAt(perfect ? 'PERFECT!' : 'GOOD', perfect ? 'y big' : 't', e.x, 3.4, e.z, `${o.name}「ありがとう！」 +${yen(tip * mult())}` + (mode === 'rush' ? (perfect ? ' +2秒' : ' +1秒') : ''));
  emit(perfect ? 70 : 34, e.x, 1.5, e.z, { colors: ['#ffd23f', '#ff5a5f', '#4fe3d6', '#fff6e6', '#8fd16a'], speed: 6, vy: 4, life: 1.4, size: 0.26, world: true, g: 9 });
  perfect ? Snd.perfect() : Snd.good();
  e.done = true;
  e.obj.userData.beam.visible = false;
  e.obj.userData.dia.visible = false;
  $('order').classList.remove('on', 'hot');
  order = null;
  nextOrder = dist + (mode === 'rush' ? rand(110, 170) : rand(260, 380));
}
function missOrder() {
  const o = order;
  stats.miss++;
  breakCombo();
  charge(-6, -2);
  pop('配達失敗…', 'c', innerWidth / 2, innerHeight * 0.4, `${o.name}が待ってたのに`);
  Snd.miss();
  o.target.obj.userData.beam.visible = false;
  o.target.obj.userData.dia.visible = false;
  $('order').classList.remove('on', 'hot');
  order = null;
  nextOrder = dist + (mode === 'rush' ? rand(100, 150) : rand(220, 320));
}
function nearMiss(e) {
  freshTrick();
  stats.near++;
  const n = e.type === 'strike' ? 5 : 7 + (e.kind === 'truck' || e.kind === 'bus' ? 3 : 0);
  charge(n, 0.3);
  feed(13);
  bumpCombo();
  addScore(60);
  const side = Math.sign(e.x - P.x) || 1;
  emit(18, P.x + side * 0.6, 1.0, -0.4, { colors: ['#ffd23f', '#fff6e6', '#4fe3d6'], speed: 5, vx: -side * 3, life: 0.5, size: 0.2 });
  if (e.type === 'strike') stats.zap++;
  popAt(e.type === 'strike' ? '落雷スレスレ！' : 'スレスレ！', 'y', P.x + side * 0.4, 2.6, 0, (mode === 'rush' ? '+0.3秒' : `+${n}⚡`));
  Snd.near(combo);
}
function crash(e) {
  if (P.inv > 0) return;
  if (PW.shield) {
    PW.shield = false; P.inv = 1.0; shake = 0.3;
    if (e && e.type === 'car') smash(e);
    emit(40, P.x, 1.1, 0, { colors: ['#4fe3d6', '#bffcff', '#fff6e6'], speed: 8, life: 0.6, size: 0.3 });
    pop('バリア！', 't big', innerWidth / 2, innerHeight * 0.45, 'ノーダメージ');
    Snd.shieldBreak(); renderPw();
    return;
  }
  stats.crash++;
  const zapped = e && e.type === 'strike';
  charge(zapped ? -10 : -20, -3);
  P.inv = 1.7; slowT = zapped ? 0.5 : 1.1; shake = 0.7;
  breakCombo();
  P.vy = 5; P.ground = false; P.flip = -1;
  emit(40, P.x, 1, -0.5, { colors: ['#ff5a5f', '#ffd23f', '#fff6e6'], speed: 7, life: 0.8, size: 0.24 });
  pop(zapped ? 'ビリッ！' : 'ドカッ！', 'c big', innerWidth / 2, innerHeight * 0.45, mode === 'rush' ? '-3秒' : zapped ? '-10⚡' : '-20⚡');
  $('vig').className = 'hurt';
  setTimeout(() => { if ($('vig').className === 'hurt') $('vig').className = ''; }, 400);
  Snd.crash();
}
function smash(e) {
  e.fly = { vx: Math.sign(e.x - P.x || 1) * rand(6, 12), vy: rand(9, 13), rx: rand(-4, 4), rz: rand(-5, 5) };
  e.solid = false; e.near = false;
  addScore(250); bumpCombo(); stats.smash++;
  shake = Math.max(shake, 0.35);
  emit(30, e.x, 1, e.z, { colors: ['#ffd23f', '#fff6e6'], speed: 8, life: 0.7, size: 0.3, world: true });
  popAt('ぶっとばし！', 'y', e.x, 3, e.z, '+250');
  Snd.smash();
}

// ================================================================ update
function updateEntities(dt) {
  for (let i = ents.length - 1; i >= 0; i--) {
    const e = ents[i];
    if (e.ridden) {
      // the car carries you: it keeps pace, so it stays under the board
      if (e.change) e.change = null;
      for (const o of ents) {
        if (o === e || o.type !== 'car' || o.fly || o.ridden) continue;
        if (Math.abs(o.x - e.x) < o.hw + e.hw - 0.2 && o.z < e.z && e.z - o.z < o.hl + e.hl + 0.3) { dismount(true); break; }
      }
    } else e.z += speed * e.k * dt;
    // lane changes with blinkers
    if (e.change && !e.fly) {
      const tt = -e.z / Math.max(1, speed * e.k);
      const b = e.change.to > e.lane ? e.obj.userData.blinkR : e.obj.userData.blinkL;
      if (tt < 1.9 && e.change.state < 2) b.emissiveIntensity = Math.sin(T0 * 18) > 0 ? 3 : 0;
      if (tt < 1.15) e.change.state = Math.max(e.change.state, 1);
      if (e.change.state >= 1) {
        e.x = damp(e.x, LANES[e.change.to], 3.2, dt);
        e.obj.rotation.y = (LANES[e.change.to] - e.x) * -0.06;
        if (Math.abs(e.x - LANES[e.change.to]) < 0.05) { e.change.state = 2; b.emissiveIntensity = 0; e.lane = e.change.to; }
      }
    }
    if (e.fly) {
      e.fly.vy -= 26 * dt;
      e.x += e.fly.vx * dt;
      e.y = (e.y || 0) + e.fly.vy * dt;
      e.obj.rotation.x += e.fly.rx * dt; e.obj.rotation.z += e.fly.rz * dt;
      if (e.y < -6) e.obj.visible = false;
    }
    if (e.type === 'strike') {
      const u = e.obj.userData, tt = -e.z / Math.max(1, speed);
      u.ring.scale.setScalar(2.0 + Math.sin(T0 * 22) * 0.3);
      if (!e.struck && tt < 0.55 && tt > -1) {
        e.struck = true; e.solid = true; e.life = 0.85; u.col.visible = true;
        flashT = Math.max(flashT, 0.8); Snd.zap();
        emit(26, e.x, 0.5, e.z, { colors: ['#fff6c8', '#ffd23f', '#ff4060'], speed: 7, vy: 3, life: 0.7, size: 0.3, world: true });
      }
      if (e.struck) {
        e.life -= dt;
        u.col.scale.set(rand(0.7, 1.4), 1, rand(0.7, 1.4));
        if (e.life <= 0) { u.col.visible = false; e.solid = false; }
      }
    }
    if (e.type === 'power') { e.obj.userData.ring.rotation.z = T0 * 3; e.obj.userData.ring.rotation.x = Math.sin(T0 * 2) * 0.6; e.y = e.by + Math.sin(T0 * 3 + e.z) * 0.15; }
    if (e.type === 'bolt') { e.obj.rotation.y = T0 * 3 + e.z * 0.1; e.y = e.by + Math.sin(T0 * 4 + e.z) * 0.12; }
    if (e.type === 'target') {
      const u = e.obj.userData;
      u.dia.rotation.y = T0 * 2.4; u.dia.position.y = 3.2 + Math.sin(T0 * 3) * 0.2;
      u.arm.rotation.z = e.done ? -2.6 + Math.sin(T0 * 14) * 0.3 : -2.2 + Math.sin(T0 * 7) * 0.5;
      u.ring.scale.setScalar(3.6 + Math.sin(T0 * 5) * 0.4);
      if (e.done) u.fig.position.y = Math.abs(Math.sin(T0 * 9)) * 0.35;
    }
    e.obj.position.set(e.x, e.y || 0, e.z);
    const wn = e.obj.userData.warn;
    if (wn) wn.visible = e.z + (e.hl || 0) < -5 && !e.fly;

    if (state === 'play') interact(e);

    if (e.z - (e.hl || 0) > 14) killEnt(i);
  }
}
function interact(e) {
  const px = P.x, pw = 0.36;
  const overZ = Math.abs(e.z) < (e.hl || 0) + 0.55;
  if (e.type === 'power') {
    if (!e.got && Math.abs(e.z) < 1.3 && Math.abs(e.x - px) < (PW.magnet > 0 ? 2.5 : 1.15) && Math.abs(e.y - (P.y + 0.95)) < 1.5) { e.got = true; e.obj.visible = false; givePower(e.kind); }
    return;
  }
  if (e.type === 'bolt') {
    if (!e.got && Math.abs(e.z) < (PW.magnet > 0 ? 2.5 : 1.1) && Math.abs(e.x - px) < (fever > 0 || PW.magnet > 0 ? 3.4 : 0.95) && Math.abs(e.y - (P.y + 0.95)) < 1.3) {
      e.got = true; e.obj.visible = false;
      charge(1.2); addScore(15); stats.bolts++;
      emit(6, e.x, e.y, 0, { color: '#ffd23f', speed: 2, life: 0.35, size: 0.2 });
      Snd.bolt(stats.bolts);
    }
    return;
  }
  if (e.ramp) {
    if (Math.abs(e.x - px) >= e.hw + 0.1) e.onRamp = false;
    else if (P.y < 1.3) {
      const lz = -e.z; // player position in ramp local z
      if (lz <= 2.2 && lz >= -2.2) {
        const sy = 1.15 * (2.2 - lz) / 4.4;
        if (P.y <= sy + 0.15) { P.y = sy; P.vy = 0; P.ground = true; e.onRamp = true; }
      } else if (lz < -2.2 && e.onRamp && !e.launched) {
        e.launched = true; e.onRamp = false;
        P.vy = 14; P.ground = false; P.flip = -1; P.y = 1.15; P.bigAir = true;
        stats.ramps++;
        Snd.ramp();
        popAt('とべ！', 't', px, 3, 0);
        emit(20, px, 1.2, 0, { color: '#4fe3d6', speed: 4, life: 0.5, size: 0.22 });
      }
    }
    return;
  }
  if (e.type === 'target' || e.type === 'deco' || e.fly) return;
  if (e.type === 'strike' && !e.solid) { if (e.struck && !e.passed && e.z - e.hl > 0.6) { e.passed = true; if (!e.hit && e.minGap < 0.9) nearMiss(e); } return; }
  if (overZ && !e.hit) {
    const gap = Math.abs(e.x - px) - (e.hw + pw);
    if (gap < 0) {
      if (e.type === 'car' && fever <= 0 && !P.ride && !P.ground && P.vy <= 0 && P.y >= e.h - 0.45 && Math.abs(e.x - px) < e.hw + 0.15) mount(e);
      else if (P.ride === e) {}
      else if (P.y < e.h - 0.08) {
        e.hit = true;
        if (e.soft) {
          e.fly = { vx: Math.sign(e.x - px || 1) * rand(2, 5), vy: rand(5, 8), rx: rand(-8, 8), rz: rand(-8, 8) };
          charge(-4, -0.5); breakCombo(); Snd.cone();
          popAt('コーン！', 'c', e.x, 1.6, e.z);
        } else if (fever > 0 && e.type === 'car') smash(e);
        else if (fever > 0) { e.fly = { vx: rand(-4, 4), vy: 8, rx: 5, rz: 3 }; addScore(80); Snd.smash(); }
        else crash(e);
      } else e.over = true;
    } else e.minGap = Math.min(e.minGap, gap);
  }
  if (!e.passed && e.z - (e.hl || 0) > 0.6) {
    e.passed = true;
    if (!e.hit) {
      if (e.over && e.solid) {
        const big = e.type === 'car';
        addScore(big ? 200 : 80); bumpCombo(); feed(big ? 14 : 6);
        if (big) { stats.overs++; popAt('飛びこえ！', 'y', px, 3.4, 0, '+200'); Snd.near(combo); }
      } else if (e.near && e.minGap < 0.9) nearMiss(e);
    }
  }
}
function updatePlayer(dt) {
  let s = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (state !== 'play') s = 0;
  const lat = 1 + Math.max(0, speed - 40) * 0.011; // dodge faster sideways at high speed
  const tv = s * (P.ground ? 14 : 10.5) * lat;
  P.vx = damp(P.vx, tv, (P.ground ? 11 : 6) * lat, dt);
  P.x += P.vx * dt;
  if (P.x > XMAX) { P.x = XMAX; P.vx = 0; }
  if (P.x < -XMAX) { P.x = -XMAX; P.vx = 0; }
  P.buf = Math.max(0, P.buf - dt);
  if (!P.ground) {
    P.vy -= 25 * dt;
    P.y += P.vy * dt;
    if (P.flip >= 0) {
      P.flip += dt / 0.4;
      if (P.flip >= 1) { P.flip = -1; scoreFlip(P.bigAir); }
    }
    if (P.y <= 0) {
      P.y = 0; P.ground = true;
      if (P.flip >= 0 && P.flip < 0.55) {
        // botched landing
        P.flip = -1; charge(-10, -1); breakCombo(); slowT = 0.6; shake = 0.4;
        pop('着地失敗！', 'c', innerWidth / 2, innerHeight * 0.45, '-10⚡'); Snd.crash(0.5);
      } else {
        if (P.flip >= 0.55) { P.flip = -1; scoreFlip(P.bigAir); }
        P.bigAir = false;
        P.land = 0.25; Snd.land();
        emit(12, P.x, 0.2, 0.4, { color: '#4fe3d6', speed: 3, life: 0.4, size: 0.2 });
      }
      P.vy = 0;
      if (P.buf > 0) { P.buf = 0; jump(); }
    }
  } else if (P.ride) {
    const e = P.ride;
    P.y = e.h; P.vy = 0; P.rideT += dt;
    addScore(45 * dt); charge(2.5 * dt); feed(5 * dt);
    if (Math.abs(P.x - e.x) > e.hw + 0.3 || !ents.includes(e) || e.fly) dismount(false);
    else if (P.rideT > 3) { dismount(true); P.bigAir = true; }
  } else if (P.y > 0) {
    // left a ramp without launching
    let onRamp = false;
    for (const e of ents) if (e.ramp && e.onRamp && Math.abs(e.z) < 2.4) onRamp = true;
    if (!onRamp) P.ground = false;
  }
  P.inv = Math.max(0, P.inv - dt);
  P.throwT = Math.max(0, P.throwT - dt);
  P.land = Math.max(0, P.land - dt);
}
function poseRider(dt) {
  player.position.set(P.x, P.y + 0.06 + Math.sin(T0 * 7) * 0.035, 0);
  boardGlow.position.x = pShadow.position.x = P.x;
  const hgt = clamp(P.y / 4, 0, 1);
  pShadow.scale.set(1.6 * (1 - hgt * 0.5), 1, 2.6 * (1 - hgt * 0.5));
  pShadow.position.y = boardGlow.position.y = P.ride ? P.ride.h + 0.03 : 0.03;
  boardGlow.material.opacity = (0.85 - hgt * 0.6) * (state === 'play' || state === 'count' ? 1 : 0.7);
  boardGlow.material.color.set(fever > 0 ? '#ffd23f' : trailHex());
  thrusterMat.emissive.set(fever > 0 ? '#ffd23f' : trailHex());
  if (shieldMesh) { shieldMesh.visible = PW.shield; shieldMesh.position.set(P.x, P.y + 1.1, 0); shieldMesh.rotation.y = T0 * 2; shieldMesh.scale.setScalar(1.25 + Math.sin(T0 * 6) * 0.04); }
  rig.rotation.z = damp(rig.rotation.z, clamp(-P.vx * 0.03, -0.6, 0.6), 14, dt);
  rig.rotation.y = damp(rig.rotation.y, clamp(-P.vx * 0.01, -0.3, 0.3), 14, dt);
  rig.rotation.x = P.flip >= 0 ? -P.flip * TAU : damp(rig.rotation.x, P.ground ? 0 : -0.15, 8, dt);
  const crouch = P.land > 0 ? P.land * 1.2 : P.ground ? 0 : -0.05;
  rider.position.y = 0.51 - crouch * 0.4;
  rider.scale.y = 1 - crouch * 0.25;
  const air = !P.ground;
  if (P.throwT > 0) { armR.rotation.x = damp(armR.rotation.x, -2.6, 25, dt); armR.rotation.z = 0.4; }
  else { armR.rotation.x = damp(armR.rotation.x, air ? -1.4 : -0.6 + Math.sin(T0 * 3) * 0.08, 8, dt); armR.rotation.z = damp(armR.rotation.z, 0, 8, dt); }
  armL.rotation.x = damp(armL.rotation.x, air ? 1.5 : 0.9 + Math.sin(T0 * 3 + 1) * 0.08, 8, dt);
  player.visible = P.inv <= 0 || Math.floor(T0 * 16) % 2 === 0;
}
let camLook = new THREE.Vector3(), camPos = new THREE.Vector3(0, 3, 7);
function updateCamera(dt) {
  let tp, tl;
  if (state === 'title' || state === 'boot') {
    const a = T0 * 0.25, tall = camera.aspect < 0.9;
    tp = tall ? new THREE.Vector3(-1.3 + Math.sin(a) * 0.3, 1.5, 4.6 + Math.cos(a) * 0.3) : new THREE.Vector3(-2.9 + Math.sin(a) * 0.5, 1.25 + Math.sin(T0 * 0.4) * 0.15, 3.6 + Math.cos(a) * 0.4);
    tl = tall ? new THREE.Vector3(-0.3, 2.9, -8) : new THREE.Vector3(-1.7, 2.3, -8);
    camPos.lerp(tp, 1 - Math.exp(-2 * dt));
    camLook.lerp(tl, 1 - Math.exp(-2 * dt));
  } else {
    tp = new THREE.Vector3(P.x * 0.55, 2.8 + P.y * 0.45, 6.2 - (fever > 0 ? 0.6 : 0));
    tl = new THREE.Vector3(P.x * 0.72, 1.3 + P.y * 0.3, -12);
    const k = state === 'count' ? 2.2 : 7;
    camPos.lerp(tp, 1 - Math.exp(-k * dt));
    camLook.lerp(tl, 1 - Math.exp(-k * dt));
  }
  camera.position.copy(camPos);
  if (shake > 0) { camera.position.x += rand(-1, 1) * shake * 0.35; camera.position.y += rand(-1, 1) * shake * 0.3; shake = Math.max(0, shake - dt * 1.6); }
  camera.lookAt(camLook);
  if (state === 'play' || state === 'count') camera.rotation.z += -P.vx * 0.003;
  const tf = baseFov + (state === 'play' ? clamp((speed - 30) * 0.4, 0, 14) + (fever > 0 ? 6 : 0) : 0);
  camera.fov = damp(camera.fov, tf, 4, dt);
  camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  skyline.position.x = camera.position.x;
}
function scrollWorld(d) {
  for (const it of env) {
    const o = it.obj;
    o.position.z += d;
    if (o.position.z - it.half > ENV_FRONT) o.position.z -= ENV_SPAN;
  }
  T.road.offset.y += d / 16;
  T.walk.offset.y += d / 3;
}
function applyPalette(dt) {
  const i = computePalette(mode === 'storm' && state !== 'title' ? 1000 : dist);
  skyMat.uniforms.sunPow.value = PAL.sunPow;
  scene.fog.color.copy(PAL.mid);
  hemi.color.copy(PAL.hemiS); hemi.groundColor.copy(PAL.hemiG); hemi.intensity = PAL.hemi + flashT * 2.5;
  sunL.color.copy(PAL.dir); sunL.intensity = PAL.dirI;
  fillL.intensity = 0.35 + PAL.hemi * 0.2;
  for (const m of winMats) m.emissiveIntensity = PAL.win;
  for (const m of lampMats) m.emissiveIntensity = 0.4 + PAL.lamp * 1.5;
  for (const m of signMats) m.emissiveIntensity = 0.25 + PAL.lamp * 0.55;
  for (const m of mats.shops) m.emissiveIntensity = 0.12 + PAL.lamp * 0.3 - (fever > 0 ? 0.1 : 0);
  for (const m of glowMats) m.opacity = PAL.lamp * 0.45;
  skyline.material.color.copy(PAL.mid).lerp(PAL.top, 0.45).multiplyScalar(0.72);
  if (bloom) bloom.strength = PAL.bloom + (fever > 0 ? 0.12 : 0);
  skyMat.uniforms.flash.value = flashT;
  flashT = Math.max(0, flashT - dt * 3);
  if (PAL.rain > 0.5 && state === 'play') {
    thunderT -= dt;
    if (thunderT <= 0) { flashT = 1; thunderT = rand(4, 9); setTimeout(() => Snd.thunder(), rand(150, 700)); }
  }
  if (state === 'play' && i !== distIdx && mode !== 'storm') {
    distIdx = i;
    if (i > 0) {
      $('distN').textContent = `第${i + 1}区`;
      $('distT').textContent = DISTRICTS[i % 4].name + (i >= 4 ? '（はやい！）' : '');
      const d = $('district'); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on');
      Snd.district();
    }
  }
}
function updatePackages(dt) {
  for (let i = packages.length - 1; i >= 0; i--) {
    const p = packages[i];
    p.t += dt / p.dur;
    const e = p.ord.target;
    const t = clamp(p.t, 0, 1);
    p.obj.position.set(lerp(p.sx, e.x - 0.6 * e.side, t), lerp(p.sy, 1.1, t) + Math.sin(t * Math.PI) * 2.4, lerp(0, e.z, t));
    p.obj.rotation.set(t * 9, t * 6, 0);
    if (p.t >= 1) { scene.remove(p.obj); (pools.pkg || (pools.pkg = [])).push(p.obj); packages.splice(i, 1); landPackage(p); }
  }
}

// ================================================================ speed lines overlay
const lines = Array.from({ length: 60 }, () => ({ a: rand(0, TAU), r: rand(0.3, 1), l: rand(0.08, 0.25), s: rand(0.6, 1.4) }));
function drawFx(dt) {
  const w = fx.width, h = fx.height;
  fxg.clearRect(0, 0, w, h);
  const amt = state === 'play' ? clamp((speed - 30) / 18, 0, 1) * 0.55 + (fever > 0 ? 0.5 : 0) : 0;
  if (amt <= 0.01) return;
  const cx = w / 2, cy = h * 0.42, R = Math.hypot(w, h) * 0.55;
  fxg.lineCap = 'round';
  for (const l of lines) {
    l.r += dt * l.s * 2.2;
    if (l.r > 1.1) { l.r = rand(0.35, 0.6); l.a = rand(0, TAU); }
    const r0 = l.r * R, r1 = (l.r + l.l) * R;
    fxg.strokeStyle = fever > 0 ? `rgba(255,214,80,${0.55 * amt})` : `rgba(255,250,240,${0.45 * amt})`;
    fxg.lineWidth = (fever > 0 ? 4 : 2.5) * (w / innerWidth);
    fxg.beginPath();
    fxg.moveTo(cx + Math.cos(l.a) * r0, cy + Math.sin(l.a) * r0);
    fxg.lineTo(cx + Math.cos(l.a) * r1, cy + Math.sin(l.a) * r1);
    fxg.stroke();
  }
}

// ================================================================ HUD
const hud = { score: '', dist: '', bat: -1, fev: -1, combo: -1 };
function updateHud() {
  const s = yen(score);
  if (s !== hud.score) $('score').textContent = hud.score = s;
  const d = Math.floor(dist) + ' m ・ 時速 ' + Math.round(speed * 3.6) + ' km' + (jam ? ' ・ ' + ['', '渋滞', '大渋滞', '超・大渋滞'][jam] + 'ゾーン' : '');
  if (d !== hud.dist) $('dist').textContent = hud.dist = d;
  const b = mode === 'rush' ? Math.ceil(timeLeft * 10) : Math.round(battery);
  if (b !== hud.bat) {
    hud.bat = b;
    const pct = mode === 'rush' ? clamp(timeLeft / 60 * 100, 0, 100) : b;
    $('batFill').style.width = `calc(${pct}% - 4px)`;
    $('bat').classList.toggle('low', mode === 'rush' ? timeLeft < 10 : b < 25);
    $('batTxt').textContent = mode === 'rush' ? `のこり ${timeLeft.toFixed(1)}秒` : mode === 'free' ? '練習中' : '';
  }
  const f = Math.round(fever > 0 ? (fever / 7) * 100 : feverG);
  if (f !== hud.fev) { hud.fev = f; $('fevFill').style.width = f + '%'; $('fev').classList.toggle('full', fever > 0); }
  if (combo !== hud.combo) { hud.combo = combo; $('comboN').textContent = combo; $('mult').textContent = '×' + mult(); $('combo').classList.toggle('on', combo >= 2); }
  const vig = $('vig');
  if (vig.className !== 'hurt') vig.className = fever > 0 ? 'fever' : (mode === 'rush' ? timeLeft < 10 : battery < 25) && state === 'play' ? 'low' : '';
  // order + reticle
  const ret = $('reticle');
  if (order && !order.thrown && state === 'play') {
    const e = order.target;
    const m = Math.max(0, Math.round(-e.z));
    $('orderDist').textContent = m + 'm';
    const t = -e.z / Math.max(speed, 1);
    $('order').classList.toggle('hot', t < 1.6);
    if (t < 2.4 && t > 0) {
      const [sx, sy, vis] = toScreen(e.x - 0.6 * e.side, 1.4, e.z);
      ret.style.opacity = vis ? 1 : 0;
      ret.style.transform = `translate(${sx}px,${sy}px)`;
      const sc = clamp(t / IDEAL, 0.25, 3.5);
      $('retOuter').style.transform = `translate(-50%,-50%) scale(${sc})`;
      ret.classList.toggle('ok', Math.abs(t - IDEAL) <= 0.1);
      $('retKey').textContent = t > 1.6 ? 'もうすぐ…' : lastInput === 'touch' ? '「投げる」をタップ' : 'F か ↓ で投げる！';
    } else ret.style.opacity = 0;
  } else ret.style.opacity = 0;
}

const mkPool = [];
function updateMarkers() {
  let n = 0;
  if (state === 'play') {
    const list = [];
    for (const e of ents) {
      if (!(e.jumpable || (e.type === 'strike' && !e.struck)) || e.passed || e.fly || e.hit) continue;
      const t = -(e.z + (e.hl || 0)) / Math.max(1, speed * e.k);
      if (t < 0.15 || t > 2.3) continue;
      list.push([t, e]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [t, e] of list.slice(0, 7)) {
      let m = mkPool[n];
      if (!m) { m = document.createElement('div'); $('marks').appendChild(m); mkPool.push(m); }
      const jumpy = e.jumpable;
      const mine = Math.abs(e.x - P.x) < (e.hw || 0) + 0.7 && !(e.over);
      const [sx, sy, vis] = toScreen(e.x, (jumpy ? 1.2 : 0.4) + 0.6, e.z + (e.hl || 0));
      m.className = 'mk ' + (jumpy ? 'j' : 'c') + (mine ? ' hot' : '');
      m.textContent = jumpy ? '↑' : '雷';
      const sc = clamp(1.25 - t * 0.35, 0.55, 1.2) * (mine ? 1.25 : 1);
      m.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%) scale(${sc})`;
      m.style.opacity = vis ? clamp((2.3 - t) * 1.5, 0, 1) * (mine ? 1 : 0.75) : 0;
      m.hidden = false;
      n++;
    }
  }
  for (let i = n; i < mkPool.length; i++) mkPool[i].hidden = true;
}
// ================================================================ power-ups
const POWERS = {
  magnet: { name: '磁石', glyph: '磁', col: '#ff5a5f', dur: 7, sub: '⚡を吸い寄せる' },
  shield: { name: 'バリア', glyph: '盾', col: '#4fe3d6', dur: 0, sub: '1回だけ衝突を防ぐ' },
  double: { name: 'チップ2倍', glyph: '倍', col: '#8fd16a', dur: 8, sub: 'もらえるチップが2倍' },
};
const PW = { magnet: 0, shield: false, double: 0 };
let lastStrikeAt = 0, lastPowerAt = 0, shieldMesh = null;
const pwTex = {};
function buildPower(kind) {
  const d = POWERS[kind];
  if (!pwTex[kind]) {
    pwTex[kind] = ctex(128, 128, (g, w) => {
      g.fillStyle = '#22123a'; g.beginPath(); g.arc(w / 2, w / 2, 60, 0, TAU); g.fill();
      g.fillStyle = d.col; g.beginPath(); g.arc(w / 2, w / 2, 52, 0, TAU); g.fill();
      g.fillStyle = '#22123a'; g.font = `62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.glyph, w / 2, w / 2 + 4);
    });
  }
  const g = new THREE.Group();
  const face = mesh(G.plane, MB({ map: pwTex[kind], transparent: true }), 1.3, 1.3, 1);
  const ring = mesh(new THREE.TorusGeometry(0.9, 0.07, 8, 32), M({ color: d.col, emissive: d.col, emissiveIntensity: 2 }));
  const glow = mesh(G.plane, MB({ map: T.glow, color: d.col, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), 3, 3, 1, 0, 0, -0.05);
  g.add(glow, face, ring, mesh(G.floor, MB({ map: T.glow, color: d.col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), 2.5, 1, 2.5, 0, -1.15, 0));
  g.userData.ring = ring;
  return g;
}
function spawnPower(kind, x, extra) {
  return spawnStatic('power', 'pw_' + kind, () => buildPower(kind), x, extra, { kind, y: 1.2, by: 1.2, hw: 0.6, hl: 0.6 });
}
function givePower(kind) {
  const d = POWERS[kind];
  stats.powers++;
  if (kind === 'shield') PW.shield = true; else PW[kind] = d.dur;
  pop(d.name + '！', 't big', innerWidth / 2, innerHeight * 0.36, d.sub);
  emit(24, P.x, 1.3, 0, { color: d.col, speed: 5, life: 0.5, size: 0.26 });
  Snd.power();
  renderPw();
}
function resetPowers() { PW.magnet = 0; PW.shield = false; PW.double = 0; lastPowerAt = 0; lastStrikeAt = 0; renderPw(); }
let pwKey = '';
function tickPowers(dt) {
  if (PW.magnet > 0) PW.magnet = Math.max(0, PW.magnet - dt);
  if (PW.double > 0) PW.double = Math.max(0, PW.double - dt);
  renderPw();
}
function renderPw() {
  const items = [];
  if (PW.magnet > 0) items.push(['magnet', Math.ceil(PW.magnet) + '秒']);
  if (PW.double > 0) items.push(['double', Math.ceil(PW.double) + '秒']);
  if (PW.shield) items.push(['shield', 'ON']);
  const k = items.map((i) => i.join()).join('|');
  if (k === pwKey) return;
  pwKey = k;
  $('pw').innerHTML = items.map(([id, t]) => `<span style="--c:${POWERS[id].col}"><b>${POWERS[id].glyph}</b>${POWERS[id].name} ${t}</span>`).join('');
}
function buildShield() {
  shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#4fe3d6', transparent: true, opacity: 0.22, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  shieldMesh.visible = false;
  scene.add(shieldMesh);
}

// ================================================================ missions
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MISSIONS = [
  { id: 'perfect', text: (n) => `PERFECT配達 ${n}回`, get: () => stats.perfect, n: { normal: 4, storm: 4, rush: 3, free: 3 } },
  { id: 'deliv', text: (n) => `配達 ${n}件`, get: () => stats.deliv, n: { normal: 7, storm: 6, rush: 5, free: 5 } },
  { id: 'near', text: (n) => `スレスレ ${n}回`, get: () => stats.near, n: { normal: 15, storm: 18, rush: 8, free: 10 } },
  { id: 'flips', text: (n) => `宙返り ${n}回`, get: () => stats.flips, n: { normal: 4, storm: 4, rush: 2, free: 4 } },
  { id: 'ride', text: (n) => `車サーフィン ${n}回`, get: () => stats.rides, n: { normal: 2, storm: 2, rush: 1, free: 2 } },
  { id: 'bolts', text: (n) => `⚡を${n}個集める`, get: () => stats.bolts, n: { normal: 100, storm: 90, rush: 60, free: 100 } },
  { id: 'dist', text: (n) => `${n}m 走る`, get: () => dist, n: { normal: 4000, storm: 4000, rush: 2200, free: 3000 } },
  { id: 'combo', text: (n) => `コンボ ${n} 達成`, get: () => maxCombo, n: { normal: 14, storm: 14, rush: 10, free: 12 } },
  { id: 'fever', text: (n) => `イナズマモード ${n}回`, get: () => stats.fevers, n: { normal: 2, storm: 2, rush: 1, free: 2 } },
  { id: 'power', text: (n) => `パワーアップを${n}個とる`, get: () => stats.powers, n: { normal: 2, storm: 2 } },
  { id: 'zap', text: (n) => `落雷スレスレ ${n}回`, get: () => stats.zap, n: { storm: 6 } },
];
let missions = [];
function pickMissions() {
  const pool = MISSIONS.filter((m) => m.n[mode]).sort(() => Math.random() - 0.5);
  if (mode === 'storm') pool.sort((a, b) => (b.id === 'zap') - (a.id === 'zap'));
  missions = pool.slice(0, 3).map((m) => ({ ...m, n: m.n[mode], text: m.text(m.n[mode]), done: false, reward: mode === 'rush' ? 1500 : 2500, shown: -1 }));
  $('missions').innerHTML = missions.map((m, i) => `<li id="ms${i}"><i></i><span>${esc(m.text)}</span><b></b></li>`).join('');
  checkMissions(true);
}
function checkMissions(force) {
  missions.forEach((m, i) => {
    const v = Math.floor(Math.min(m.get(), m.n));
    if (!m.done && v >= m.n) {
      m.done = true;
      score += m.reward;
      pop('ミッション達成！', 'y big', innerWidth / 2, innerHeight * 0.3, `${m.text}  +${yen(m.reward)}`);
      Snd.mission();
    }
    if (force || v !== m.shown || m.done !== m.wasDone) {
      m.shown = v; m.wasDone = m.done;
      const li = $('ms' + i);
      if (li) { li.classList.toggle('ok', m.done); li.lastChild.textContent = m.done ? '達成' : m.id === 'dist' ? `${v}/${m.n}` : `${v}/${m.n}`; }
    }
  });
}

// ================================================================ wallet + garage
let wallet = store.get('iz_wallet', 0);
const SHOP = {
  board: { label: 'ボード', items: [
    { id: 'b0', name: 'イナズマ', price: 0, a: '#2a1d45', b: '#ffd23f' },
    { id: 'b1', name: 'サクラ', price: 30000, a: '#ffd1e0', b: '#ff5a8a' },
    { id: 'b2', name: 'ミント', price: 30000, a: '#1f5c55', b: '#a6fff0' },
    { id: 'b3', name: '金ぱく', price: 120000, a: '#3a2a10', b: '#ffcf4a' },
  ] },
  jacket: { label: 'ジャケット', items: [
    { id: 'j0', name: 'あか', price: 0, a: '#ff5a5f' },
    { id: 'j1', name: 'あお', price: 40000, a: '#3d7bf0' },
    { id: 'j2', name: 'みどり', price: 40000, a: '#3bb273' },
    { id: 'j3', name: 'くろ', price: 60000, a: '#2e2a36' },
  ] },
  trail: { label: 'ひかりの帯', items: [
    { id: 't0', name: 'シアン', price: 0, a: '#4fe3d6' },
    { id: 't1', name: 'ほのお', price: 60000, a: '#ff7a2f' },
    { id: 't2', name: 'すみれ', price: 60000, a: '#b48cff' },
    { id: 't3', name: 'にじいろ', price: 150000, a: 'rainbow' },
  ] },
};
let owned = store.get('iz_owned', ['b0', 'j0', 't0']);
let equip = store.get('iz_equip', { board: 'b0', jacket: 'j0', trail: 't0' });
const findItem = (cat, id) => SHOP[cat].items.find((i) => i.id === id) || SHOP[cat].items[0];
const rainbow = new THREE.Color();
function trailHex() {
  const t = findItem('trail', equip.trail);
  if (t.a !== 'rainbow') return t.a;
  return '#' + rainbow.setHSL((T0 * 0.25) % 1, 0.9, 0.62).getHexString();
}
function applySkin() {
  if (!PM.ink) return;
  const b = findItem('board', equip.board);
  PM.ink.color.set(b.a); PM.yel.color.set(b.b);
  PM.yel.metalness = b.id === 'b3' ? 0.7 : 0; PM.yel.roughness = b.id === 'b3' ? 0.25 : 0.45;
  PM.jacket.color.set(findItem('jacket', equip.jacket).a);
}
function renderGarage() {
  $('gWallet').textContent = yen(wallet);
  $('gList').innerHTML = Object.entries(SHOP).map(([cat, c]) => `<h3>${c.label}</h3><div class="gRow">${c.items.map((it) => {
    const has = owned.includes(it.id), on = equip[cat] === it.id;
    const sw = it.a === 'rainbow' ? 'conic-gradient(#ff5a5f,#ffd23f,#8fd16a,#4fe3d6,#7b4bd6,#ff5a5f)' : it.b ? `linear-gradient(135deg,${it.a} 50%,${it.b} 50%)` : it.a;
    const st = on ? '使用中' : has ? 'つかう' : wallet >= it.price ? yen(it.price) : `あと${yen(it.price - wallet)}`;
    return `<button data-c="${cat}" data-i="${it.id}" class="${on ? 'on' : ''} ${!has && wallet < it.price ? 'lock' : ''}" aria-pressed="${on}"><i style="background:${sw}"></i><b>${it.name}</b><span>${st}</span></button>`;
  }).join('')}</div>`).join('');
}
$('gList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  const cat = b.dataset.c, it = findItem(cat, b.dataset.i);
  Snd.init();
  if (!owned.includes(it.id)) {
    if (wallet < it.price) { Snd.whiff(); return; }
    wallet -= it.price; owned.push(it.id);
    store.set('iz_wallet', wallet); store.set('iz_owned', owned);
    Snd.buy();
  } else Snd.order();
  equip[cat] = it.id; store.set('iz_equip', equip);
  applySkin(); renderGarage();
  $('gList').querySelector(`[data-i="${it.id}"]`).focus();
});
$('garageBtn').onclick = () => { renderGarage(); show('title', false); show('garage', true); $('gClose').focus(); };
$('gClose').onclick = () => { show('garage', false); show('title', true); $('walletT').textContent = yen(wallet); $('garageBtn').focus(); };

// ================================================================ main loop
let last = performance.now();
let fpsAcc = 0, fpsN = 0, lowFpsT = 0;
function step(dt) {
  T0 += dt;
  let scroll = 0;
  if (state === 'play') {
    const diff = clamp(dist / 4000, 0, 1);
    const lap = Math.floor(dist / (DLEN * 4));
    // speed keeps climbing with time on the board (about +19 every minute)
    let ts = mode === 'free' ? lerp(30, 42, diff) : Math.min(125, 38 + runT * (mode === 'rush' ? 0.42 : 0.32));
    if (fever > 0) ts *= 1.22;
    if (slowT > 0) ts *= 0.55;
    speed = damp(speed, ts, slowT > 0 ? 6 : 1.6, dt);
    scroll = speed * dt;
    dist += scroll;
    if (mode === 'rush') { timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; gameOver(); return; } }
    else if (mode === 'free') battery = 100;
    else if (fever <= 0) battery -= drainRate() * dt;
    slowT = Math.max(0, slowT - dt);
    runT += dt;
    tickPowers(dt);
    checkMissions();
    if (flipChainT > 0) { flipChainT -= dt; if (flipChainT <= 0) flipChain = 0; }
    if (fever > 0) { fever -= dt; feverG = (fever / 7) * 100; if (fever <= 0) { fever = 0; feverG = 0; pop('イナズマ終了', 't', innerWidth / 2, innerHeight * 0.4); } }
    if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
    checkJam();
    if (dist >= nextRow) spawnRow();
    if (!order && dist >= nextOrder) spawnOrder();
    if (order && !order.thrown && order.target.z > -0.5) missOrder();
    if (battery <= 0 && mode !== 'rush') { battery = 0; gameOver(); }
  } else if (state === 'title' || state === 'boot') {
    speed = damp(speed, 13, 2, dt);
    scroll = speed * dt;
    dist += 0; // keep the palette on the sunset street
  } else if (state === 'count') {
    speed = damp(speed, 24, 2, dt);
    scroll = speed * dt;
  } else if (state === 'over') {
    speed = damp(speed, 0, 1.5, dt);
    scroll = speed * dt;
  }
  // bend of the street
  const bd = state === 'title' || state === 'boot' ? T0 * 6 : dist;
  U.bend.value.set(0.00055 * Math.sin(bd / 230) + 0.00028 * Math.sin(bd / 87 + 1), -0.00008 + 0.00016 * Math.sin(bd / 160));
  skyMat.uniforms.sunDir.value.set(-0.25 - U.bend.value.x * 300, 0.07, -1).normalize();
  scrollWorld(scroll);
  if (state !== 'paused') updateEntities(dt);
  updatePlayer(dt);
  poseRider(dt);
  updatePackages(dt);
  updateParticles(dt, scroll);
  updateRain(dt);
  updateTrail();
  applyPalette(dt);
  updateCamera(dt);
  drawFx(dt);
  if (state === 'play') updateHud();
  updateMarkers();
  Snd.tick(speed, state);
}
// split each frame so nothing is skipped over at high speed (≤0.6 m per step)
function tick(dt) {
  const n = Math.max(1, Math.ceil(dt / 0.017), Math.ceil((dt * speed) / 0.6));
  for (let i = 0; i < n; i++) step(dt / n);
}
function render() {
  if (quality === 'high') composer.render();
  else renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  if (state === 'paused' || window.__izManual) { render(); return; }
  tick(Math.min(0.05, raw));
  render();
  // adaptive quality: drop bloom if the device struggles
  if (state === 'play' && quality === 'high') {
    fpsAcc += raw; fpsN++;
    if (fpsN >= 60) { if (fpsN / fpsAcc < 32) lowFpsT++; else lowFpsT = 0; fpsAcc = 0; fpsN = 0; if (lowFpsT >= 3) { setQuality('low'); pop('軽い画質に切り替えました', 't', innerWidth / 2, innerHeight * 0.3); } }
  }
}

// ================================================================ flow
function show(id, on) { $(id).hidden = !on; }
function toTitle() {
  state = 'title';
  clearEnts();
  for (const p of packages) scene.remove(p.obj);
  packages.length = 0;
  Object.assign(P, { ride: null, x: 0, vx: 0, y: 0, vy: 0, lane: 1.5, ground: true, flip: -1, inv: 0 });
  dist = 0; distIdx = -1; fever = 0; flashT = 0;
  show('title', true); show('hud', false); show('over', false); show('pause', false); show('tc', false);
  renderModes();
  $('walletT').textContent = yen(wallet);
  $('vig').className = '';
  Snd.music(false);
}
function startRun() {
  Snd.init();
  clearEnts();
  Object.assign(P, { ride: null, x: 0, vx: 0, y: 0, vy: 0, lane: 1, sw: 9, buf: 0, ground: true, flip: -1, flips: 0, inv: 0, land: 0 });
  runT = 0; jam = 0; flipChain = 0; resetPowers(); dist = 0; battery = 100; fever = 0; feverG = 0; score = 0; combo = 0; comboT = 0; maxCombo = 0; slowT = 0; distIdx = -1;
  stats = { deliv: 0, perfect: 0, miss: 0, near: 0, flips: 0, bolts: 0, crash: 0, smash: 0, overs: 0, ramps: 0, zap: 0, rides: 0, fevers: 0, powers: 0 };
  nextRow = 40; nextOrder = mode === 'rush' ? 60 : 140; order = null; thunderT = mode === 'storm' ? 2 : 6; timeLeft = 60;
  store.set('iz_mode', mode);
  $('order').classList.remove('on', 'hot');
  pickMissions();
  show('title', false); show('over', false); show('hud', true); show('tc', touchMode);
  hud.combo = -1; hud.bat = -1; hud.fev = -1;
  updateHud();
  state = 'count';
  let n = 3;
  const cd = $('count');
  const tickCd = () => {
    if (state !== 'count') return;
    cd.innerHTML = '';
    const s = document.createElement('span');
    s.textContent = n > 0 ? n : 'GO!';
    cd.appendChild(s);
    Snd.count(n);
    if (n > 0) { n--; setTimeout(tickCd, 700); }
    else {
      state = 'play'; speed = Math.max(speed, 36);
      Snd.music(true);
      setTimeout(() => { if (cd.firstChild === s) cd.innerHTML = ''; }, 800);
      const d = $('district'); const mm = MODES.find((m) => m.id === mode);
      $('distN').textContent = mode === 'normal' ? '第1区' : mm.name; $('distT').textContent = mode === 'normal' ? DISTRICTS[0].name : mode === 'rush' ? '60秒で稼げ！' : mode === 'storm' ? '落雷に気をつけろ' : 'のんびり練習';
      d.classList.remove('on'); void d.offsetWidth; d.classList.add('on');
      distIdx = 0;
    }
  };
  tickCd();
}
function gameOver() {
  state = 'over';
  Snd.music(false);
  Snd.over();
  $('order').classList.remove('on', 'hot');
  $('reticle').style.opacity = 0;
  const mm = MODES.find((m) => m.id === mode);
  const final = Math.floor(score + (mode === 'rush' ? 0 : dist * 2));
  const earned = mode === 'free' ? 0 : final;
  wallet += earned; store.set('iz_wallet', wallet);
  $('missionRes').innerHTML = missions.map((m) => `<li class="${m.done ? 'ok' : ''}"><i>${m.done ? '✓' : ''}</i>${esc(m.text)}<b>${m.done ? '+' + yen(m.reward) : Math.floor(Math.min(m.get(), m.n)) + '/' + m.n}</b></li>`).join('');
  $('walletRes').textContent = mode === 'free' ? 'おさんぽ便は貯金されません' : `貯金 +${yen(earned)}（合計 ${yen(wallet)}）`;
  const isBest = !!mm.key && final > bests[mode];
  if (isBest) { bests[mode] = final; store.set(mm.key, final); }
  // thresholds come from simulated beginner / average / skilled runs
  const th = { normal: [95000, 38000, 13000], rush: [21000, 12000, 7000], storm: [105000, 44000, 15000], free: [95000, 38000, 13000] }[mode];
  const rank = final >= th[0] ? 'S' : final >= th[1] ? 'A' : final >= th[2] ? 'B' : 'C';
  $('stamp').textContent = rank;
  $('finalScore').textContent = yen(final);
  $('newBest').hidden = !isBest;
  $('overWhy').textContent = mm.name + ' — ' + (mode === 'rush' ? '時間切れ！' : mode === 'free' ? 'おつかれさま' : mode === 'storm' ? `バッテリー切れ（落雷スレスレ ${stats.zap}回）` : 'バッテリー切れ・' + DISTRICTS[Math.floor(dist / DLEN) % 4].name + 'にて');
  const S = [
    ['走行距離', Math.floor(dist) + ' m'], ['配達', `${stats.deliv} 件`], ['PERFECT', `${stats.perfect} 回`], ['スレスレ', `${stats.near} 回`],
    ['宙返り', `${stats.flips} 回`], ['最大コンボ', `${maxCombo}`], ['車サーフィン', `${stats.rides} 回`], ['パワーアップ', `${stats.powers} 個`],
  ];
  $('stats').innerHTML = S.map(([a, b]) => `<li><span>${a}</span><b>${b}</b></li>`).join('');
  show('tc', false);
  setTimeout(() => {
    if (state !== 'over') return;
    show('over', true); show('hud', false);
    const st = $('stamp'); st.classList.remove('go'); void st.offsetWidth; st.classList.add('go');
    setTimeout(() => Snd.stamp(), 120);
    $('retryBtn').focus();
  }, 1100);
}
let prevState = 'play';
function pause(on) {
  if (on && (state === 'play' || state === 'count')) {
    if (state === 'count') return;
    prevState = state; state = 'paused'; show('pause', true); Snd.music(false); keys.left = keys.right = false;
    $('resumeBtn').focus();
  } else if (!on && state === 'paused') {
    show('pause', false); state = prevState; last = performance.now(); Snd.music(true);
  }
}
function setQuality(q) {
  quality = q; store.set('iz_q', q);
  $('qHi').setAttribute('aria-pressed', q === 'high'); $('qLo').setAttribute('aria-pressed', q === 'low');
  resize();
}

function renderModes() {
  $('modes').innerHTML = MODES.map((m) => `<button role="radio" aria-checked="${m.id === mode}" data-m="${m.id}"><b>${m.name}</b><span>${m.desc}</span><em>${m.key ? 'ベスト ' + yen(bests[m.id]) : 'スコアなし'}</em></button>`).join('');
}
$('modes').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-m]');
  if (!b) return;
  mode = b.dataset.m; store.set('iz_mode', mode); renderModes();
  $('modes').querySelector(`[data-m="${mode}"]`).focus();
  Snd.init(); Snd.order();
});
// pause menu: practice can end and show results
$('quitBtn').addEventListener('click', () => {});
// ================================================================ input
let touchMode = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
let lastInput = touchMode ? 'touch' : 'key';
if (touchMode) document.body.classList.add('touch');
addEventListener('keydown', (ev) => {
  const k = ev.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k) && state !== 'title') ev.preventDefault();
  lastInput = 'key';
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = true;
  if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = true;
  if (ev.repeat) return;
  if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') { if (state === 'play') jump(); }
  if (k === 'f' || k === 'F' || k === 'j' || k === 'J' || k === 'ArrowDown' || k === 's' || k === 'S' || k === 'Enter') { if (state === 'play') { ev.preventDefault(); throwPkg(); } }
  if (k === 'Escape' || k === 'p' || k === 'P') { state === 'paused' ? pause(false) : pause(true); }
  if (k === 'm' || k === 'M') toggleSound();
});
addEventListener('keyup', (ev) => {
  const k = ev.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
  if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
});
addEventListener('blur', () => { keys.left = keys.right = false; pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
for (const b of document.querySelectorAll('#tc button')) {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); b.classList.add('on');
    try { b.setPointerCapture(e.pointerId); } catch (er) {}
    lastInput = 'touch';
    if (k === 'left' || k === 'right') keys[k] = true;
    if (k === 'jump') jump();
    if (k === 'throw') throwPkg();
  });
  const up = () => { b.classList.remove('on'); if (k === 'left' || k === 'right') keys[k] = false; };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
}
addEventListener('touchstart', () => { lastInput = 'touch'; if (!touchMode) { touchMode = true; document.body.classList.add('touch'); if (state === 'play' || state === 'count') show('tc', true); } }, { passive: true });
$('startBtn').onclick = startRun;
$('howBtn').onclick = () => { show('how', true); $('howClose').focus(); };
$('howClose').onclick = () => { show('how', false); if (helpFrom === 'play' && state === 'paused') pause(false); else $('startBtn').focus(); helpFrom = null; };
$('retryBtn').onclick = startRun;
$('toTitleBtn').onclick = toTitle;
$('pauseBtn').onclick = () => pause(true);
let helpFrom = null;
$('helpBtn').onclick = () => { if (state === 'play') { pause(true); show('pause', false); helpFrom = 'play'; } else helpFrom = state; show('how', true); $('howClose').focus(); };
$('resumeBtn').onclick = () => pause(false);
$('quitBtn').onclick = () => { show('pause', false); toTitle(); };
$('qHi').onclick = () => setQuality('high');
$('qLo').onclick = () => setQuality('low');
$('sndBtn').onclick = toggleSound;
function toggleSound() {
  Snd.muted = !Snd.muted;
  store.set('iz_mute', Snd.muted);
  $('sndBtn').setAttribute('aria-pressed', !Snd.muted);
  $('sndBtn').textContent = Snd.muted ? '音なし' : '音あり';
  if (Snd.master) Snd.master.gain.value = Snd.muted ? 0 : 0.9;
}

// ================================================================ sound (all synthesized)
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const Snd = {
  ac: null, muted: store.get('iz_mute', false), playing: false, step: 0, nextT: 0,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const ac = this.ac;
    this.master = ac.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ac.destination);
    this.sfx = ac.createGain(); this.sfx.gain.value = 0.5; this.sfx.connect(this.master);
    this.mus = ac.createGain(); this.mus.gain.value = 0.0; this.mus.connect(this.master);
    const len = ac.sampleRate;
    this.nbuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.nbuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // board hum
    this.hum = ac.createOscillator(); this.hum.type = 'sawtooth'; this.hum.frequency.value = 60;
    this.humF = ac.createBiquadFilter(); this.humF.type = 'lowpass'; this.humF.frequency.value = 300;
    this.humG = ac.createGain(); this.humG.gain.value = 0;
    this.hum.connect(this.humF); this.humF.connect(this.humG); this.humG.connect(this.sfx); this.hum.start();
  },
  o(type, f, dur, v, f2, delay = 0, dest) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.02);
  },
  n(dur, v, type, f, f2, delay = 0, dest, q = 1) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + delay;
    const s = ac.createBufferSource(); s.buffer = this.nbuf;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },
  swish() { this.n(0.1, 0.18, 'bandpass', 1400, 3200, 0, null, 2); },
  bump() { this.o('square', 140, 0.06, 0.08); },
  jump() { this.o('square', 300, 0.16, 0.18, 720); this.n(0.15, 0.2, 'highpass', 2000, 6000); },
  flip() { this.n(0.4, 0.35, 'bandpass', 600, 3000, 0, null, 2); this.o('triangle', 500, 0.3, 0.12, 1200); },
  trick() { [76, 81, 88].forEach((m, i) => this.o('square', mtof(m), 0.12, 0.12, 0, i * 0.05)); },
  land() { this.o('sine', 140, 0.12, 0.35, 60); this.n(0.08, 0.2, 'lowpass', 800); },
  near(c) { const m = 79 + Math.min(12, c); this.o('sawtooth', mtof(m), 0.12, 0.13, mtof(m + 12)); this.n(0.18, 0.25, 'highpass', 4000, 9000); },
  bolt(i) { const sc = [0, 2, 4, 7, 9, 12, 14, 16]; this.o('sine', mtof(84 + sc[i % sc.length]), 0.1, 0.16); },
  throw() { this.n(0.25, 0.3, 'bandpass', 900, 2500, 0, null, 3); },
  whiff() { this.n(0.12, 0.12, 'bandpass', 700, 1200, 0, null, 3); },
  perfect() { [72, 76, 79, 84, 88].forEach((m, i) => this.o('triangle', mtof(m), 0.25, 0.16, 0, i * 0.055)); this.o('sine', mtof(96), 0.5, 0.06, 0, 0.27); },
  good() { [72, 79].forEach((m, i) => this.o('triangle', mtof(m), 0.2, 0.14, 0, i * 0.07)); },
  miss() { this.o('square', 220, 0.35, 0.12, 110); },
  order() { [88, 84].forEach((m, i) => this.o('sine', mtof(m), 0.16, 0.12, 0, i * 0.09)); },
  crash(s = 1) { this.n(0.6 * s, 0.7 * s, 'lowpass', 2400, 120); this.o('sine', 110, 0.4, 0.5 * s, 35); },
  cone() { this.o('square', 520, 0.08, 0.1, 380); this.n(0.1, 0.2, 'bandpass', 1200); },
  smash() { this.n(0.4, 0.5, 'lowpass', 3000, 200); this.o('square', 880, 0.2, 0.12, 1760); },
  ramp() { this.o('sawtooth', 200, 0.4, 0.12, 900); },
  fever() { this.o('sawtooth', 200, 0.7, 0.15, 1600); [60, 64, 67, 72].forEach((m, i) => this.o('square', mtof(m + 12), 0.5, 0.07, 0, 0.12 + i * 0.03)); },
  power() { [72, 79, 84, 91].forEach((m, i) => this.o('square', mtof(m), 0.12, 0.1, 0, i * 0.04)); },
  shieldBreak() { this.n(0.4, 0.5, 'highpass', 3000, 600); this.o('triangle', 1200, 0.3, 0.15, 300); },
  mission() { [76, 81, 85, 88].forEach((m, i) => this.o('triangle', mtof(m), 0.18, 0.13, 0, i * 0.07)); },
  buy() { [84, 88, 91, 96].forEach((m, i) => this.o('square', mtof(m), 0.1, 0.09, 0, i * 0.05)); },
  jam() { [0, 0.18, 0.36].forEach((d) => this.o('square', 440, 0.14, 0.14, 330, d)); this.n(0.5, 0.3, 'bandpass', 600, 300, 0.1); },
  zap() { this.n(0.5, 0.8, 'highpass', 6000, 800); this.o('sawtooth', 1800, 0.3, 0.2, 80); this.n(1.4, 0.7, 'lowpass', 1200, 60, 0.1); },
  thunder() { this.n(2.4, 0.9, 'lowpass', 900, 60); this.n(1.2, 0.4, 'lowpass', 3000, 200); },
  district() { [67, 72, 76, 79].forEach((m, i) => this.o('triangle', mtof(m), 0.3, 0.1, 0, i * 0.08)); },
  count(n) { this.o('square', n > 0 ? 660 : 1320, n > 0 ? 0.12 : 0.35, 0.15); },
  over() { [72, 67, 64, 60].forEach((m, i) => this.o('triangle', mtof(m), 0.35, 0.14, 0, i * 0.14)); },
  stamp() { this.n(0.15, 0.6, 'lowpass', 1500, 200); this.o('sine', 160, 0.15, 0.5, 70); },
  music(on) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.mus.gain.cancelScheduledValues(t);
    this.mus.gain.setTargetAtTime(on ? 0.2 : 0, t, on ? 0.3 : 0.15);
    if (on && !this.playing) { this.playing = true; this.step = 0; this.nextT = t + 0.1; }
    if (!on) setTimeout(() => { if (this.mus.gain.value < 0.02) this.playing = false; }, 600);
  },
  tick(spd, st) {
    if (!this.ac) return;
    const on = st === 'play';
    this.humG.gain.setTargetAtTime(on || st === 'count' ? 0.035 : 0, this.ac.currentTime, 0.2);
    this.hum.frequency.setTargetAtTime(45 + spd * 2.2, this.ac.currentTime, 0.2);
    this.humF.frequency.setTargetAtTime(200 + spd * 14, this.ac.currentTime, 0.2);
    if (!this.playing) return;
    const bpm = 132 + Math.min(20, dist / 200);
    const sp = 60 / bpm / 4;
    while (this.nextT < this.ac.currentTime + 0.15) { this.playStep(this.step, this.nextT); this.nextT += sp; this.step++; }
  },
  playStep(s, t) {
    const ac = this.ac, d = this.mus, i = s % 16, bar = Math.floor(s / 16) % 4;
    const CH = [[65, 69, 72, 76], [67, 71, 74, 77], [64, 67, 71, 74], [69, 72, 76, 79]]; // F G Em Am
    const BASS = [41, 43, 40, 45];
    const at = (fn) => { const dl = Math.max(0, t - ac.currentTime); fn(dl); };
    // kick
    if (i % 4 === 0) at((dl) => this.o('sine', 150, 0.22, 0.9, 42, dl, d));
    // clap
    if (i === 4 || i === 12) at((dl) => { this.n(0.16, 0.45, 'bandpass', 1500, 0, dl, d, 1.2); });
    // hats
    if (i % 2 === 1 || fever > 0) at((dl) => this.n(0.04, i % 4 === 2 ? 0.16 : 0.1, 'highpass', 8000, 0, dl, d));
    // bass
    if ([0, 3, 6, 8, 10, 11, 14].includes(i)) {
      const m = BASS[bar] + (i === 6 || i === 14 ? 12 : 0);
      at((dl) => { this.o('sawtooth', mtof(m), 0.16, 0.22, 0, dl, d); this.o('sine', mtof(m - 12), 0.18, 0.3, 0, dl, d); });
    }
    // arp
    const ap = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 3, 2, 1, 2];
    const m = CH[bar][ap[i]] + (fever > 0 ? 12 : 0);
    at((dl) => this.o(fever > 0 ? 'square' : 'triangle', mtof(m), 0.12, fever > 0 ? 0.07 : 0.1, 0, dl, d));
    // little lead every other cycle
    if (Math.floor(s / 64) % 2 === 1) {
      const LEAD = [[81, -1, 79, -1, 77, -1, 76, 77, -1, 76, 74, -1, 72, -1, -1, -1], [79, -1, 81, -1, 83, -1, 84, -1, 83, 81, -1, 79, -1, 76, -1, -1], [76, -1, 79, -1, 83, -1, 81, -1, 79, -1, 76, -1, 74, -1, 76, -1], [81, -1, -1, 84, -1, 83, 81, -1, 79, -1, 81, -1, -1, -1, -1, -1]];
      const ln = LEAD[bar][i];
      if (ln > 0) at((dl) => this.o('square', mtof(ln), 0.2, 0.06, 0, dl, d));
    }
  },
};
$('sndBtn').setAttribute('aria-pressed', !Snd.muted);
$('sndBtn').textContent = Snd.muted ? '音なし' : '音あり';
$('qHi').setAttribute('aria-pressed', quality === 'high');
$('qLo').setAttribute('aria-pressed', quality === 'low');

// ================================================================ boot
async function boot() {
  try {
    await Promise.race([Promise.all([document.fonts.load(`64px "Dela Gothic One"`), document.fonts.load(`800 20px "M PLUS Rounded 1c"`)]), new Promise((r) => setTimeout(r, 2500))]);
  } catch (e) {}
  buildTextures();
  buildGround();
  buildEnv();
  buildPlayer();
  buildTrail();
  buildParticles();
  buildRain();
  buildShield();
  buildCarMats();
  buildObsMats();
  buildCustMats();
  computePalette(0);
  applySkin();
  resize();
  camPos.set(-2.9, 1.3, 4); camLook.set(-2.3, 2.3, -8);
  toTitle();
  // warm up shaders for the traffic so the first car doesn't stutter
  const warm = [];
  for (const k of Object.keys(CARS)) warm.push(spawnCar(1, k, 0.7, 0));
  warm.push(spawnStatic('strike', 'strike', buildStrike, 0, 0, {}), spawnStatic('barrier', 'bar3', () => buildBarrier(3), 0, 0, {}), spawnStatic('cone', 'cone', buildCone, 0, 0, {}), spawnStatic('ramp', 'ramp', buildRamp, 0, 0, {}), spawnStatic('bolt', 'bolt', buildBolt, 0, 0, { y: 1 }), spawnStatic('target', 'cust', buildCustomer, 0, 0, {}));
  renderer.compile(scene, camera);
  clearEnts();
  requestAnimationFrame(frame);
  window.claude?.hot?.snapshot?.(() => ({ bests }));
}
window.__iz = { tick, set score(v) { score = v; }, get jam() { return jam; }, spawnPower, givePower, get PW() { return PW; }, get stats() { return stats; }, get fever() { return fever; }, get speed() { return speed; }, get score() { return score; }, get timeLeft() { return timeLeft; }, get combo() { return combo; }, get maxCombo() { return maxCombo; }, get feverG() { return feverG; },
  quick(m) { mode = m; startRun(); state = 'play'; speed = 36; distIdx = 0; $('count').innerHTML = ''; },
  final() { return Math.floor(score + (mode === 'rush' ? 0 : dist * 2)); }, get state() { return state; }, step, render, startRun, jump, throwPkg, keys, P, get dist() { return dist; }, set dist(v) { dist = v; }, get battery() { return battery; }, set battery(v) { battery = v; }, startFever, spawnOrder, ents, get order() { return order; }, gameOver };
boot();
