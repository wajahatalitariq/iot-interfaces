import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, led, setLed, screen, fillPanel, font, clamp, rand } from '../kit.js';

const RAIL_Y = 1.15, MOD_H = 1.0, MOD_D = 0.5, MOD_Z = -0.05;
const FC = [
  { code: 'FC1', name: 'COILS', key: 'coils', color: C.mint, css: CSS.mint },
  { code: 'FC2', name: 'DISCRETE IN', key: 'discrete_inputs', color: C.lavender, css: CSS.lavender },
  { code: 'FC3', name: 'HOLDING REG', key: 'holding_register', color: C.accent, css: CSS.accent },
  { code: 'FC4', name: 'INPUT REG', key: 'input_register', color: C.text, css: CSS.text },
];
const bits = (n) => Array.from({ length: 8 }, (_, i) => (n >> (7 - i)) & 1);
const toBin = (n) => n.toString(2).padStart(8, '0');

function drawCpu(ctx, w, h, s) {
  fillPanel(ctx, w, h);
  ctx.font = font(22);
  ctx.fillStyle = CSS.mint;
  ctx.fillText('MODBUS/TCP  ID 01', 18, 36);
  ctx.fillStyle = CSS.text;
  ctx.font = font(34, 500);
  ctx.fillText(`${s.op.toUpperCase()} ${s.last_fc}`, 18, 92);
  ctx.font = font(22);
  ctx.fillStyle = CSS.muted;
  ctx.fillText(`HR0 ${String(s.holding_register).padStart(5, '0')}`, 18, 140);
  ctx.fillText(`IR0 ${String(s.input_register).padStart(5, '0')}`, 18, 172);
  ctx.fillText(`CO  ${toBin(s.coils)}`, 18, 204);
  ctx.fillText(`DI  ${toBin(s.discrete_inputs)}`, 18, 236);
}

function drawTag(fc) {
  return (ctx, w, h) => {
    fillPanel(ctx, w, h);
    ctx.fillStyle = fc.css;
    ctx.font = font(44, 600, 'sans');
    ctx.fillText(fc.code, 14, 52);
    ctx.fillStyle = CSS.muted;
    ctx.font = font(17);
    ctx.fillText(fc.name, 14, 86);
  };
}

