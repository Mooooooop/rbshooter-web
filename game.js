import * as THREE from './three.module.js';

const $ = (id) => document.getElementById(id);
const canvas = $('canvas');
const body = document.body;
const startOverlay = $('startOverlay');
const startBtn = $('startBtn');
const weaponBarEl = $('weaponBar');
const scopeMask = $('scopeMask');
const ammoEl = $('ammo');
const weaponNameEl = $('weaponName');
const stanceEl = $('stance');
const hpEl = $('hp');
const healthFill = $('healthFill');
const medkitsEl = $('medkits');
const toastEl = $('toast');
const joystickEl = $('joystick');
const stickKnob = $('stickKnob');
const btnFire = $('btnFire');
const btnScope = $('btnScope');
const btnReload = $('btnReload');
const btnJump = $('btnJump');
const btnSwitch = $('btnSwitch');
const btnCrouch = $('btnCrouch');
const btnProne = $('btnProne');
const btnMedkit = $('btnMedkit');
const settingsBtn = $('settingsBtn');
const settingsOverlay = $('settingsOverlay');
const settingsClose = $('settingsClose');
const sensRange = $('sensRange');
const sensValue = $('sensValue');

const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 ||
  window.matchMedia('(pointer: coarse)').matches || location.search.includes('touch=1');
if (isTouch) body.classList.add('touch');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const moveToward = (v, target, maxDelta) => {
  const d = target - v;
  if (Math.abs(d) <= maxDelta) return target;
  return v + Math.sign(d) * maxDelta;
};

let lookSensitivity = 1;
try {
  const saved = parseFloat(localStorage.getItem('webfps_sens') || '1');
  if (Number.isFinite(saved)) lookSensitivity = clamp(saved, 0.4, 2.5);
} catch (err) {}
sensRange.value = String(lookSensitivity);
sensValue.textContent = lookSensitivity.toFixed(2);
sensRange.addEventListener('input', () => {
  lookSensitivity = clamp(parseFloat(sensRange.value) || 1, 0.4, 2.5);
  sensValue.textContent = lookSensitivity.toFixed(2);
  try { localStorage.setItem('webfps_sens', String(lookSensitivity)); } catch (err) {}
});

