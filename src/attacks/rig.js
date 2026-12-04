// Shared props for attack scenes: attacker station, VM3 gate, VM2 server, packet streams.
import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, led, setLed, screen, canvasTexture, fillPanel, font, pulser, rand } from '../kit.js';

export const PHASE_COLOR = { idle: C.line, attack: C.accent, detected: C.accent, mitigated: C.mint };
export const ATTACKER = new THREE.Vector3(-1.75, 0, 0.75);
export const GATE_X = -0.5;
export const TARGET = new THREE.Vector3(1.0, 0, -0.2);

/** Camera-facing text label. */
export function tag(text, color = CSS.text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d');
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    g.clearRect(0, 0, 512, 96);
    g.font = font(36, 500);
    const w = Math.min(500, g.measureText(text).width + 44);
    g.fillStyle = 'rgba(27,27,25,.88)';
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect((512 - w) / 2, 14, w, 68, 6);
    g.fill();
    g.stroke();
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(text, 256, 61);
    texture.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  s.scale.set(1.0, 0.1875, 1);
  return s;
}

const TERM = {
  idle: [['[ ] standby, waiting for operator', CSS.muted]],
  attack: [['[*] payload in flight', CSS.text], ['[*] target responding', CSS.text]],
  detected: [['[!] flagged by VM2 conformer', CSS.accent], ['[!] session tagged', CSS.accent]],
  mitigated: [['[x] dropped at VM3 XDP gate', CSS.mint], ['[x] source 192.168.73.131 blocked', CSS.mint]],
};

function drawTerm(ctx, w, h, { cmd, phase, lines }) {
  fillPanel(ctx, w, h, '#0e0e0c');
  ctx.fillStyle = '#2b2b28';
  ctx.fillRect(0, 0, w, 30);
  [CSS.accent, CSS.muted, CSS.mint].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(20 + i * 20, 15, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = font(19);
  ctx.fillStyle = CSS.accent;
  ctx.fillText('root@kali:~#', 14, 62);
  ctx.fillStyle = CSS.text;
  // wrap the command across lines
  const words = cmd.split(' ');
  let line = '', y = 62, x = 160;
  for (const word of words) {
    if (ctx.measureText(line + word).width > w - x - 14) {
      ctx.fillText(line, x, y);
      line = '';
      y += 26;
      x = 14;
    }
    line += word + ' ';
  }
  ctx.fillText(line, x, y);
  y += 40;
  for (const [text, color] of lines ?? TERM[phase]) {
    ctx.fillStyle = color;
    ctx.fillText(text, 14, y);
    y += 28;
  }
  if (phase === 'attack') {
    ctx.fillStyle = CSS.text;
    ctx.fillRect(14, y - 18, 11, 20);
  }
}

/** Kali laptop on a desk. `lines` overrides terminal output per phase. */
export function attackerStation(cmd, lines = {}) {
  const group = new THREE.Group();
  at(box(0.9, 0.55, 0.65, M.dark, 0.03), 0, 0.275, 0, group);
  const lap = at(new THREE.Group(), 0, 0.55, 0, group);
  at(box(0.72, 0.04, 0.5, M.ink, 0.015), 0, 0.02, 0, lap);
  at(box(0.6, 0.006, 0.2, M.line, 0), 0, 0.043, 0.09, lap);
  const lid = at(new THREE.Group(), 0, 0.04, -0.24, lap);
  lid.rotation.x = -0.28;
  at(box(0.72, 0.48, 0.025, M.ink, 0.015), 0, 0.24, 0, lid);
  const term = screen(0.68, 0.44, drawTerm, { px: 440 });
  at(term.mesh, 0, 0.245, 0.0135, lid);
  at(tag('VM1 · KALI', CSS.accent), 0, 1.45, 0, group);
  const show = (phase) => term.redraw({ cmd, phase, lines: lines[phase] });
  show('idle');
  return { group, show };
}

/** VM3 bridge firewall: a gate whose shield lights when XDP drops traffic. Spans the z axis. */
export function firewallGate(h = 1.6, w = 1.9) {
  const group = new THREE.Group();
  for (const z of [-w / 2, w / 2]) at(box(0.12, h, 0.12, M.dark, 0.02), 0, h / 2, z, group);
  at(box(0.14, 0.1, w + 0.12, M.dark, 0.02), 0, h, 0, group);
  const { texture } = canvasTexture(256, w / h, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let x = 0; x <= cw; x += 22) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke(); }
    for (let y = 0; y <= ch; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke(); }
  });
  const mat = new THREE.MeshBasicMaterial({
    map: texture, color: C.mint, transparent: true, opacity: 0.05, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const shield = at(new THREE.Mesh(new THREE.PlaneGeometry(w, h - 0.1), mat), 0, (h - 0.1) / 2, 0, group);
  shield.rotation.y = Math.PI / 2;
  at(tag('VM3 · XDP GATE', CSS.mint), 0, h + 0.3, 0, group);
  let armed = false, last = 0;
  return {
    group,
    arm(on) {
      armed = on;
      animate(mat, { opacity: on ? 0.3 : 0.05, duration: 500, ease: 'outQuad' });
    },
    flash() {
      const now = performance.now();
      if (now - last < 140) return;
      last = now;
      animate(mat, { opacity: [0.75, armed ? 0.3 : 0.05], duration: 380, ease: 'outQuad' });
    },
  };
}

/** VM2 server tower with a column of load LEDs on its front (+z). */
export function serverTower(label = 'VM2 · AI BRAIN', h = 1.5) {
  const group = new THREE.Group();
  at(box(0.64, h, 0.74, M.shell, 0.03), 0, h / 2, 0, group);
  at(box(0.52, h - 0.2, 0.01, M.ink, 0.004), 0, h / 2, 0.371, group);
  const leds = [];
  for (let y = 0.22; y < h - 0.15; y += 0.11) {
    at(box(0.34, 0.022, 0.006, M.line, 0), -0.05, y, 0.378, group);
    leds.push(at(led(C.mint, 0.017), 0.18, y, 0.38, group));
  }
  at(tag(label, CSS.text), 0, h + 0.3, 0, group);
  return {
    group,
    leds,
    load(level, color = C.mint) {
      leds.forEach((l, i) => setLed(l, i / leds.length < level, { color, intensity: 2 }));
    },
  };
}

/** Quadratic arc between two points, lifted in the middle. */
export function arc(a, b, lift = 0.6) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y += lift;
  return new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
}

