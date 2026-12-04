import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl } from '../kit.js';
import { defineAttack } from './define.js';
import { TARGET, standardRig, driveRig, tag } from './rig.js';
import fridge from '../devices/fridge.js';

export default defineAttack({
  id: 'chiller',
  name: 'Vaccine Chiller Sabotage',
  type: 'Cyber-physical · scenario 6',
  source: 'sentinel_chaos.py · mode 2',
  tool: 'POST /api/immune/simulate-sabotage  compressor=0',
  port: '502',
  mitre: 'T0831 · manipulation of control',
  response: 'PhysX twin alarm → immune rollback (NIST CP-10)',
  metric: { key: 'chiller_temp', unit: '°C', base: 4, peak: 22, decimals: 1 },
  droppedKey: 'rollbacks',
  dropRate: 1,
  build() {
    const group = new THREE.Group();
    // reuse the Smart Fridge device as the hospital vaccine chiller
    const chiller = fridge.build();
    chiller.group.scale.setScalar(0.75);
    at(chiller.group, TARGET.x, 0, TARGET.z, group);
    at(tag('VACCINE CHILLER', CSS.text), TARGET.x, 2.1, TARGET.z, group);
    let state = { fridge_temp: 4, temp_condition: 'low', door: false };
    chiller.apply(state);

    // compressor unit with a fan the attacker switches off
    const comp = at(new THREE.Group(), TARGET.x + 0.78, 0, TARGET.z + 0.1, group);
    at(box(0.42, 0.5, 0.42, M.dark, 0.04), 0, 0.25, 0, comp);
    // fan behind a round guard
    at(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 32), M.metal), 0, 0.27, 0.22, comp);
    const fan = at(new THREE.Group(), 0, 0.27, 0.215, comp);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      at(box(0.06, 0.12, 0.008, M.line, 0.004), 0, 0.07, 0, arm).rotation.y = 0.5;
      fan.add(arm);
    }
    at(cyl(0.025, 0.025, 0.02, M.metal, 10), 0, 0, 0.01, fan).rotation.x = Math.PI / 2;
    const fanSpeed = { v: 14 };

    const rig = standardRig(group, {
      cmd: 'curl -X POST :8000/api/immune/simulate-sabotage -d compressor=0',
      streamOpts: { count: 16, size: 0.06, speed: 0.45 },
      lines: {
        attack: [['compressor: 0.0  cooling_valve: 0.0', CSS.accent], ['target_temp: 22.0 °C', CSS.accent]],
        mitigated: [['[x] PhysX twin: thermal drift', CSS.mint], ['[x] CP-10 rollback: compressor ON', CSS.mint]],
      },
    });

    return {
      group,
      phase(p) {
        driveRig(rig, p, 2);
        const sabotaged = p === 'attack' || p === 'detected';
        animate(fanSpeed, { v: sabotaged ? 0 : 14, duration: sabotaged ? 2000 : 800, ease: 'outQuad' });
      },
      update(s) {
        state = { fridge_temp: s.value, temp_condition: s.value > 8 ? 'high' : 'low', door: false };
        chiller.apply(state, state);
      },
      tick(dt) {
        rig.stream.update(dt);
        fan.rotation.z -= dt * fanSpeed.v;
      },
    };
  },
});
