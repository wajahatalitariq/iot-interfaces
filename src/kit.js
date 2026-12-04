// Shared palette, materials and geometry helpers for every device model.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { animate } from 'animejs';

// Palette taken from the portfolio's CSS variables (--bg, --surface, --text, ...).
export const CSS = {
  bg: '#232321',
  surface: '#2b2b28',
  text: '#f1efe8',
  muted: '#b5b5ac',
  line: '#43433d',
  accent: '#ff7768',
  mint: '#b3df93',
  lavender: '#c0b5ff',
  ink: '#161614',
};
export const C = Object.fromEntries(Object.entries(CSS).map(([k, v]) => [k, new THREE.Color(v).getHex()]));

const std = (color, roughness, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const M = {
  shell: std(C.text, 0.42, 0.02),
  dark: std(C.surface, 0.6, 0.08),
  ink: std(0x1b1b19, 0.5, 0.1),
  line: std(C.line, 0.75),
  muted: std(C.muted, 0.55),
  metal: std(0xcfcfc6, 0.28, 0.85),
  mint: std(C.mint, 0.5),
  coral: std(C.accent, 0.45),
  lavender: std(C.lavender, 0.5),
  glass: new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false,
  }),
};

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const walk = (v, step, a, b) => clamp(v + (Math.random() - 0.5) * 2 * step, a, b);
export const round = (v, d = 1) => +v.toFixed(d);
export const font = (px, weight = 500, family = 'mono') =>
  `${weight} ${px}px ${family === 'mono' ? '"IBM Plex Mono", monospace' : '"DM Sans", sans-serif'}`;

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function box(w, h, d, material, r = Math.min(w, h, d) * 0.12) {
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
  return shadowed(new THREE.Mesh(geo, material));
}

export function cyl(rt, rb, h, material, seg = 32) {
  return shadowed(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material));
}

export function sphere(r, material, w = 24, h = 16) {
  return shadowed(new THREE.Mesh(new THREE.SphereGeometry(r, w, h), material));
}

/** Position a mesh and optionally parent it, returning the mesh. */
export function at(obj, x, y, z, parent) {
  obj.position.set(x, y, z);
  parent?.add(obj);
  return obj;
}

/** A cylinder running from point a to point b. */
export function strut(a, b, r, material) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const m = cyl(r, r, A.distanceTo(B), material, 12);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  return m;
}

/** Status LED: own material so it can glow independently. */
export function led(color, r = 0.03) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1e1e1c, emissive: color, emissiveIntensity: 0.05, roughness: 0.3 });
  return new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
}

export function setLed(mesh, on, { color, intensity = 2.6, duration = 320 } = {}) {
  if (color !== undefined) mesh.material.emissive.set(color);
  animate(mesh.material, { emissiveIntensity: on ? intensity : 0.05, duration, ease: 'outQuad' });
}

/** A canvas-backed texture you can redraw from device state. */
export function canvasTexture(px, aspect, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.round(px / aspect);
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  let last;
  const redraw = (state = last) => {
    last = state;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    draw(ctx, canvas.width, canvas.height, state);
    texture.needsUpdate = true;
  };
  // Web fonts load after first paint; redraw once they are ready.
  document.fonts?.ready.then(() => redraw());
  return { texture, redraw };
}

/** Self-lit display. Pass a geometry to make round screens. */
export function screen(w, h, draw, { px = 384, geometry } = {}) {
  const { texture, redraw } = canvasTexture(px, w / h, draw);
  const mesh = new THREE.Mesh(
    geometry ?? new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  return { mesh, redraw };
}

export function fillPanel(ctx, w, h, color = '#151513') {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

let glowTex;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** Soft additive glow quad (halos, light pools). */
export function glow(size, color, opacity = 0.6) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: glowTexture(), color, transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    }),
  );
}

/** Expanding rings for signals and pings. Rings lie in the group's XY plane. */
export function pulser(color, { count = 3, size = 1 } = {}) {
  const group = new THREE.Group();
  const rings = Array.from({ length: count }, () => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(size - Math.min(size * 0.07, 0.035), size, 96),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
      }),
    );
    m.scale.setScalar(0.01);
    group.add(m);
    return m;
  });
  let k = 0;
  const fire = (delay = 0) => {
    const m = rings[k++ % count];
    animate(m.scale, { x: [0.05, 1], y: [0.05, 1], z: [0.05, 1], delay, duration: 1300, ease: 'outExpo' });
    animate(m.material, { opacity: [0.95, 0], delay, duration: 1300, ease: 'inQuad' });
  };
  const burst = (n = 3, gap = 180) => {
    for (let i = 0; i < n; i++) fire(i * gap);
  };
  return { group, fire, burst };
}
