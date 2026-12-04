import * as THREE from 'three';
import { C, M, at, box, led, setLed, glow } from '../kit.js';
import { defineAttack } from './define.js';
import { ATTACKER, GATE_X, TARGET, arc, crossAt, packets, serverTower, standardRig, driveRig } from './rig.js';

// Botnet nodes spread behind the attacker, all flooding VM2.
const BOTS = [[-2.0, -1.3], [-1.45, -1.55], [-1.0, -1.25], [-2.15, -0.45], [-1.15, -0.55], [-1.2, 1.55]];

export default defineAttack({
  id: 'ddos',
  name: 'Volumetric DDoS',
  type: 'Network flood · TON_IoT ddos',
  source: 'sentinel_chaos.py · mode 1 + 8',
  tool: 'hping3 --flood -S -p 1883',
  port: '1883 / 8000',
  mitre: 'T1498 · network DoS',
  response: 'XDP drop at line rate',
  metric: { key: 'pkts_per_sec', unit: 'pps', base: 120, peak: 52000 },
  dropRate: 48000,
  build() {
    const group = new THREE.Group();
    const rig = standardRig(group, { cmd: 'hping3 --flood -S -p 1883 192.168.73.128', streamOpts: { count: 80 } });
    const server = serverTower();
    at(server.group, TARGET.x, 0, TARGET.z, group);
    const heat = at(glow(2.2, C.accent, 0), TARGET.x, 0.9, TARGET.z + 0.4, group);

    const to = TARGET.clone().setY(0.8);
    const botStreams = BOTS.map(([x, z]) => {
      const bot = at(new THREE.Group(), x, 0, z, group);
      at(box(0.3, 0.22, 0.24, M.dark, 0.04), 0, 0.11, 0, bot);
      at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 16), M.ink), 0, 0.13, 0.13, bot).rotation.x = Math.PI / 2;
      const eye = at(led(C.accent, 0.02), 0.09, 0.2, 0.1, bot);
      const curve = arc(new THREE.Vector3(x, 0.3, z), to, 0.9);
      const s = packets(curve, { count: 50, size: 0.04, speed: 0.55 });
      s.onBlock = () => rig.gate.flash();
      s.cut = crossAt(curve, GATE_X);
      group.add(s.mesh);
      return { s, eye };
    });

    return {
      group,
      phase(p) {
        driveRig(rig, p, 26);
        const active = p === 'attack' || p === 'detected';
        for (const b of botStreams) {
          b.s.rate = active ? 22 : p === 'mitigated' ? 14 : 0;
          b.s.blockAt = p === 'mitigated' ? b.s.cut : null;
          setLed(b.eye, active || p === 'mitigated');
        }
        server.load(active ? 1 : p === 'mitigated' ? 0.35 : 0.2, active ? C.accent : C.mint);
        heat.material.opacity = active ? 0.55 : 0;
      },
      tick(dt) {
        rig.stream.update(dt);
        for (const b of botStreams) b.s.update(dt);
      },
    };
  },
});
