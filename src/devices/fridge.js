import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, led, setLed, screen, fillPanel, font, clamp, round, rand } from '../kit.js';

const W = 1.3, H = 2.3, D = 1.0, T = 0.06, SPLIT = 1.6;

function drawDisplay(ctx, w, h, s) {
  fillPanel(ctx, w, h);
  const hot = s.temp_condition === 'high';
  const tone = hot ? CSS.accent : CSS.mint;
  ctx.fillStyle = CSS.muted;
  ctx.font = font(20);
  ctx.fillText('FRIDGE', 20, 34);
  ctx.fillStyle = tone;
  ctx.textAlign = 'right';
  ctx.fillText(hot ? '▲ HIGH' : '▼ LOW', w - 20, 34);
  ctx.textAlign = 'left';
  ctx.fillStyle = CSS.text;
  ctx.font = font(86, 600, 'sans');
  ctx.fillText(`${s.fridge_temp.toFixed(1)}°`, 18, h - 40);
  // 0–10 °C scale along the bottom
  ctx.fillStyle = CSS.line;
  ctx.fillRect(20, h - 22, w - 40, 6);
  ctx.fillStyle = tone;
  ctx.fillRect(20, h - 22, (w - 40) * clamp(s.fridge_temp / 10, 0, 1), 6);
}

export default {
  id: 'fridge',
  name: 'Smart Fridge',
  file: 'IoT_Fridge',
  type: 'Smart Appliance',
  search: ['smart refrigerator', 'modern fridge'],
  view: { pos: [4.3, 2.9, 5.7], target: [0, 1.2, 0] },

  initial: () => ({ fridge_temp: 3.4, temp_condition: 'low', door: false }),

  simulate(s) {
    const drift = s.door ? 0.7 : (3.5 - s.fridge_temp) * 0.25;
    const spike = Math.random() < 0.06 ? rand(1.5, 3) : 0;
    const t = round(clamp(s.fridge_temp + drift + spike + rand(-0.3, 0.3), 0.5, 9.8), 1);
    return { ...s, fridge_temp: t, temp_condition: t > 5 ? 'high' : 'low' };
  },

  readouts: (s) => [
    { key: 'fridge_temp', value: s.fridge_temp, unit: '°C', min: 0, max: 10, decimals: 1, alert: s.temp_condition === 'high' },
    { key: 'temp_condition', value: s.temp_condition.toUpperCase(), alert: s.temp_condition === 'high' },
  ],

  controls: [
    { label: (s) => (s.door ? 'Close door' : 'Open door'), run: (s) => ({ ...s, door: !s.door }) },
    { label: () => 'Spike temperature', run: (s) => ({ ...s, fridge_temp: 7.6, temp_condition: 'high' }) },
  ],

  build() {
    const group = new THREE.Group();
    const body = at(new THREE.Group(), 0, 0.1, 0, group);
    const liner = new THREE.MeshStandardMaterial({ color: 0x3a3a35, roughness: 0.85 });

    // Open-front carcass so the interior shows when the doors swing.
    at(box(T, H, D, M.shell, 0.02), -W / 2 + T / 2, H / 2, 0, body);
    at(box(T, H, D, M.shell, 0.02), W / 2 - T / 2, H / 2, 0, body);
    at(box(W, T, D, M.shell, 0.02), 0, H - T / 2, 0, body);
    at(box(W, T, D, M.shell, 0.02), 0, T / 2, 0, body);
    at(box(W, H, T, M.shell, 0.02), 0, H / 2, -D / 2 + T / 2, body);
    at(box(W - 2 * T, H - 2 * T, 0.01, liner, 0), 0, H / 2, -D / 2 + T + 0.006, body);
    at(box(W - 2 * T, 0.05, D - T, M.shell, 0.01), 0, SPLIT, T / 2, body);

    for (const y of [0.5, 0.95, 1.3, 1.95]) at(box(W - 2 * T - 0.02, 0.02, D - T - 0.12, M.glass, 0), 0, y, 0, body);

    const food = [
      [cyl(0.07, 0.07, 0.26, M.coral), -0.3, 0.64, 0.05],
      [cyl(0.06, 0.06, 0.18, M.mint), -0.12, 0.6, -0.1],
      [box(0.3, 0.16, 0.22, M.lavender, 0.03), 0.25, 0.6, 0.0],
      [box(0.36, 0.12, 0.28, M.muted, 0.03), -0.1, 1.04, 0.0],
      [cyl(0.09, 0.09, 0.1, M.coral), 0.3, 1.02, 0.1],
      [box(0.5, 0.2, 0.3, M.mint, 0.04), 0, 2.07, -0.05],
    ];
    for (const [m, x, y, z] of food) at(m, x, y, z, body);

    const innerLight = at(new THREE.PointLight(0xf6f1e4, 0, 2.6, 1.5), 0, SPLIT - 0.15, 0.2, body);
    const lightStrip = at(box(W - 0.3, 0.02, 0.04, new THREE.MeshBasicMaterial({ color: 0x55554d }), 0), 0, SPLIT - 0.04, 0.3, body);

    const makeDoor = (h, y) => {
      const pivot = at(new THREE.Group(), -W / 2, y, D / 2 + 0.045, body);
      at(box(W, h, 0.09, M.shell, 0.035), W / 2, h / 2, 0, pivot);
      at(box(W - 0.14, h - 0.14, 0.01, liner, 0), W / 2, h / 2, -0.05, pivot);
      at(box(W - 0.3, 0.12, 0.06, M.glass, 0.01), W / 2, Math.min(0.35, h * 0.4), -0.08, pivot);
      const handleH = Math.min(0.55, h * 0.55);
      at(box(0.045, handleH, 0.05, M.metal, 0.015), W - 0.11, h / 2 + (h > 1 ? 0.25 : -0.08), 0.085, pivot);
      return pivot;
    };
    const freezer = makeDoor(H - SPLIT - 0.01, SPLIT + 0.005);
    const fridge = makeDoor(SPLIT - 0.005, 0);

    const display = screen(0.44, 0.26, drawDisplay);
    at(display.mesh, W / 2 - 0.08, 1.2, 0.047, fridge);
    const status = at(led(C.mint, 0.018), W / 2 + 0.2, 1.38, 0.05, fridge);

    for (const [x, z] of [[-0.55, 0.4], [0.55, 0.4], [-0.55, -0.4], [0.55, -0.4]]) at(cyl(0.04, 0.05, 0.1, M.ink, 12), x, 0.05, z, group);

    return {
      group,
      apply(s, prev) {
        display.redraw(s);
        const hot = s.temp_condition === 'high';
        setLed(status, true, { color: hot ? C.accent : C.mint });
        if (prev && s.door === prev.door) return;
        animate(fridge.rotation, { y: s.door ? -1.85 : 0, duration: s.door ? 1600 : 900, ease: s.door ? 'outElastic(1, .8)' : 'outCubic' });
        animate(freezer.rotation, { y: s.door ? -1.25 : 0, delay: s.door ? 140 : 0, duration: s.door ? 1600 : 900, ease: s.door ? 'outElastic(1, .8)' : 'outCubic' });
        animate(innerLight, { intensity: s.door ? 4 : 0, duration: 500, ease: 'outQuad' });
        lightStrip.material.color.set(s.door ? CSS.text : 0x55554d);
      },
    };
  },
};