/** Curve parameter where the path crosses plane x (in travel direction), or null. */
export function crossAt(curve, x) {
  const dir = Math.sign(curve.getPointAt(1).x - curve.getPointAt(0).x);
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    if ((curve.getPointAt(t).x - x) * dir >= 0) return t;
  }
  return null;
}

/**
 * Packets flowing along a curve. Set `rate` (per second); set `blockAt` (curve t) to stop
 * them there, which fires `onBlock`. Call update(dt) every frame.
 */
export function packets(curve, { color = C.accent, count = 60, size = 0.05, speed = 0.45, jitter = 0.04, geometry } = {}) {
  const mesh = new THREE.InstancedMesh(
    geometry ?? new THREE.BoxGeometry(size, size, size),
    new THREE.MeshBasicMaterial({ color, toneMapped: false }),
    count,
  );
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const items = Array.from({ length: count }, () => ({ alive: false, t: 0, j: new THREE.Vector3() }));
  const d = new THREE.Object3D();
  let acc = 0;
  const s = {
    mesh, rate: 0, speed, blockAt: null, onBlock: null, onArrive: null,
    update(dt) {
      acc += dt * s.rate;
      while (acc >= 1) {
        acc -= 1;
        const it = items.find((i) => !i.alive);
        if (!it) break;
        it.alive = true;
        it.t = 0;
        it.j.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(jitter);
      }
      items.forEach((it, i) => {
        if (it.alive) {
          it.t += dt * s.speed;
          if (s.blockAt != null && it.t >= s.blockAt) {
            it.alive = false;
            s.onBlock?.();
          } else if (it.t >= 1) {
            it.alive = false;
            s.onArrive?.();
          }
        }
        if (it.alive) {
          d.position.copy(curve.getPointAt(it.t)).add(it.j);
          d.rotation.set(it.t * 6, it.t * 4, 0);
          d.scale.setScalar(1);
        } else {
          d.scale.setScalar(0);
        }
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  s.update(0);
  return s;
}

/** Ground ring that shows the attack phase; bursts when the attack is detected. */
export function phaseRing(r = 0.9) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: C.line, side: THREE.DoubleSide, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.025, r, 96), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  const ping = pulser(C.accent, { size: r * 1.6 });
  ping.group.rotation.x = -Math.PI / 2;
  ping.group.position.y = 0.012;
  group.add(ring, ping.group);
  return {
    group,
    set(phase) {
      const c = new THREE.Color(PHASE_COLOR[phase]);
      animate(mat.color, { r: c.r, g: c.g, b: c.b, duration: 400 });
      if (phase === 'detected') ping.burst(3, 200);
    },
  };
}

/** Standard layout: attacker → gate → target. Returns the pieces plus a stream wired to the gate. */
export function standardRig(group, { cmd, lines, ringRadius, streamOpts = {}, lift = 0.7, hitPoint } = {}) {
  const station = attackerStation(cmd, lines);
  at(station.group, ATTACKER.x, 0, ATTACKER.z, group);
  const gate = firewallGate();
  at(gate.group, GATE_X, 0, 0.2, group);
  const from = ATTACKER.clone().setY(0.95);
  const to = hitPoint ?? TARGET.clone().setY(0.8);
  const curve = arc(from, to, lift);
  const stream = packets(curve, streamOpts);
  group.add(stream.mesh);
  stream.onBlock = () => gate.flash();
  const ring = phaseRing(ringRadius ?? 0.9);
  at(ring.group, TARGET.x, 0, TARGET.z, group);
  return { station, gate, stream, curve, ring, cut: crossAt(curve, GATE_X) };
}

/** Default phase behaviour for a standard rig: traffic flows while attacking, the gate drops it once mitigated. */
export function driveRig(rig, phase, rate) {
  const active = phase === 'attack' || phase === 'detected';
  rig.station.show(phase);
  rig.ring.set(phase);
  rig.gate.arm(phase === 'mitigated');
  rig.stream.rate = active ? rate : phase === 'mitigated' ? rate * 0.6 : 0;
  rig.stream.blockAt = phase === 'mitigated' ? rig.cut : null;
}