export default {
  id: 'modbus',
  name: 'Smart Modbus',
  file: 'IoT_Modbus',
  type: 'Industrial Controller (IIoT)',
  search: ['industrial plc', 'modbus controller', 'industrial gateway'],
  view: { pos: [3.4, 2.5, 6.4], target: [0.2, 1.0, 0] },

  initial: () => ({ coils: 0b10110010, discrete_inputs: 0b01100101, holding_register: 1234, input_register: 2048, last_fc: 'FC3', op: 'read' }),

  simulate(s) {
    const next = FC[(FC.findIndex((f) => f.code === s.last_fc) + 1) % FC.length].code;
    const flip = () => (Math.random() < 0.5 ? 1 << Math.floor(rand(0, 8)) : 0);
    return {
      ...s,
      coils: s.coils ^ flip(),
      discrete_inputs: s.discrete_inputs ^ flip() ^ flip(),
      holding_register: Math.random() < 0.15 ? Math.floor(rand(0, 65535)) : s.holding_register,
      input_register: Math.round(clamp(s.input_register + rand(-180, 180), 0, 65535)),
      last_fc: next,
      op: 'read',
    };
  },

  readouts: (s) => [
    { key: 'coils · FC1', value: toBin(s.coils) },
    { key: 'discrete_inputs · FC2', value: toBin(s.discrete_inputs) },
    { key: 'holding_register · FC3', value: s.holding_register, min: 0, max: 65535 },
    { key: 'input_register · FC4', value: s.input_register, min: 0, max: 65535 },
    { key: 'last_request', value: `${s.op.toUpperCase()} ${s.last_fc}`, alert: s.op === 'write' },
  ],

  controls: [
    { label: () => 'Write holding register', run: (s) => ({ ...s, holding_register: Math.floor(rand(0, 65535)), last_fc: 'FC3', op: 'write' }) },
    { label: () => 'Write coils', run: (s) => ({ ...s, coils: Math.floor(rand(0, 256)), last_fc: 'FC1', op: 'write' }) },
  ],

  build() {
    const group = new THREE.Group();
    at(box(3.2, 1.9, 0.06, M.dark, 0.02), 0, 1.15, -0.36, group);
    // cable ducts
    for (const y of [2.0, 0.32]) {
      const duct = at(box(3.1, 0.18, 0.16, M.line, 0.02), 0, y, -0.25, group);
      for (let i = 0; i < 22; i++) at(box(0.025, 0.12, 0.005, M.ink, 0), -1.47 + i * 0.14, 0, 0.082, duct);
    }
    at(box(3.0, 0.1, 0.03, M.metal, 0.005), 0, RAIL_Y, -0.31, group);

    let x = -1.32;
    const slot = (w) => {
      const cx = x + w / 2;
      x += w + 0.02;
      return cx;
    };

    // power supply
    const psuX = slot(0.46);
    const psu = at(new THREE.Group(), psuX, RAIL_Y, MOD_Z, group);
    at(box(0.46, MOD_H, MOD_D, M.shell, 0.03), 0, 0, 0, psu);
    for (let i = 0; i < 6; i++) at(box(0.32, 0.018, 0.01, M.line, 0), 0, 0.3 - i * 0.05, MOD_D / 2 + 0.003, psu);
    const psuLed = at(led(C.mint, 0.022), -0.12, -0.15, MOD_D / 2 + 0.01, psu);

    // CPU
    const cpuX = slot(0.64);
    const cpu = at(new THREE.Group(), cpuX, RAIL_Y, MOD_Z, group);
    at(box(0.64, MOD_H, MOD_D, M.shell, 0.03), 0, 0, 0, cpu);
    at(box(0.56, 0.4, 0.01, M.ink, 0.01), 0, 0.22, MOD_D / 2 + 0.003, cpu);
    const cpuScreen = screen(0.52, 0.36, drawCpu, { px: 384 });
    at(cpuScreen.mesh, 0, 0.22, MOD_D / 2 + 0.01, cpu);
    const runLed = at(led(C.mint, 0.02), -0.2, -0.08, MOD_D / 2 + 0.01, cpu);
    const errLed = at(led(C.accent, 0.02), -0.12, -0.08, MOD_D / 2 + 0.01, cpu);
    const comLed = at(led(C.lavender, 0.02), -0.04, -0.08, MOD_D / 2 + 0.01, cpu);
    for (const px of [-0.12, 0.12]) at(box(0.16, 0.12, 0.04, M.ink, 0.01), px, -0.3, MOD_D / 2 + 0.01, cpu);

    // I/O modules, one per function code
    const modules = FC.map((fc) => {
      const mx = slot(0.36);
      const g = at(new THREE.Group(), mx, RAIL_Y, MOD_Z, group);
      at(box(0.36, MOD_H, MOD_D, M.shell, 0.03), 0, 0, 0, g);
      const tag = screen(0.3, 0.13, drawTag(fc), { px: 256 });
      at(tag.mesh, 0, 0.26, MOD_D / 2 + 0.004, g);
      const leds = [];
      for (let i = 0; i < 8; i++) {
        const col = i % 2, row = Math.floor(i / 2);
        leds.push(at(led(fc.color, 0.022), -0.06 + col * 0.12, 0.08 - row * 0.085, MOD_D / 2 + 0.01, g));
      }
      for (const ty of [MOD_H / 2 - 0.08, -MOD_H / 2 + 0.08]) {
        const term = at(box(0.32, 0.12, 0.16, M.mint, 0.015), 0, ty, MOD_D / 2 - 0.02, g);
        for (let k = 0; k < 4; k++) {
          const screw = at(cyl(0.022, 0.022, 0.02, M.metal, 10), -0.11 + k * 0.073, 0, 0.085, term);
          screw.rotation.x = Math.PI / 2;
        }
      }
      // wires up into the duct
      const wireMat = [M.coral, M.ink, M.lavender, M.ink];
      for (let k = 0; k < 4; k++) {
        const wire = at(cyl(0.012, 0.012, 0.32, wireMat[k], 6), mx - 0.11 + k * 0.073, RAIL_Y + MOD_H / 2 + 0.12, MOD_Z + MOD_D / 2 - 0.05, group);
        wire.castShadow = false;
      }
      return { fc, g, leds };
    });

    // gateway + ethernet cable
    const gateway = at(new THREE.Group(), 1.95, 0, 0.8, group);
    at(box(0.6, 0.16, 0.42, M.dark, 0.04), 0, 0.08, 0, gateway);
    at(cyl(0.02, 0.02, 0.4, M.ink, 8), -0.22, 0.36, -0.16, gateway);
    const gwLeds = [0, 1, 2].map((i) => at(led(C.lavender, 0.018), -0.1 + i * 0.08, 0.1, 0.215, gateway));
    const cable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cpuX + 0.12, RAIL_Y - 0.3, MOD_Z + MOD_D / 2 + 0.04),
      new THREE.Vector3(cpuX + 0.14, 0.55, 0.55),
      new THREE.Vector3(0.4, 0.06, 0.95),
      new THREE.Vector3(1.6, 0.06, 0.95),
      new THREE.Vector3(1.75, 0.09, 0.8),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 80, 0.018, 8), M.lavender));
    const packets = [0, 1, 2].map(() => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: C.mint, toneMapped: false }));
      p.visible = false;
      group.add(p);
      return p;
    });
    let pk = 0;
    const sendPacket = (from, to, color, delay = 0) => {
      const p = packets[pk++ % packets.length];
      const k = { t: from };
      p.material.color.set(color);
      animate(k, {
        t: to, delay, duration: 700, ease: 'inOutQuad',
        onBegin: () => (p.visible = true),
        onUpdate: () => p.position.copy(cable.getPointAt(k.t)),
        onComplete: () => (p.visible = false),
      });
    };

    return {
      group,
      apply(s) {
        cpuScreen.redraw(s);
        const write = s.op === 'write';
        setLed(psuLed, true);
        setLed(runLed, true);
        setLed(errLed, false);
        setLed(comLed, true, { duration: 60 });
        setTimeout(() => setLed(comLed, false), 700);
        gwLeds.forEach((l, i) => {
          setLed(l, true, { duration: 60, color: write ? C.accent : C.lavender });
          setTimeout(() => setLed(l, false), 300 + i * 120);
        });

        const values = { coils: s.coils, discrete_inputs: s.discrete_inputs, holding_register: s.holding_register & 255, input_register: s.input_register & 255 };
        for (const m of modules) {
          bits(values[m.fc.key]).forEach((on, i) => setTimeout(() => setLed(m.leds[i], !!on, { intensity: 2.2 }), 450 + i * 35));
          if (m.fc.code === s.last_fc) {
            animate(m.g.position, { z: [MOD_Z, MOD_Z + 0.08, MOD_Z], duration: 900, delay: 300, ease: 'outElastic(1, .6)' });
          }
        }
        // request out from the gateway, response back from the PLC
        sendPacket(1, 0, write ? C.accent : C.lavender);
        sendPacket(0, 1, C.mint, 750);
      },
    };
  },
};
