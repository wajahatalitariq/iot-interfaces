import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { animate, stagger } from 'animejs';
import { C, M, cyl, at } from './kit.js';
import deviceDefs from './devices/index.js';
import attackDefs from './attacks/index.js';

const POLL_MS = 1600;
const LOG_LINES = 6;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);

// ---------- renderer / scene ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(C.bg);
scene.fog = new THREE.Fog(C.bg, 11, 24);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(6, 4, 8);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.minDistance = 2.5;
controls.maxDistance = 12;
controls.maxPolarAngle = Math.PI * 0.49;
controls.autoRotateSpeed = 0.6;
controls.autoRotate = !reduceMotion;

scene.add(new THREE.HemisphereLight(C.text, C.bg, 0.7));
const key = new THREE.DirectionalLight(0xfff6ea, 2.2);
key.position.set(4, 7, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
key.shadow.bias = -0.0004;
scene.add(key);
// low rim lights: tint the silhouettes, not the floor
const rimCoral = new THREE.DirectionalLight(C.accent, 1.1);
rimCoral.position.set(-5, 0.6, -4);
const rimMint = new THREE.DirectionalLight(C.mint, 0.8);
rimMint.position.set(5, 0.6, -5);
scene.add(rimCoral, rimMint);

// floor, pedestal and orbit rings
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x262624, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.14;
floor.receiveShadow = true;
scene.add(floor);
at(cyl(2.3, 2.38, 0.14, M.dark, 96), 0, -0.07, 0, scene).castShadow = false;
const edge = new THREE.Mesh(new THREE.TorusGeometry(2.31, 0.008, 6, 160), new THREE.MeshBasicMaterial({ color: C.mint, toneMapped: false }));
edge.rotation.x = Math.PI / 2;
edge.position.y = 0.001;
scene.add(edge);
const rings = new THREE.Group();
for (const r of [3.0, 3.8, 5.0, 6.6]) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.01, 160), new THREE.MeshBasicMaterial({ color: C.line, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.135;
  rings.add(ring);
}
for (let i = 0; i < 72; i++) {
  const a = (i / 72) * Math.PI * 2;
  const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.012, i % 6 ? 0.08 : 0.2), new THREE.MeshBasicMaterial({ color: i % 18 ? C.line : C.accent, side: THREE.DoubleSide }));
  tick.rotation.set(-Math.PI / 2, 0, -a);
  tick.position.set(Math.sin(a) * 3.4, -0.134, Math.cos(a) * 3.4);
  rings.add(tick);
}
scene.add(rings);

// ---------- devices ----------
const stage = new THREE.Group();
scene.add(stage);
// devices and attack scenes share one interface (see devices/index.js, attacks/define.js)
const devices = [...deviceDefs, ...attackDefs].map((def) => {
  const model = def.build();
  model.group.visible = false;
  stage.add(model.group);
  const device = { def, ...model, state: def.initial(), log: [] };
  device.apply(device.state, null);
  return device;
});

// ---------- UI ----------
const ui = {
  lists: { devices: $('device-list'), attacks: $('attack-list') },
  tabs: [...document.querySelectorAll('.nav-tabs button')],
  fileLabel: $('d-file-label'),
  tagsTitle: $('d-tags-title'),
  eyebrow: $('d-eyebrow'),
  name: $('d-name'),
  file: $('d-file'),
  readouts: $('d-readouts'),
  controls: $('d-controls'),
  log: $('d-log'),
  search: $('d-search'),
  panel: $('panel'),
};
const pad = (i) => String(i + 1).padStart(2, '0');

const groupOf = (d) => d.def.group ?? 'devices';
const indexInGroup = (d) => devices.filter((x) => groupOf(x) === groupOf(d)).indexOf(d);
let shownGroup = null;

devices.forEach((d, i) => {
  const li = document.createElement('li');
  li.innerHTML = `<button type="button"><span class="num">${pad(indexInGroup(d))}</span><span class="nm"></span><span class="fl"></span></button>`;
  li.querySelector('.nm').textContent = d.def.name;
  li.querySelector('.fl').textContent = groupOf(d) === 'attacks' ? d.def.type : d.def.file;
  li.querySelector('button').addEventListener('click', () => select(i));
  ui.lists[groupOf(d)].append(li);
});

