import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, led, setLed, screen, font, glow, clamp, round, rand } from '../kit.js';

const TICKS = 41, ARC = Math.PI * 1.5, MIN_T = 10, MAX_T = 30;
const COOL = new THREE.Color(C.mint), WARM = new THREE.Color(C.accent), OFF = new THREE.Color(C.line);

function drawFace(ctx, w, h, s) {
  const on = s.thermostat_status === 'on';
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, '#22221f');
  g.addColorStop(1, '#121210');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = CSS.muted;
  ctx.font = font(26);
  ctx.fillText('CURRENT', w / 2, 150);
  ctx.fillStyle = CSS.text;
  ctx.font = font(190, 600, 'sans');
  const [whole, frac] = s.current_temp.toFixed(1).split('.');
  ctx.fillText(whole, w / 2 - 20, 320);
  ctx.font = font(64, 500, 'sans');
  ctx.fillText(`.${frac}°`, w / 2 + 125, 320);
  // status pill
  ctx.fillStyle = on ? CSS.accent : '#2b2b28';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 110, 370, 220, 54, 27);
  ctx.fill();
  ctx.fillStyle = on ? CSS.ink : CSS.muted;
  ctx.font = font(24, 500);
  ctx.fillText(on ? 'HEATING · ON' : 'IDLE · OFF', w / 2, 406);
  ctx.textAlign = 'left';
}

export default {
  id: 'thermostat',
  name: 'Smart Thermostat',
  file: 'IoT_Thermostat',
  type: 'HVAC / Climate Control',
  search: ['smart thermostat', 'nest thermostat', 'hvac controller'],
  view: { pos: [2.7, 2.2, 4.8], target: [0, 1.35, 0] },

  initial: () => ({ current_temp: 19.6, thermostat_status: 'on' }),

  simulate(s) {
    const on = s.thermostat_status === 'on';
    const t = round(clamp(s.current_temp + (on ? 0.4 : -0.3) + rand(-0.15, 0.15), 12, 30), 1);
    const status = t < 20.5 ? 'on' : t > 23.5 ? 'off' : s.thermostat_status;
    return { current_temp: t, thermostat_status: status };
  },

  readouts: (s) => [
    { key: 'current_temp', value: s.current_temp, unit: '°C', min: MIN_T, max: MAX_T, decimals: 1 },
    { key: 'thermostat_status', value: s.thermostat_status.toUpperCase(), alert: s.thermostat_status === 'on' },
  ],

  controls: [
    { label: (s) => (s.thermostat_status === 'on' ? 'Turn off' : 'Turn on'), run: (s) => ({ ...s, thermostat_status: s.thermostat_status === 'on' ? 'off' : 'on' }) },
    { label: () => 'Cold snap −3 °C', run: (s) => ({ ...s, current_temp: round(clamp(s.current_temp - 3, 12, 30), 1) }) },
  ],

  build() {
    const group = new THREE.Group();
    at(box(2.2, 2.7, 0.12, M.dark, 0.02), 0, 1.35, -0.3, group);
    const halo = at(glow(2.8, C.accent, 0), 0, 1.45, -0.235, group);

    const device = at(new THREE.Group(), 0, 1.45, -0.12, group);
    const body = at(cyl(0.6, 0.6, 0.14, M.shell, 64), 0, 0, 0, device);
    body.rotation.x = Math.PI / 2;

    // rotating metal bezel
    const bezel = at(new THREE.Group(), 0, 0, 0.02, device);
    const band = at(new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.2, 96, 1, true), M.metal), 0, 0, 0, bezel);
    band.rotation.x = Math.PI / 2;
    band.castShadow = true;
    at(new THREE.Mesh(new THREE.TorusGeometry(0.645, 0.022, 12, 96), M.metal), 0, 0, 0.1, bezel);
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      const knurl = at(box(0.012, 0.012, 0.16, M.ink, 0), Math.cos(a) * 0.662, Math.sin(a) * 0.662, 0, bezel);
      knurl.rotation.z = a;
    }

    const face = screen(1.04, 1.04, drawFace, { px: 512, geometry: new THREE.CircleGeometry(0.52, 64) });
    at(face.mesh, 0, 0, 0.081, device);

    const ticks = [];
    for (let i = 0; i < TICKS; i++) {
      const a = Math.PI / 2 + ARC / 2 - (i / (TICKS - 1)) * ARC;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.055, 0.01), new THREE.MeshBasicMaterial({ color: OFF.clone(), toneMapped: false }));
      m.position.set(Math.cos(a) * 0.585, Math.sin(a) * 0.585, 0.09);
      m.rotation.z = a - Math.PI / 2;
      device.add(m);
      ticks.push(m);
    }
    const presence = at(led(C.mint, 0.014), 0, -0.47, 0.085, device);

    let heating = false;
    return {
      group,
      apply(s) {
        face.redraw(s);
        const on = s.thermostat_status === 'on';
        heating = on;
        const lit = Math.round(((s.current_temp - MIN_T) / (MAX_T - MIN_T)) * (TICKS - 1));
        ticks.forEach((m, i) => {
          const target = i <= lit ? COOL.clone().lerp(WARM, i / (TICKS - 1)) : OFF;
          animate(m.material.color, { r: target.r, g: target.g, b: target.b, delay: i * 12, duration: 300, ease: 'outQuad' });
          if (i === lit) animate(m.scale, { y: [1.8, 1], duration: 600, delay: i * 12, ease: 'outElastic(1, .5)' });
        });
        animate(bezel.rotation, { z: -(s.current_temp - 20) * 0.18, duration: 1200, ease: 'outElastic(1, .7)' });
        animate(halo.material, { opacity: on ? 0.45 : 0.06, duration: 900 });
        setLed(presence, true, { color: on ? C.accent : C.mint, intensity: 1.6 });
      },
      tick(dt, t) {
        if (heating) halo.scale.setScalar(1 + Math.sin(t * 2.2) * 0.05);
      },
    };
  },
};
