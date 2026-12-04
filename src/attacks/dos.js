import * as THREE from 'three';
import { animate } from 'animejs';
import { C, M, at, box } from '../kit.js';
import { defineAttack } from './define.js';
import { TARGET, serverTower, standardRig, driveRig } from './rig.js';

export default defineAttack({
  id: 'dos',
  name: 'Single-Source DoS',
  type: 'Resource exhaustion · TON_IoT dos',
  source: 'sentinel_chaos.py · mode 8 · dos',
  tool: 'POST /api/status  Content-Length: 99999',
  port: '8000',
  mitre: 'T1499 · endpoint DoS',
  response: 'rate-limit + XDP drop',
  metric: { key: 'cpu_load', unit: '%', base: 14, peak: 99 },
  dropRate: 60,
  build() {
    const group = new THREE.Group();
    // few, huge, slow requests
    const rig = standardRig(group, {
      cmd: 'curl -X POST -H "Content-Length: 99999" :8000/api/status',
      streamOpts: { count: 12, size: 0.17, speed: 0.32, jitter: 0.01 },
    });
    const server = serverTower();
    at(server.group, TARGET.x, 0, TARGET.z, group);

    // CPU gauge beside the server
    const gauge = at(new THREE.Group(), TARGET.x + 0.62, 0, TARGET.z + 0.2, group);
    at(box(0.16, 1.3, 0.16, M.dark, 0.03), 0, 0.65, 0, gauge);
    const fillMat = new THREE.MeshBasicMaterial({ color: C.mint, toneMapped: false });
    const fill = at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.17), fillMat), 0, 0.05, 0, gauge);
    fill.geometry.translate(0, 0.6, 0);
    fill.scale.y = 0.14;

    rig.stream.onArrive = () => animate(server.group.position, { x: [TARGET.x + 0.03, TARGET.x], duration: 260, ease: 'outElastic(1, .4)' });

    return {
      group,
      phase(p) {
        driveRig(rig, p, 1.6);
        const active = p === 'attack' || p === 'detected';
        server.load(active ? 0.95 : 0.25, active ? C.accent : C.mint);
        fillMat.color.set(active ? C.accent : C.mint);
      },
      update(s) {
        animate(fill.scale, { y: Math.max(0.02, s.value / 100), duration: 900, ease: 'outExpo' });
      },
      tick(dt) {
        rig.stream.update(dt);
      },
    };
  },
});