/* ---------- renderer & scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.05, 220);
camera.rotation.order = 'YXZ';
scene.add(camera);

function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#3f70ad');
  grd.addColorStop(0.48, '#87b3da');
  grd.addColorStop(0.78, '#c6d9e8');
  grd.addColorStop(1, '#e1e8eb');
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.background = makeSkyTexture();
scene.fog = new THREE.Fog(0xbccfe0, 42, 125);

const hemi = new THREE.HemisphereLight(0xdcebff, 0x5a5146, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
sun.position.set(-22, 30, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -34;
sun.shadow.camera.right = 34;
sun.shadow.camera.top = 32;
sun.shadow.camera.bottom = -32;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 90;
sun.shadow.bias = -0.0004;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9fbbe8, 0.55);
fill.position.set(22, 18, -24);
scene.add(fill);

/* ---------- textures ---------- */
function makeConcreteTexture(size, seamsX, seamsY) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = 140 + (Math.random() - 0.5) * 26;
    d[i * 4] = clamp(v + 3, 0, 255);
    d[i * 4 + 1] = clamp(v, 0, 255);
    d[i * 4 + 2] = clamp(v - 4, 0, 255);
    d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = size * (0.07 + Math.random() * 0.18);
    const dark = Math.random() < 0.55;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, dark ? `rgba(45,45,45,${0.06 + Math.random() * 0.12})` : `rgba(235,235,230,${0.04 + Math.random() * 0.08})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = 'rgba(38,38,38,0.72)';
  g.lineWidth = Math.max(2, size * 0.009);
  for (let i = 0; i <= seamsX; i++) {
    const x = i * size / seamsX;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke();
  }
  for (let j = 0; j <= seamsY; j++) {
    const y = j * size / seamsY;
    g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke();
  }
  g.strokeStyle = 'rgba(45,45,45,0.5)';
  g.lineWidth = Math.max(1, size * 0.0035);
  for (let k = 0; k < 5; k++) {
    let x = Math.random() * size, y = Math.random() * size;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * size * 0.16;
      y += (Math.random() - 0.18) * size * 0.1;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < size * 2; i++) {
    g.fillStyle = `rgba(30,30,30,${0.08 + Math.random() * 0.18})`;
    g.fillRect(Math.random() * size, Math.random() * size, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeWoodTexture(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#6a4929';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const w = 1 + Math.random() * 2;
    const light = Math.random() < 0.5;
    g.fillStyle = light ? `rgba(195,155,105,${0.04 + Math.random() * 0.11})` : `rgba(45,25,12,${0.05 + Math.random() * 0.16})`;
    g.fillRect(x, 0, w, size);
  }
  for (let k = 0; k < 5; k++) {
    const x = Math.random() * size, y = Math.random() * size;
    g.strokeStyle = 'rgba(40,22,10,0.32)';
    g.lineWidth = 2;
    for (let r = 3; r < 16; r += 4) {
      g.beginPath();
      g.ellipse(x, y, r * 0.55, r, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const floorTex = makeConcreteTexture(512, 2, 2);
floorTex.repeat.set(8, 5);
const wallTex = makeConcreteTexture(512, 2, 1);
wallTex.repeat.set(4, 2);
const lowWallTex = makeConcreteTexture(256, 2, 1);
lowWallTex.repeat.set(2, 1);
const woodTex = makeWoodTexture(256);

const matFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88, metalness: 0 });
const matWall = new THREE.MeshStandardMaterial({ map: wallTex, color: 0xd6dae2, roughness: 0.9, metalness: 0 });
const matLowWall = new THREE.MeshStandardMaterial({ map: lowWallTex, color: 0xc8ccd4, roughness: 0.88, metalness: 0 });
const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82, metalness: 0 });
const matWoodDark = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xb8b0a4, roughness: 0.82, metalness: 0 });
const matTrim = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xe2d0b2, roughness: 0.8, metalness: 0 });
const matSkirt = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.78, metalness: 0 });
const matLane = new THREE.MeshStandardMaterial({ color: 0xa5a194, roughness: 0.95, metalness: 0 });
const matBarrel = new THREE.MeshStandardMaterial({ color: 0x2b4737, roughness: 0.48, metalness: 0.42 });
const matRim = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.42, metalness: 0.7 });

/* ---------- world ---------- */
const raycastTargets = [];
const colliders = [];

function addBox(w, h, d, x, y, z, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  scene.add(m);
  if (opts.ray !== false) raycastTargets.push(m);
  if (opts.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  return m;
}

// floor + walls + skirting
addBox(64, 0.5, 40, 0, -0.25, 0, matFloor, { cast: false });
addBox(64, 6, 0.6, 0, 3, 20.3, matWall, { collide: true });
addBox(64, 6, 0.6, 0, 3, -20.3, matWall, { collide: true });
addBox(0.6, 6, 40, 32.3, 3, 0, matWall, { collide: true });
addBox(0.6, 6, 40, -32.3, 3, 0, matWall, { collide: true });
addBox(63.2, 0.36, 0.12, 0, 0.18, 19.93, matSkirt, { cast: false, ray: false });
addBox(63.2, 0.36, 0.12, 0, 0.18, -19.93, matSkirt, { cast: false, ray: false });
addBox(0.12, 0.36, 39.2, 31.93, 0.18, 0, matSkirt, { cast: false, ray: false });
addBox(0.12, 0.36, 39.2, -31.93, 0.18, 0, matSkirt, { cast: false, ray: false });
addBox(0.16, 0.014, 20, -7.5, 0.007, 0, matLane, { cast: false, ray: false });
addBox(0.16, 0.014, 20, 7.5, 0.007, 0, matLane, { cast: false, ray: false });

// spawn walls
for (const side of [-1, 1]) {
  const z = side * 11;
  addBox(6, 2, 0.4, -8, 1, z, matLowWall, { collide: true });
  addBox(6, 2, 0.4, 8, 1, z, matLowWall, { collide: true });
  addBox(6.1, 0.08, 0.5, -8, 2.04, z, matTrim, { cast: false, ray: false });
  addBox(6.1, 0.08, 0.5, 8, 2.04, z, matTrim, { cast: false, ray: false });
}

function plankWall(cx, cz, length, height, alongZ) {
  const count = Math.max(1, Math.round(length / 0.55));
  const pw = length / count;
  for (let i = 0; i < count; i++) {
    const h = height - Math.random() * 0.22;
    const off = -length / 2 + (i + 0.5) * pw;
    const geo = alongZ ? new THREE.BoxGeometry(0.12, h, pw - 0.035) : new THREE.BoxGeometry(pw - 0.035, h, 0.12);
    const mesh = new THREE.Mesh(geo, i % 3 === 1 ? matWoodDark : matWood);
    if (alongZ) mesh.position.set(cx + (Math.random() - 0.5) * 0.03, h / 2, cz + off);
    else mesh.position.set(cx + off, h / 2, cz + (Math.random() - 0.5) * 0.03);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    raycastTargets.push(mesh);
  }
  for (const e of [-1, 1]) {
    const px = alongZ ? cx : cx + e * length / 2;
    const pz = alongZ ? cz + e * length / 2 : cz;
    addBox(0.24, height + 0.3, 0.24, px, (height + 0.3) / 2, pz, matWoodDark);
  }
  if (alongZ) colliders.push({ minX: cx - 0.15, maxX: cx + 0.15, minZ: cz - length / 2, maxZ: cz + length / 2 });
  else colliders.push({ minX: cx - length / 2, maxX: cx + length / 2, minZ: cz - 0.15, maxZ: cz + 0.15 });
}
plankWall(-14, -4, 7, 2.4, true);
plankWall(-14, 6, 5, 2.4, true);
plankWall(14, -4, 7, 2.4, true);
plankWall(14, 6, 5, 2.4, true);
plankWall(-19, 0, 4, 2.3, false);
plankWall(19, 0, 4, 2.3, false);

function crate(x, z, size) {
  addBox(size, size, size, x, size / 2, z, matWood, { collide: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(0.09, size * 1.02, 0.09, x + sx * size * 0.46, size / 2, z + sz * size * 0.46, matWoodDark, { cast: false, ray: false });
  }
}
crate(-10, -4, 1.1);
crate(10, -4, 1.1);
crate(-10, 4, 1.1);
crate(10, 4, 1.1);

function barrel(x, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.9, 24), matBarrel);
  m.position.set(x, 0.45, z);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  raycastTargets.push(m);
  colliders.push({ minX: x - 0.36, maxX: x + 0.36, minZ: z - 0.36, maxZ: z + 0.36 });
  for (const y of [0.17, 0.73]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.06, 24), matRim);
    band.position.set(x, y, z);
    band.castShadow = false;
    scene.add(band);
  }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 24), matRim);
  lid.position.set(x, 0.905, z);
  scene.add(lid);
}
barrel(-21, -13.5);
barrel(21, -13.5);
barrel(-21, 13.5);
barrel(21, 13.5);

/* ---------- weapon viewmodels ---------- */
const matGun = new THREE.MeshStandardMaterial({ color: 0x2d333a, roughness: 0.48, metalness: 0.35 });
const matGunLight = new THREE.MeshStandardMaterial({ color: 0x5a626d, roughness: 0.42, metalness: 0.45 });
const matWoodGun = new THREE.MeshStandardMaterial({ color: 0x7a5128, roughness: 0.7, metalness: 0 });
const matBlade = new THREE.MeshStandardMaterial({ color: 0xd8dde5, roughness: 0.32, metalness: 0.35 });
const matWhite = new THREE.MeshStandardMaterial({ color: 0xe7eaee, roughness: 0.5, metalness: 0 });
const matRed = new THREE.MeshStandardMaterial({ color: 0xc21d1d, roughness: 0.5, metalness: 0 });
const matFlash = new THREE.MeshBasicMaterial({ color: 0xffd27a });

const weaponRoot = new THREE.Group();
camera.add(weaponRoot);
weaponRoot.position.set(0.235, -0.225, -0.32);

function part(group, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = false;
  m.receiveShadow = false;
  group.add(m);
  return m;
}
function boxG(g, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  return part(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
}
function cylG(g, r1, r2, len, mat, x, y, z, rx = Math.PI / 2) {
  return part(g, new THREE.CylinderGeometry(r1, r2, len, 14), mat, x, y, z, rx, 0, 0);
}

function makeWeaponGroup(id) {
  const g = new THREE.Group();
  let muzzle = new THREE.Vector3(0, 0.02, -1);
  let scale = 0.72;
  if (id === 'rifle') {
    boxG(g, 0.10, 0.13, 0.55, matGun, 0, 0, -0.30);
    boxG(g, 0.065, 0.03, 0.42, matGunLight, 0, 0.078, -0.31);
    boxG(g, 0.085, 0.13, 0.24, matWoodGun, 0, -0.01, -0.66);
    cylG(g, 0.03, 0.03, 0.46, matGun, 0, 0.025, -0.74);
    boxG(g, 0.085, 0.09, 0.30, matWoodGun, 0, -0.005, -0.50);
    boxG(g, 0.07, 0.20, 0.11, matGun, 0, -0.15, -0.28, -0.2);
    boxG(g, 0.07, 0.15, 0.08, matGun, 0, -0.12, -0.11, 0.26);
    boxG(g, 0.035, 0.05, 0.10, matGun, 0, 0.11, -0.22);
    muzzle.set(0, 0.025, -0.97);
  } else if (id === 'sniper') {
    boxG(g, 0.09, 0.12, 0.62, matGun, 0, 0, -0.32);
    boxG(g, 0.08, 0.14, 0.30, matWoodGun, 0, -0.025, -0.72);
    cylG(g, 0.028, 0.028, 0.72, matGun, 0, 0.02, -0.82);
    cylG(g, 0.05, 0.05, 0.34, matGun, 0, 0.15, -0.34);
    cylG(g, 0.055, 0.055, 0.024, matGunLight, 0, 0.15, -0.52);
    boxG(g, 0.035, 0.065, 0.03, matGunLight, 0, 0.105, -0.25);
    boxG(g, 0.035, 0.065, 0.03, matGunLight, 0, 0.105, -0.43);
    boxG(g, 0.065, 0.16, 0.10, matGun, 0, -0.14, -0.30);
    boxG(g, 0.07, 0.16, 0.08, matGun, 0, -0.13, -0.12, 0.24);
    muzzle.set(0, 0.02, -1.20);
    scale = 0.64;
  } else if (id === 'smg') {
    boxG(g, 0.09, 0.12, 0.36, matGun, 0, 0, -0.22);
    boxG(g, 0.075, 0.035, 0.30, matGunLight, 0, 0.07, -0.22);
    cylG(g, 0.028, 0.028, 0.24, matGun, 0, 0.02, -0.47);
    boxG(g, 0.045, 0.09, 0.16, matGunLight, 0, -0.01, -0.45);
    boxG(g, 0.065, 0.28, 0.10, matGun, 0, -0.17, -0.18, -0.14);
    boxG(g, 0.07, 0.14, 0.08, matGun, 0, -0.12, -0.06, 0.26);
    boxG(g, 0.03, 0.04, 0.10, matGun, 0, 0.10, -0.16);
    muzzle.set(0, 0.02, -0.62);
    scale = 0.74;
  } else if (id === 'pistol') {
    boxG(g, 0.07, 0.10, 0.22, matGun, 0, 0.02, -0.16);
    boxG(g, 0.06, 0.04, 0.23, matGunLight, 0, 0.075, -0.16);
    cylG(g, 0.02, 0.02, 0.12, matGun, 0, 0.03, -0.28);
    boxG(g, 0.065, 0.17, 0.09, matGun, 0, -0.10, -0.06, 0.2);
    muzzle.set(0, 0.03, -0.36);
    scale = 0.8;
  } else if (id === 'knife') {
    boxG(g, 0.05, 0.065, 0.17, matGun, 0, 0, -0.05);
    boxG(g, 0.10, 0.10, 0.025, matGunLight, 0, 0, -0.145);
    boxG(g, 0.022, 0.08, 0.34, matBlade, 0, 0.005, -0.33);
    boxG(g, 0.02, 0.045, 0.06, matBlade, 0, 0.005, -0.515);
    muzzle.set(0, 0, -0.52);
    scale = 0.85;
  } else {
    boxG(g, 0.2, 0.15, 0.1, matWhite, 0, 0, -0.16);
    boxG(g, 0.1, 0.022, 0.03, matGun, 0, 0.09, -0.16);
    boxG(g, 0.026, 0.1, 0.01, matRed, 0, 0, -0.105);
    boxG(g, 0.1, 0.026, 0.01, matRed, 0, 0, -0.105);
    muzzle.set(0, 0, -0.2);
    scale = 0.72;
  }
  g.scale.setScalar(scale);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), matFlash);
  flash.position.copy(muzzle);
  flash.visible = false;
  g.add(flash);
  const muzzleObj = new THREE.Object3D();
  muzzleObj.position.copy(muzzle);
  g.add(muzzleObj);
  return { group: g, muzzle: muzzleObj, flash };
}

const defs = [
  { id: 'rifle', name: '步枪', short: '1 步枪', auto: true, damage: 24, rate: 10, mag: 30, reserve: 150, reload: 2.05, range: 80, spread: 0.65, spreadPer: 0.32, maxSpread: 3.2, recoilP: 0.42, recoilY: 0.24 },
  { id: 'sniper', name: '狙击枪', short: '2 狙击', auto: false, damage: 100, rate: 0.9, mag: 5, reserve: 25, reload: 2.6, range: 150, spread: 0.05, spreadPer: 1.5, maxSpread: 2.4, recoilP: 2.6, recoilY: 0.55 },
  { id: 'smg', name: '冲锋枪', short: '3 冲锋', auto: true, damage: 14, rate: 14, mag: 32, reserve: 192, reload: 1.7, range: 50, spread: 1.15, spreadPer: 0.3, maxSpread: 4.4, recoilP: 0.27, recoilY: 0.22 },
  { id: 'pistol', name: '手枪', short: '4 手枪', auto: false, damage: 26, rate: 4.5, mag: 12, reserve: 72, reload: 1.4, range: 60, spread: 0.85, spreadPer: 0.8, maxSpread: 3.5, recoilP: 0.8, recoilY: 0.35 },
  { id: 'knife', name: '战术刀', short: '5 刀', auto: false, melee: true, rate: 2, mag: 0, reserve: 0, reload: 0, range: 2.4, spread: 0 },
  { id: 'medkit', name: '医疗包', short: '6 医疗', auto: false, medkit: true, rate: 1, mag: 0, reserve: 0, reload: 0, range: 0, spread: 0 }
];

const weapons = defs.map((d) => {
  const model = makeWeaponGroup(d.id);
  weaponRoot.add(model.group);
  model.group.visible = false;
  return { def: d, ...model, ammo: d.mag, reserve: d.reserve };
});

// weapon bar DOM
const weaponBarButtons = [];
defs.forEach((d, i) => {
  const b = document.createElement('button');
  b.className = 'wslot';
  b.textContent = d.short;
  b.addEventListener('click', (e) => { e.preventDefault(); selectWeapon(i); });
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  weaponBarEl.appendChild(b);
  weaponBarButtons.push(b);
});

/* ---------- player ---------- */
const player = {
  x: 0, z: 15, y: 0, vy: 0, yaw: 0, pitch: 0,
  stance: 'stand', eye: 1.62, eyeCur: 1.62,
  velX: 0, velZ: 0, bobCycle: 0, bobAmt: 0,
  health: 100, medkits: 3
};
let baseFov = (window.innerWidth / window.innerHeight) < 0.8 ? 100 : 80;
const keys = {};
let running = false;
let time = 0;
let recoilPitch = 0, recoilYaw = 0;
let swayX = 0, swayY = 0;
let current = 0, pending = 0, switching = false, switchT = 0;
let heat = 0, scoped = false, reloading = false, reloadStart = 0, reloadEnd = 0;
let nextFire = 0, knifeT = -1, recoilKick = 0, flashT = 0, pendingMedkit = false;
let fireHeld = false, firePressed = false;
let mouseRightPressed = false;
let toastTimer = 0;
let joyId = null, lookId = null, lookLastX = 0, lookLastY = 0;
const joy = { x: 0, y: 0 };

function targetEye(stance) { return stance === 'stand' ? 1.62 : stance === 'crouch' ? 1.0 : 0.42; }
function stanceSpread() { return player.stance === 'stand' ? 1 : player.stance === 'crouch' ? 0.8 : 0.55; }
function stanceRecoil() { return player.stance === 'stand' ? 1 : player.stance === 'crouch' ? 0.82 : 0.65; }

function toggleCrouch() {
  if (!running) return;
  if (player.stance === 'stand') player.stance = 'crouch';
  else if (player.stance === 'crouch') player.stance = 'stand';
  else player.stance = 'crouch';
}
function toggleProne() {
  if (!running) return;
  player.stance = player.stance === 'prone' ? 'stand' : 'prone';
}
function pressJump() {
  if (!running) return;
  if (player.stance !== 'stand') { player.stance = 'stand'; return; }
  if (player.y <= 0.001) player.vy = 4.9;
}
function toggleScope() {
  if (!running || switching || reloading) return;
  if (defs[current].id !== 'sniper') { showToast('只有狙击枪可以开镜'); return; }
  scoped = !scoped;
}
function cycleWeapon() {
  selectWeapon((current + 1) % defs.length);
}
function selectWeapon(i) {
  if (!running || switching || i === current || i < 0 || i >= defs.length) return;
  reloading = false;
  scoped = false;
  pending = i;
  switching = true;
  switchT = 0;
  heat = 0;
  playClick();
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = 1.5;
}

function startReload() {
  if (!running) return;
  const d = defs[current], w = weapons[current];
  if (reloading || switching || d.melee || d.medkit) return;
  if (w.ammo >= d.mag || w.reserve <= 0) return;
  reloading = true;
  reloadStart = time;
  reloadEnd = time + d.reload;
  scoped = false;
  sfx('reload');
}
function finishReload() {
  reloading = false;
  const d = defs[current], w = weapons[current];
  const take = Math.min(d.mag - w.ammo, w.reserve);
  w.ammo += take;
  w.reserve -= take;
}
function useMedkit() {
  if (!running) return;
  if (player.health >= 100) { showToast('生命值已满'); return; }
  if (player.medkits <= 0) { showToast('医疗包已用完'); return; }
  player.medkits--;
  player.health = Math.min(100, player.health + 60);
  showToast('已使用医疗包');
  sfx('heal');
}
function quickMedkit() {
  if (!running) return;
  if (current !== 5) { selectWeapon(5); pendingMedkit = true; }
  else useMedkit();
}

/* ---------- input ---------- */
window.addEventListener('keydown', (e) => {
  if (!running) return;
  if (settingsOpen) {
    if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); closeSettings(); }
    return;
  }
  if (e.code === 'KeyP') { e.preventDefault(); openSettings(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'Space') pressJump();
  else if (e.code === 'KeyC') toggleCrouch();
  else if (e.code === 'KeyZ') toggleProne();
  else if (e.code === 'KeyR') startReload();
  else if (e.code >= 'Digit1' && e.code <= 'Digit6') selectWeapon(parseInt(e.code.slice(-1), 10) - 1);
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; fireHeld = false; });

document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('mousemove', (e) => {
  if (!running || isTouch || document.pointerLockElement !== canvas) return;
  lookDelta(e.movementX, e.movementY, 0.0022);
});
document.addEventListener('mousedown', (e) => {
  if (!running || isTouch || settingsOpen) return;
  if (document.pointerLockElement !== canvas && e.target !== canvas) return;
  if (e.button === 0) { fireHeld = true; firePressed = true; }
  else if (e.button === 2) mouseRightPressed = true;
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) fireHeld = false;
});

canvas.addEventListener('click', () => {
  if (running && !isTouch && document.pointerLockElement !== canvas) {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  }
});
canvas.addEventListener('pointerdown', (e) => {
  if (!running || !isTouch || e.pointerType !== 'touch') return;
  if (lookId !== null) return;
  lookId = e.pointerId;
  lookLastX = e.clientX;
  lookLastY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== lookId) return;
  const dx = e.clientX - lookLastX;
  const dy = e.clientY - lookLastY;
  lookLastX = e.clientX;
  lookLastY = e.clientY;
  lookDelta(dx, dy, 0.0026);
});
function endLook(e) {
  if (e.pointerId === lookId) lookId = null;
}
canvas.addEventListener('pointerup', endLook);
canvas.addEventListener('pointercancel', endLook);

function lookDelta(dx, dy, sens) {
  const s = (scoped ? sens * 0.32 : sens) * lookSensitivity;
  player.yaw -= dx * s;
  player.pitch = clamp(player.pitch - dy * s, -1.35, 1.35);
  swayX = clamp(swayX - dx * 0.0005, -0.025, 0.025);
  swayY = clamp(swayY + dy * 0.0005, -0.02, 0.02);
}

// touch buttons
function holdButton(el, down, up) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    down();
  });
  const release = (e) => { if (e) e.preventDefault(); if (up) up(); };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', () => { if (up) up(); });
}
holdButton(btnFire, () => { fireHeld = true; firePressed = true; }, () => { fireHeld = false; });
function tapButton(el, fn) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(); });
}
tapButton(btnScope, toggleScope);
tapButton(btnReload, startReload);
tapButton(btnJump, pressJump);
tapButton(btnSwitch, cycleWeapon);
tapButton(btnCrouch, toggleCrouch);
tapButton(btnProne, toggleProne);
tapButton(btnMedkit, quickMedkit);

// joystick
function updateJoy(e) {
  const r = joystickEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const max = r.width * 0.32;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  joy.x = dx / max;
  joy.y = -dy / max;
  stickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
joystickEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (joyId !== null) return;
  joyId = e.pointerId;
  try { joystickEl.setPointerCapture(e.pointerId); } catch (err) {}
  updateJoy(e);
});
joystickEl.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) updateJoy(e); });
function endJoy(e) {
  if (e.pointerId !== joyId) return;
  joyId = null;
  joy.x = 0; joy.y = 0;
  stickKnob.style.transform = 'translate(-50%, -50%)';
}
joystickEl.addEventListener('pointerup', endJoy);
joystickEl.addEventListener('pointercancel', endJoy);
joystickEl.addEventListener('lostpointercapture', endJoy);

/* ---------- audio ---------- */
let actx = null;
function initAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (err) {}
}
function noiseBurst(dur, freq, vol) {
  if (!actx) return;
  const n = Math.floor(actx.sampleRate * dur);
  const buf = actx.createBuffer(1, n, actx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const e = Math.pow(1 - i / n, 2);
    data[i] = (Math.random() * 2 - 1) * e;
  }
  const src = actx.createBufferSource();
  src.buffer = buf;
  const f = actx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = actx.createGain();
  g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(actx.destination);
  src.start();
}
function sfx(type) {
  if (!actx) return;
  if (type === 'shot') noiseBurst(0.12, 1400, 0.22);
  else if (type === 'knife') noiseBurst(0.16, 900, 0.08);
  else if (type === 'reload') noiseBurst(0.06, 1700, 0.06);
  else if (type === 'click') noiseBurst(0.04, 1600, 0.04);
  else if (type === 'heal') noiseBurst(0.25, 600, 0.05);
}
function playClick() { sfx('click'); }

/* ---------- weapons logic ---------- */
const raycaster = new THREE.Raycaster();
const tmpV1 = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3();
let activeTracers = [];

function showWeapon(i) {
  current = i;
  weapons.forEach((w, idx) => { w.group.visible = idx === i; });
}
showWeapon(0);

function currentSpread() {
  const d = defs[current];
  const move = Math.min(1, Math.hypot(player.velX, player.velZ) / 8) * 2.2;
  let s = (d.spread + heat + move) * stanceSpread();
  if (scoped) s *= 0.12;
  return s;
}

function startGame(skipGesture) {
  if (running) return;
  running = true;
  body.classList.add('playing');
  if (!skipGesture) {
    initAudio();
    if (isTouch) {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      }
    } else if (canvas.requestPointerLock) {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    }
  }
}
startBtn.addEventListener('click', () => startGame(false));
if (location.search.includes('autostart')) startGame(true);

function openSettings() {
  if (!running || settingsOpen) return;
  settingsOpen = true;
  body.classList.add('settings');
  for (const k in keys) keys[k] = false;
  fireHeld = false;
  firePressed = false;
  joyId = null;
  lookId = null;
  joy.x = 0; joy.y = 0;
  stickKnob.style.transform = 'translate(-50%, -50%)';
  if (document.pointerLockElement === canvas && document.exitPointerLock) document.exitPointerLock();
}
function closeSettings() {
  if (!settingsOpen) return;
  settingsOpen = false;
  body.classList.remove('settings');
  for (const k in keys) keys[k] = false;
  fireHeld = false;
  firePressed = false;
  if (running && !isTouch && document.pointerLockElement !== canvas) {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  }
}
settingsBtn.addEventListener('click', openSettings);
settingsClose.addEventListener('click', closeSettings);

function stopLook() {
  lookId = null;
  joyId = null;
  joy.x = 0; joy.y = 0;
  stickKnob.style.transform = 'translate(-50%, -50%)';
  fireHeld = false;
}

/* ---------- update ---------- */
function updatePlayer(dt) {
  // stance/eye
  player.eyeCur = lerp(player.eyeCur, targetEye(player.stance), 1 - Math.exp(-13 * dt));

  // movement input
  let ix = 0, iz = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
  if (keys['KeyW'] || keys['ArrowUp']) iz += 1;
  if (keys['KeyS'] || keys['ArrowDown']) iz -= 1;
  ix += joy.x;
  iz += joy.y;
  const im = Math.hypot(ix, iz);
  if (im > 1) { ix /= im; iz /= im; }

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  let wishX = forward.x * iz + right.x * ix;
  let wishZ = forward.z * iz + right.z * ix;
  const wl = Math.hypot(wishX, wishZ);
  if (wl > 1) { wishX /= wl; wishZ /= wl; }

  const sprint = player.stance === 'stand' && keys['ShiftLeft'] && iz > 0.15;
  const baseSpeed = player.stance === 'prone' ? 1.35 : player.stance === 'crouch' ? 2.9 : 5.6;
  const speed = sprint ? 8.2 : baseSpeed;
  const grounded = player.y <= 0.001;
  const accel = grounded ? (wl > 0.05 ? 55 : 72) : 16;
  player.velX = moveToward(player.velX, wishX * speed, accel * dt);
  player.velZ = moveToward(player.velZ, wishZ * speed, accel * dt);

  // jump / gravity
  if (!grounded) {
    player.vy -= 22 * dt;
  }
  player.y += player.vy * dt;
  if (player.y <= 0) { player.y = 0; if (player.vy < 0) player.vy = 0; }

  // move + collision
  let nx = player.x + player.velX * dt;
  let nz = player.z + player.velZ * dt;
  const r = 0.34;
  for (const c of colliders) {
    const cx = clamp(nx, c.minX, c.maxX), cz = clamp(nz, c.minZ, c.maxZ);
    let dx = nx - cx, dz = nz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        nx += dx / d * (r - d);
        nz += dz / d * (r - d);
      } else {
        const left = nx - c.minX, rightD = c.maxX - nx, top = nz - c.minZ, bottom = c.maxZ - nz;
        const m = Math.min(left, rightD, top, bottom);
        if (m === left) nx = c.minX - r;
        else if (m === rightD) nx = c.maxX + r;
        else if (m === top) nz = c.minZ - r;
        else nz = c.maxZ + r;
      }
    }
  }
  player.x = nx;
  player.z = nz;

  // bob
  const hSpeed = Math.hypot(player.velX, player.velZ);
  if (grounded && hSpeed > 0.5) {
    player.bobCycle += dt * hSpeed * 1.45;
    player.bobAmt = lerp(player.bobAmt, Math.min(1, hSpeed / 8), 1 - Math.exp(-9 * dt));
  } else {
    player.bobAmt = lerp(player.bobAmt, 0, 1 - Math.exp(-9 * dt));
  }
}

function updateWeapons(dt) {
  // switching
  if (switching) {
    switchT += dt;
    if (current !== pending && switchT >= 0.13) {
      showWeapon(pending);
      if (pending !== 1) scoped = false;
    }
    if (switchT >= 0.26) {
      switching = false;
      switchT = 0;
      if (pendingMedkit && current === 5) { pendingMedkit = false; useMedkit(); }
    }
  }
  if (reloading && time >= reloadEnd) finishReload();
  heat = lerp(heat, 0, 1 - Math.exp(-4.5 * dt));
  recoilKick = lerp(recoilKick, 0, 1 - Math.exp(-13 * dt));
  if (flashT > 0) {
    flashT -= dt;
    if (flashT <= 0) weapons.forEach((w) => { w.flash.visible = false; });
  }
  if (knifeT >= 0) {
    knifeT += dt;
    if (knifeT > 0.34) knifeT = -1;
  }
  activeTracers = activeTracers.filter((tr) => {
    tr.life -= dt;
    if (tr.life <= 0) { scene.remove(tr.line); tr.line.geometry.dispose(); tr.line.material.dispose(); return false; }
    tr.line.material.opacity = clamp(tr.life / 0.055, 0, 1) * 0.8;
    return true;
  });

  const d = defs[current];
  if (d.id === 'sniper' && !reloading && !medkitUsing) {
    if (mouseRightPressed && !isTouch) scoped = !scoped;
  } else if (d.id !== 'sniper') {
    scoped = false;
  }
  mouseRightPressed = false;

  const wantAuto = fireHeld;
  const wantSemi = firePressed;
  firePressed = false;
  if (d.medkit) {
    if ((wantSemi || wantAuto) && time >= nextFire) { nextFire = time + 0.3; useMedkit(); }
    if (reloading) reloading = false;
  } else if (d.melee) {
    if (wantSemi || wantAuto) tryFire();
  } else {
    if (d.auto ? wantAuto : wantSemi) tryFire();
  }
}

function tryFire() {
  if (!running || switching || reloading || time < nextFire) return;
  const d = defs[current];
  if (d.medkit) { if (firePressed || fireHeld) useMedkit(); nextFire = time + 0.3; return; }
  if (d.melee) {
    nextFire = time + 1 / d.rate;
    knifeT = 0;
    sfx('knife');
    return;
  }
  const w = weapons[current];
  if (w.ammo <= 0) {
    if (w.reserve > 0) startReload();
    else sfx('click');
    return;
  }
  nextFire = time + 1 / d.rate;
  w.ammo--;

  camera.updateMatrixWorld(true);
  camera.getWorldDirection(tmpV1);
  const origin = camera.getWorldPosition(tmpV2).clone();
  const spreadRad = THREE.MathUtils.degToRad(currentSpread());
  const rad = Math.sqrt(Math.random()) * Math.tan(spreadRad);
  const ang = Math.random() * Math.PI * 2;
  const rightV = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const upV = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const dir = tmpV1.clone()
    .add(rightV.multiplyScalar(Math.cos(ang) * rad))
    .add(upV.multiplyScalar(Math.sin(ang) * rad))
    .normalize();
  raycaster.set(origin, dir);
  raycaster.far = d.range;
  const hits = raycaster.intersectObjects(raycastTargets, false);
  const end = hits.length ? hits[0].point.clone() : origin.clone().add(dir.clone().multiplyScalar(d.range));

  const wm = weapons[current];
  wm.muzzle.getWorldPosition(tmpV3);
  addTracer(tmpV3.clone(), end);
  wm.flash.visible = true;
  flashT = 0.05;
  // impact particle
  if (hits.length) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffc27a }));
    spark.position.copy(end);
    scene.add(spark);
    setTimeout(() => { scene.remove(spark); spark.geometry.dispose(); spark.material.dispose(); }, 120);
  }

  const recMult = stanceRecoil() * (scoped ? 0.7 : 1);
  recoilPitch += THREE.MathUtils.degToRad(d.recoilP) * recMult;
  recoilYaw += (Math.random() * 2 - 1) * THREE.MathUtils.degToRad(d.recoilY) * recMult;
  heat = Math.min(d.maxSpread, heat + d.spreadPer);
  recoilKick = Math.min(1.8, recoilKick + 1);
  sfx('shot');
  if (w.ammo <= 0 && w.reserve > 0) startReload();
}

function addTracer(from, to) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const mat = new THREE.LineBasicMaterial({ color: 0x9fc8ff, transparent: true, opacity: 0.8 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  activeTracers.push({ line, life: 0.055 });
}

function updateViewModel(dt) {
  // scoped hides the viewmodel
  weaponRoot.visible = !scoped;
  if (!weaponRoot.visible) return;
  const bob = player.bobAmt;
  const cyc = player.bobCycle;
  let px = 0.235, py = -0.225, pz = -0.32;
  let rx = 0, ry = 0, rz = 0;
  px += Math.cos(cyc) * 0.010 * bob + swayX;
  py += Math.sin(cyc * 2) * 0.008 * bob + swayY - 0.006 * bob;
  ry += -swayX * 2.2;
  rx += swayY * 2.0;
  // recoil
  pz += recoilKick * 0.035;
  py -= recoilKick * 0.004;
  rx += recoilKick * 0.04;
  // switching
  if (switching) {
    const sw = Math.sin(clamp(switchT / 0.26, 0, 1) * Math.PI);
    py -= sw * 0.26;
    rx += sw * 0.36;
    rz += sw * 0.10;
  }
  // reload
  if (reloading) {
    const p = clamp((time - reloadStart) / Math.max(0.01, reloadEnd - reloadStart), 0, 1);
    const s = Math.sin(p * Math.PI);
    py -= s * 0.12;
    rx += s * 0.32;
    rz += s * 0.14;
  }
  // knife thrust
  if (knifeT >= 0) {
    const p = clamp(knifeT / 0.34, 0, 1);
    const thrust = p < 0.3 ? THREE.MathUtils.smoothstep(p / 0.3, 0, 1) : 1 - THREE.MathUtils.smoothstep((p - 0.3) / 0.7, 0, 1);
    pz -= thrust * 0.42;
    px -= thrust * 0.035;
    py += thrust * 0.02;
    rx += thrust * 0.10;
    ry -= thrust * 0.14;
    rz += thrust * 0.07;
  }
  weaponRoot.position.set(px, py, pz);
  weaponRoot.rotation.set(rx, ry, rz);
}

let medkitUsing = false;
let settingsOpen = false;

function updateCamera(dt) {
  recoilPitch *= Math.exp(-9 * dt);
  recoilYaw *= Math.exp(-9 * dt);
  swayX *= Math.exp(-10 * dt);
  swayY *= Math.exp(-10 * dt);
  const bobX = Math.cos(player.bobCycle) * 0.016 * player.bobAmt;
  const bobY = Math.sin(player.bobCycle * 2) * 0.022 * player.bobAmt;
  camera.position.set(player.x + bobX, player.y + player.eyeCur + bobY, player.z);
  camera.rotation.set(player.pitch + recoilPitch, player.yaw + recoilYaw, 0);
  const targetFov = scoped ? (camera.aspect < 0.8 ? 38 : 30) : baseFov;
  camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-11 * dt));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  body.classList.toggle('scoped', scoped);
}

let lastHud = {};
function updateHud() {
  const d = defs[current], w = weapons[current];
  const sn = player.stance === 'stand' ? '站立' : player.stance === 'crouch' ? '下蹲' : '趴下';
  if (lastHud.stance !== sn) { stanceEl.textContent = sn; lastHud.stance = sn; }
  if (lastHud.hp !== player.health) {
    hpEl.textContent = Math.ceil(player.health);
    healthFill.style.width = player.health + '%';
    lastHud.hp = player.health;
  }
  if (lastHud.medkits !== player.medkits) { medkitsEl.textContent = player.medkits; lastHud.medkits = player.medkits; }
  let ammoText;
  if (d.melee) ammoText = '近战';
  else if (d.medkit) ammoText = '×' + player.medkits;
  else ammoText = (reloading ? '换弹中' : w.ammo) + ' / ' + w.reserve;
  if (lastHud.ammo !== ammoText) { ammoEl.textContent = ammoText; lastHud.ammo = ammoText; }
  if (lastHud.weapon !== d.name) { weaponNameEl.textContent = d.name; lastHud.weapon = d.name; }
  const scopeText = scoped ? '关镜' : '开镜';
  if (lastHud.scope !== scopeText) { btnScope.textContent = scopeText; lastHud.scope = scopeText; }
  weaponBarButtons.forEach((b, i) => b.classList.toggle('active', i === current));
  if (toastTimer > 0) {
    toastTimer -= 1 / 60;
    if (toastTimer <= 0) toastEl.classList.remove('show');
  }
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  baseFov = camera.aspect < 0.8 ? 100 : 80;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 150));

/* ---------- loop ---------- */
let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  time += dt;
  if (running && !settingsOpen) {
    updatePlayer(dt);
    updateCamera(dt);
    updateWeapons(dt);
    updateViewModel(dt);
    updateHud();
  } else if (!running) {
    camera.position.set(player.x, 1.62, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
