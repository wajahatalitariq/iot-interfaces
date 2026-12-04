import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, led, setLed, screen, fillPanel, font, pulser, glow } from '../kit.js';

const DW = 2.0, DH = 1.8, WALL = 0.22, DEPTH = 2.6, N = 5, PH = DH / N;
const Z_DOOR = DEPTH / 2 - WALL - 0.04;
const R = 0.22, ARC = (Math.PI / 2) * R;
const TRAVEL = N * PH + ARC + 0.02;

// Position along the door track: up the opening, round a quarter bend, back under the roof.
function track(s, out) {
  if (s <= 0) return out.set(DH + s, Z_DOOR, 0);
  if (s < ARC) {
    const th = s / R;
    return out.set(DH + R * Math.sin(th), Z_DOOR - R + R * Math.cos(th), -th);
  }
  return out.set(DH + R, Z_DOOR - R - (s - ARC), -Math.PI / 2);
}

function drawPhone(ctx, w, h, s) {
  fillPanel(ctx, w, h, '#121210');
  ctx.fillStyle = CSS.muted;
  ctx.font = font(22);
  ctx.fillText('GARAGE', 26, 56);
  // signal bars
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = s.sphone_signal || i < 2 ? CSS.mint : CSS.line;
    ctx.fillRect(w - 110 + i * 20, 58 - (i + 1) * 9, 12, (i + 1) * 9);
  }
  const open = s.door_state === 'open';
  ctx.fillStyle = CSS.text;
  ctx.font = font(64, 600, 'sans');
  ctx.fillText(open ? 'Open' : 'Closed', 26, 190);
  ctx.fillStyle = CSS.muted;
  ctx.font = font(20);
  ctx.fillText(s.sphone_signal ? 'SIGNAL SENT' : 'STANDBY', 28, 230);
  // big round button
  ctx.beginPath();
  ctx.arc(w / 2, h - 170, 92, 0, Math.PI * 2);
  ctx.fillStyle = open ? CSS.accent : CSS.mint;
  ctx.fill();
  ctx.fillStyle = CSS.ink;
  ctx.font = font(30, 700, 'sans');
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'CLOSE' : 'OPEN', w / 2, h - 160);
  ctx.textAlign = 'left';
}

