import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, strut, led, setLed, screen, canvasTexture, fillPanel, font, clamp, round, walk } from '../kit.js';

const RANGES = {
  temperature: [-10, 45],
  humidity: [0, 100],
  pressure: [970, 1040],
};
const GAUGES = [
  { key: 'temperature', r: 1.0, color: C.accent },
  { key: 'humidity', r: 1.16, color: C.mint },
  { key: 'pressure', r: 1.32, color: C.lavender },
];
const norm = (key, v) => clamp((v - RANGES[key][0]) / (RANGES[key][1] - RANGES[key][0]), 0.001, 1);

function drawLcd(ctx, w, h, s) {
  fillPanel(ctx, w, h, '#1b2016');
  ctx.font = font(26, 500);
  const rows = [
    ['T', `${s.temperature.toFixed(1)}°C`, CSS.accent],
    ['H', `${s.humidity.toFixed(0)} %`, CSS.mint],
    ['P', `${s.pressure.toFixed(1)}`, CSS.lavender],
  ];
  rows.forEach(([k, v, c], i) => {
    ctx.fillStyle = c;
    ctx.fillText(k, 18, 52 + i * 62);
    ctx.fillStyle = CSS.text;
    ctx.fillText(v, 58, 52 + i * 62);
  });
}

export default {
  id: 'weather',
  name: 'Weather Sensor',
  file: 'IoT_Weather',
  type: 'Environmental Station',
  search: ['weather station sensor', 'environmental sensor'],
  view: { pos: [4.3, 3.0, 5.7], target: [0, 1.35, 0] },

  initial: () => ({ temperature: 24.3, pressure: 1013.2, humidity: 52 }),

  simulate: (s) => ({
    temperature: round(walk(s.temperature, 0.6, -10, 45), 1),
    pressure: round(walk(s.pressure, 0.8, 970, 1040), 1),
    humidity: round(walk(s.humidity, 2.5, 5, 100), 0),
  }),

  readouts: (s) => [
    { key: 'temperature', value: s.temperature, unit: '°C', min: -10, max: 45, decimals: 1 },
    { key: 'pressure', value: s.pressure, unit: 'hPa', min: 970, max: 1040, decimals: 1 },
    { key: 'humidity', value: s.humidity, unit: '%', min: 0, max: 100, decimals: 0 },
  ],

  controls: [
    {
      label: () => 'Storm front',
      run: (s) => ({
        temperature: round(clamp(s.temperature - 5, -10, 45), 1),
        pressure: round(clamp(s.pressure - 18, 970, 1040), 1),
        humidity: round(clamp(s.humidity + 30, 5, 100), 0),
        gust: true,
      }),
    },
  ],

  build() {
    const group = new THREE.Group();

    // tripod + mast
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      group.add(strut([Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65], [Math.cos(a) * 0.05, 0.75, Math.sin(a) * 0.05], 0.025, M.metal));
      at(cyl(0.05, 0.06, 0.04, M.ink, 12), Math.cos(a) * 0.65, 0.02, Math.sin(a) * 0.65, group);
    }
    at(cyl(0.04, 0.04, 2.6, M.metal, 16), 0, 1.3, 0, group);
    at(box(1.3, 0.04, 0.04, M.metal, 0.005), 0, 2.45, 0, group);

    // anemometer
    at(cyl(0.015, 0.015, 0.25, M.metal, 8), 0.6, 2.58, 0, group);
    const rotor = at(new THREE.Group(), 0.6, 2.72, 0, group);
    at(cyl(0.04, 0.04, 0.06, M.shell, 16), 0, 0, 0, rotor);
    const cupGeo = new THREE.SphereGeometry(0.07, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const cupMat = new THREE.MeshStandardMaterial({ color: C.accent, roughness: 0.45, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const arm = at(new THREE.Group(), 0, 0, 0, rotor);
      arm.rotation.y = (i / 3) * Math.PI * 2;
      at(box(0.3, 0.012, 0.012, M.metal, 0), 0.15, 0, 0, arm);
      const cup = at(new THREE.Mesh(cupGeo, cupMat), 0.3, 0, 0, arm);
      cup.rotation.x = Math.PI / 2;
      cup.castShadow = true;
    }

    // wind vane
    at(cyl(0.015, 0.015, 0.2, M.metal, 8), -0.6, 2.55, 0, group);
    const vane = at(new THREE.Group(), -0.6, 2.67, 0, group);
    at(box(0.5, 0.014, 0.014, M.metal, 0), 0, 0, 0, vane);
    const head = at(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 12), M.mint), 0.28, 0, 0, vane);
    head.rotation.z = -Math.PI / 2;
    at(box(0.14, 0.12, 0.008, M.mint, 0), -0.22, 0.02, 0, vane);

    // radiation shield (stacked louvres)
    const shield = at(new THREE.Group(), 0, 1.7, 0.3, group);
    at(box(0.04, 0.04, 0.26, M.metal, 0.005), 0, 0.15, -0.15, shield);
    at(cyl(0.08, 0.08, 0.4, M.ink, 16), 0, 0, 0, shield);
    for (let i = 0; i < 7; i++) at(cyl(0.2, 0.24, 0.03, M.shell, 32), 0, -0.18 + i * 0.058, 0, shield);
    at(cyl(0.25, 0.25, 0.03, M.shell, 32), 0, 0.24, 0, shield);

    // solar panel
    const { texture: cells } = canvasTexture(256, 1.4, (ctx, w, h) => {
      fillPanel(ctx, w, h, '#1f1d2b');
      ctx.strokeStyle = 'rgba(192,181,255,.35)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= 6; x++) { ctx.beginPath(); ctx.moveTo((x * w) / 6, 0); ctx.lineTo((x * w) / 6, h); ctx.stroke(); }
      for (let y = 0; y <= 4; y++) { ctx.beginPath(); ctx.moveTo(0, (y * h) / 4); ctx.lineTo(w, (y * h) / 4); ctx.stroke(); }
    });
    cells.needsUpdate = true;
    at(box(0.3, 0.03, 0.03, M.metal, 0.005), -0.17, 1.3, 0, group);
    const panel = at(new THREE.Group(), -0.42, 1.3, 0, group);
    panel.rotation.set(-0.75, 0.5, 0, 'YXZ');
    at(box(0.72, 0.52, 0.03, M.metal, 0.01), 0, 0, 0, panel);
    at(new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.48), new THREE.MeshStandardMaterial({ map: cells, roughness: 0.25, metalness: 0.4 })), 0, 0, 0.017, panel);

    // logger with LCD
    const logger = at(new THREE.Group(), 0, 0.95, 0.1, group);
    at(box(0.38, 0.44, 0.16, M.shell, 0.03), 0, 0, 0, logger);
    const lcd = screen(0.3, 0.24, drawLcd, { px: 300 });
    at(lcd.mesh, 0, 0.04, 0.082, logger);
    const txLed = at(led(C.mint, 0.016), 0.13, -0.17, 0.082, logger);
    at(cyl(0.012, 0.012, 0.3, M.ink, 8), 0.14, 0.36, -0.04, logger);

    // floor gauges: one arc per reading
    const tracks = new THREE.MeshBasicMaterial({ color: C.line, side: THREE.DoubleSide });
    const gauges = GAUGES.map((g) => {
      const track = at(new THREE.Mesh(new THREE.RingGeometry(g.r - 0.03, g.r, 96), tracks), 0, 0.006, 0, group);
      track.rotation.x = -Math.PI / 2;
      const arc = at(new THREE.Mesh(new THREE.RingGeometry(g.r - 0.05, g.r + 0.01, 96, 1, 0, 0.01), new THREE.MeshBasicMaterial({ color: g.color, side: THREE.DoubleSide, toneMapped: false })), 0, 0.01, 0, group);
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = Math.PI / 2;
      return { ...g, arc, v: 0.001 };
    });
    const setArc = (g) => {
      g.arc.geometry.dispose();
      g.arc.geometry = new THREE.RingGeometry(g.r - 0.05, g.r + 0.01, 96, 1, 0, g.v * Math.PI * 2);
    };

    let spin = 5, gust = 0;
    return {
      group,
      apply(s) {
        lcd.redraw(s);
        setLed(txLed, true, { duration: 60 });
        setTimeout(() => setLed(txLed, false), 260);
        for (const g of gauges) animate(g, { v: norm(g.key, s[g.key]), duration: 1000, ease: 'outExpo', onUpdate: () => setArc(g) });
        spin = 3 + (1040 - s.pressure) / 12;
        if (s.gust) gust = 18;
      },
      tick(dt, t) {
        gust = Math.max(0, gust - dt * 4);
        rotor.rotation.y -= dt * (spin + gust);
        vane.rotation.y = Math.sin(t * 0.4) * 0.6 + Math.sin(t * 1.7) * 0.12 * (1 + gust / 6);
      },
    };
  },
};