function showGroup(group) {
  if (group === shownGroup) return;
  shownGroup = group;
  for (const [g, list] of Object.entries(ui.lists)) list.hidden = g !== group;
  ui.tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.group === group)));
  animate(ui.lists[group].children, { opacity: [0, 1], translateX: [-16, 0], delay: stagger(45), duration: 600, ease: 'outExpo' });
}
ui.tabs.forEach((t) => t.addEventListener('click', () => showGroup(t.dataset.group)));

let active = -1;
let readoutEls = [];

function renderPanel(device) {
  const { def } = device;
  ui.eyebrow.textContent = `${pad(indexInGroup(device))} / ${def.type}`;
  ui.name.textContent = def.name;
  ui.file.textContent = def.file;
  ui.fileLabel.textContent = def.fileLabel ?? 'dataset';
  ui.tagsTitle.textContent = def.tagsTitle ?? '3D model search terms';

  ui.readouts.replaceChildren();
  readoutEls = def.readouts(device.state).map((r) => {
    const li = document.createElement('li');
    li.className = 'readout';
    li.innerHTML = '<span class="k"></span><span class="v"><b></b><small></small></span><span class="bar"><i></i></span>';
    li.querySelector('.k').textContent = r.key;
    li.querySelector('small').textContent = r.unit ?? '';
    if (r.min === undefined) li.querySelector('.bar').remove();
    ui.readouts.append(li);
    return { li, value: li.querySelector('b'), bar: li.querySelector('.bar i'), proxy: { v: typeof r.value === 'number' ? r.value : 0 } };
  });
  renderReadouts(device, true);
  renderControls(device);
  renderLog(device);

  ui.search.replaceChildren(...(def.tags ?? def.search).map((s) => Object.assign(document.createElement('span'), { className: 'chip', textContent: s })));
  animate(ui.panel.querySelectorAll('.reveal'), { opacity: [0, 1], translateY: [14, 0], delay: stagger(55), duration: 650, ease: 'outExpo' });
}

function renderReadouts(device, instant = false) {
  device.def.readouts(device.state).forEach((r, i) => {
    const el = readoutEls[i];
    el.li.classList.toggle('alert', !!r.alert);
    if (typeof r.value === 'number') {
      const fmt = (v) => v.toFixed(r.decimals ?? 0);
      if (instant) {
        el.proxy.v = r.value;
        el.value.textContent = fmt(r.value);
      } else {
        animate(el.proxy, { v: r.value, duration: 700, ease: 'outExpo', onUpdate: () => (el.value.textContent = fmt(el.proxy.v)) });
      }
      if (r.min !== undefined) el.bar.style.width = `${(Math.min(1, Math.max(0, (r.value - r.min) / (r.max - r.min))) * 100).toFixed(1)}%`;
    } else if (el.value.textContent !== r.value) {
      el.value.textContent = r.value;
      if (!instant) animate(el.value, { opacity: [0.2, 1], duration: 500, ease: 'outQuad' });
    }
  });
}

function renderControls(device) {
  ui.controls.replaceChildren(
    ...device.def.controls.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'action';
      b.textContent = c.label(device.state);
      b.addEventListener('click', () => {
        step(device, c.run(device.state), 'manual');
        animate(b, { scale: [0.94, 1], duration: 500, ease: 'outElastic(1, .5)' });
      });
      return b;
    }),
  );
}

function refreshControlLabels(device) {
  [...ui.controls.children].forEach((b, i) => (b.textContent = device.def.controls[i].label(device.state)));
}

function logLine(device, source) {
  const time = new Date().toLocaleTimeString([], { hour12: false });
  const pairs = device.def.readouts(device.state).map((r) => `${r.key.split(' ')[0]}=${typeof r.value === 'number' ? r.value.toFixed(r.decimals ?? 0) : r.value.toLowerCase()}`);
  return { time, source, text: pairs.join('  ') };
}

function renderLog(device) {
  ui.log.replaceChildren(
    ...device.log.map((l) => {
      const li = document.createElement('li');
      li.innerHTML = '<time></time><span class="src"></span><span class="txt"></span>';
      li.querySelector('time').textContent = l.time;
      li.querySelector('.src').textContent = l.source;
      li.querySelector('.src').dataset.src = l.source;
      li.querySelector('.txt').textContent = l.text;
      return li;
    }),
  );
}

