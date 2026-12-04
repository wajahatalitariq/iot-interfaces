import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl } from '../kit.js';
import { defineAttack } from './define.js';
import { TARGET, serverTower, standardRig, driveRig } from './rig.js';

export default defineAttack({
  id: 'password',
  name: 'MQTT Credential Brute-Force',
  type: 'Credential access · TON_IoT password',
  source: 'sentinel_chaos.py · mode 5 + 8',
  tool: 'hydra -C creds.txt 192.168.73.128 mqtt',
  port: '1883',
  mitre: 'T1110 · brute force',
  response: 'auth-fail burst detection + XDP drop',
  metric: { key: 'auth_attempts', unit: '/s', base: 0, peak: 340 },
  droppedKey: 'blocked_logins',
  dropRate: 300,
  build() {
    const group = new THREE.Group();
    // keys: a small bar + ring
    const keyGeo = new THREE.TorusGeometry(0.03, 0.01, 6, 12);
    const rig = standardRig(group, {
      cmd: 'hydra -C creds.txt 192.168.73.128 mqtt',
      streamOpts: { count: 40, speed: 0.6, color: 0xfeca57, geometry: keyGeo },
      lines: {
        attack: [['[1883][mqtt] admin:admin  - fail', CSS.muted], ['[1883][mqtt] iot:iot      - fail', CSS.muted], ['[1883][mqtt] root:root    - fail', CSS.muted]],
      },
    });
    const broker = serverTower('VM2 · MQTT BROKER');
    at(broker.group, TARGET.x, 0, TARGET.z, group);

    // padlock in front of the broker
    const lock = at(new THREE.Group(), TARGET.x - 0.55, 0.9, TARGET.z + 0.25, group);
    const bodyMat = new THREE.MeshStandardMaterial({ color: C.muted, roughness: 0.35, metalness: 0.6 });
    at(box(0.36, 0.3, 0.14, bodyMat, 0.04), 0, 0, 0, lock);
    const shackle = at(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 10, 24, Math.PI), M.metal), 0, 0.15, 0, lock);
    at(cyl(0.028, 0.028, 0.02, M.ink, 12), 0, 0, 0.075, lock).rotation.x = Math.PI / 2;

    rig.stream.onArrive = () => animate(lock.rotation, { z: [0.12, -0.08, 0], duration: 300, ease: 'outQuad' });

    return {
      group,
      phase(p) {
        driveRig(rig, p, 12);
        const active = p === 'attack' || p === 'detected';
        bodyMat.color.set(active ? C.accent : p === 'mitigated' ? C.mint : C.muted);
        animate(shackle.position, { y: active ? 0.2 : 0.15, duration: 400 });
        broker.load(active ? 0.7 : 0.25, active ? C.accent : C.mint);
      },
      tick(dt) {
        rig.stream.update(dt);
      },
    };
  },
});