export default {
  id: 'garage',
  name: 'Smart Garage Door',
  file: 'IoT_Garage_Door',
  type: 'Smart Access Control',
  search: ['garage door', 'smart garage'],
  view: { pos: [5.6, 3.4, 7.0], target: [0.3, 1.1, 0] },

  initial: () => ({ door_state: 'closed', sphone_signal: false }),

  simulate(s) {
    const signal = Math.random() < 0.2;
    return { door_state: signal ? (s.door_state === 'open' ? 'closed' : 'open') : s.door_state, sphone_signal: signal };
  },

  readouts: (s) => [
    { key: 'door_state', value: s.door_state.toUpperCase(), alert: s.door_state === 'open' },
    { key: 'sphone_signal', value: s.sphone_signal ? 'TRUE' : 'FALSE' },
  ],

  controls: [
    { label: (s) => (s.door_state === 'open' ? 'Send close signal' : 'Send open signal'), run: (s) => ({ door_state: s.door_state === 'open' ? 'closed' : 'open', sphone_signal: true }) },
  ],

  build() {
    const group = new THREE.Group();
    const H = DH + 0.35;
    at(box(DW + 2 * WALL + 0.3, 0.06, DEPTH + 0.3, M.dark, 0.02), 0, 0.03, 0, group);
    at(box(WALL, H, DEPTH, M.shell, 0.02), -(DW / 2 + WALL / 2), H / 2, 0, group);
    at(box(WALL, H, DEPTH, M.shell, 0.02), DW / 2 + WALL / 2, H / 2, 0, group);
    at(box(DW, H, WALL, M.shell, 0.02), 0, H / 2, -DEPTH / 2 + WALL / 2, group);
    at(box(DW, 0.35, WALL, M.shell, 0.02), 0, DH + 0.175, DEPTH / 2 - WALL / 2, group);

    const hw = (DW + 2 * WALL + 0.3) / 2;
    const roofShape = new THREE.Shape().moveTo(-hw, 0).lineTo(hw, 0).lineTo(0, 0.55).closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: DEPTH + 0.3, bevelEnabled: false }), M.dark);
    roof.castShadow = true;
    at(roof, 0, H, -(DEPTH + 0.3) / 2, group);

    // rails following the track
    const pts = [];
    const v = new THREE.Vector3();
    for (let s = -DH; s <= TRAVEL; s += 0.05) {
      track(s, v);
      pts.push(new THREE.Vector3(0, v.x, v.y - 0.04));
    }
    const railGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.012, 6);
    for (const x of [-DW / 2 + 0.03, DW / 2 - 0.03]) at(new THREE.Mesh(railGeo, M.metal), x, 0, 0, group);

    // car parked inside
    const car = at(new THREE.Group(), 0, 0.06, -0.15, group);
    at(box(0.8, 0.3, 1.5, M.coral, 0.08), 0, 0.27, 0, car);
    at(box(0.7, 0.28, 0.8, M.ink, 0.08), 0, 0.53, -0.08, car);
    for (const [x, z] of [[-0.4, 0.45], [0.4, 0.45], [-0.4, -0.45], [0.4, -0.45]]) {
      const wheel = at(cyl(0.13, 0.13, 0.1, M.ink, 20), x, 0.13, z, car);
      wheel.rotation.z = Math.PI / 2;
    }
    for (const x of [-0.26, 0.26]) at(glow(0.3, C.text, 0.5), x, 0.3, 0.76, car);

    const garageLight = at(new THREE.PointLight(0xf6f1e4, 0, 3.5, 1.4), 0, DH, -0.4, group);

    // sectional door panels
    const panels = [];
    for (let i = 0; i < N; i++) {
      const p = new THREE.Group();
      at(box(DW - 0.05, PH - 0.012, 0.05, M.dark, 0.015), 0, 0, 0, p);
      for (let j = 0; j < 4; j++) {
        const x = -DW / 2 + 0.27 + j * ((DW - 0.54) / 3);
        if (i === 0) at(box(0.36, 0.14, 0.02, M.glass, 0.01), x, 0, 0.03, p);
        else at(box(0.38, 0.2, 0.012, M.line, 0.01), x, 0, 0.028, p);
      }
      if (i === 0) at(box(DW - 0.1, 0.012, 0.012, new THREE.MeshBasicMaterial({ color: C.mint }), 0), 0, PH / 2 - 0.02, 0.03, p);
      group.add(p);
      panels.push({ mesh: p, s0: -(i * PH + PH / 2) });
    }
    const door = { travel: 0 };
    const layoutDoor = () => {
      for (const { mesh, s0 } of panels) {
        track(s0 + door.travel, v);
        mesh.position.set(0, v.x, v.y);
        mesh.rotation.x = v.z;
      }
    };
    layoutDoor();

    const receiver = at(box(0.22, 0.1, 0.08, M.ink, 0.02), DW / 2 - 0.25, DH + 0.2, DEPTH / 2 + 0.02, group);
    const receiverLed = at(led(C.mint, 0.022), 0.06, 0, 0.045, receiver);

    // phone remote
    const phone = at(new THREE.Group(), DW / 2 + WALL + 0.85, 1.15, 1.25, group);
    phone.rotation.y = -0.45;
    at(box(0.36, 0.7, 0.04, M.ink, 0.05), 0, 0, 0, phone);
    const phoneScreen = screen(0.32, 0.64, drawPhone, { px: 320 });
    at(phoneScreen.mesh, 0, 0, 0.022, phone);
    const signal = pulser(C.mint, { size: 0.9 });
    signal.group.rotation.y = -Math.PI / 2;
    phone.add(signal.group);

    return {
      group,
      apply(s, prev) {
        phoneScreen.redraw(s);
        const open = s.door_state === 'open';
        if (s.sphone_signal) {
          signal.burst(3);
          setLed(receiverLed, true, { color: C.lavender, duration: 120 });
          setTimeout(() => setLed(receiverLed, true, { color: open ? C.accent : C.mint }), 500);
        } else {
          setLed(receiverLed, true, { color: open ? C.accent : C.mint });
        }
        if (prev && prev.door_state === s.door_state) return;
        animate(door, { travel: open ? TRAVEL : 0, delay: s.sphone_signal ? 450 : 0, duration: 2400, ease: 'inOutSine', onUpdate: layoutDoor });
        animate(garageLight, { intensity: open ? 5 : 0, duration: 800, delay: open ? 300 : 1200 });
      },
      tick(dt, t) {
        phone.position.y = 1.15 + Math.sin(t * 1.6) * 0.04;
      },
    };
  },
};