function step(device, next, source) {
  const prev = device.state;
  device.state = next;
  device.apply(next, prev);
  device.log.unshift(logLine(device, source));
  device.log.length = Math.min(device.log.length, LOG_LINES);
  if (devices[active] === device) {
    renderReadouts(device);
    refreshControlLabels(device);
    renderLog(device);
    animate(ui.log.firstElementChild, { opacity: [0, 1], translateX: [-10, 0], duration: 500, ease: 'outExpo' });
  }
}

// ---------- switching devices ----------
function select(i) {
  if (i === active) return;
  const prev = devices[active];
  const next = devices[i];
  active = i;

  if (prev) {
    animate(prev.group.scale, {
      x: 0.001, y: 0.001, z: 0.001, duration: 420, ease: 'inBack(1.6)',
      onComplete: () => devices[active] !== prev && (prev.group.visible = false),
    });
    animate(prev.group.rotation, { y: Math.PI / 2, duration: 420, ease: 'inQuad' });
  }
  next.group.visible = true;
  next.group.scale.setScalar(0.001);
  next.group.rotation.y = -Math.PI * 0.6;
  const delay = prev ? 300 : 200;
  animate(next.group.scale, { x: 1, y: 1, z: 1, delay, duration: 1200, ease: 'outElastic(1, .75)' });
  animate(next.group.rotation, { y: 0, delay, duration: 1400, ease: 'outExpo' });

  const { pos, target } = next.def.view;
  animate(camera.position, { x: pos[0], y: pos[1], z: pos[2], duration: 1500, ease: 'inOutCubic' });
  animate(controls.target, { x: target[0], y: target[1], z: target[2], duration: 1500, ease: 'inOutCubic' });
  animate(edge.scale, { x: [1.08, 1], y: [1.08, 1], duration: 1200, ease: 'outElastic(1, .6)' });
  // pedestal rim: mint for devices, coral for attack scenes
  const rim = new THREE.Color(groupOf(next) === 'attacks' ? C.accent : C.mint);
  animate(edge.material.color, { r: rim.r, g: rim.g, b: rim.b, duration: 800 });

  showGroup(groupOf(next));
  devices.forEach((d, k) => ui.lists[groupOf(d)].children[indexInGroup(d)].querySelector('button').toggleAttribute('aria-current', k === i));
  renderPanel(next);
  history.replaceState(null, '', `#${next.def.id}`);
}

addEventListener('keydown', (e) => {
  if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') select((active + 1) % devices.length);
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') select((active - 1 + devices.length) % devices.length);
});

// ---------- live feed + motion toggles ----------
let feedOn = true;
let motionOn = !reduceMotion;
const feedBtn = $('toggle-feed');
const motionBtn = $('toggle-motion');
const syncToggles = () => {
  feedBtn.textContent = feedOn ? 'Pause feed' : 'Resume feed';
  feedBtn.setAttribute('aria-pressed', String(!feedOn));
  motionBtn.textContent = motionOn ? 'Pause motion' : 'Resume motion';
  motionBtn.setAttribute('aria-pressed', String(!motionOn));
  $('live').classList.toggle('off', !feedOn);
  controls.autoRotate = motionOn;
};
feedBtn.addEventListener('click', () => ((feedOn = !feedOn), syncToggles()));
motionBtn.addEventListener('click', () => ((motionOn = !motionOn), syncToggles()));
syncToggles();

setInterval(() => {
  if (!feedOn || document.hidden || active < 0) return;
  const d = devices[active];
  step(d, d.def.simulate(d.state), 'poll');
}, POLL_MS);

// ---------- sizing ----------
function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep the model centred in the space between the side panels
  const desktop = matchMedia('(min-width: 900px)').matches;
  const nav = document.querySelector('.devices').getBoundingClientRect();
  const panel = ui.panel.getBoundingClientRect();
  const shift = desktop ? (w - panel.left - nav.right) / 2 : 0;
  camera.setViewOffset(w, h, shift, 0, w, h);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

// ---------- loop ----------
const timer = new THREE.Timer();
let t = 0;
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const mdt = motionOn ? Math.min(timer.getDelta(), 0.05) : 0;
  t += mdt;
  for (const d of devices) if (d.group.visible) d.tick?.(mdt, t);
  rings.rotation.y += mdt * 0.03;
  controls.update();
  renderer.render(scene, camera);
});

const start = Math.max(0, devices.findIndex((d) => `#${d.def.id}` === location.hash));
select(start);
