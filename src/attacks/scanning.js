import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, led, setLed } from '../kit.js';
import { defineAttack } from './define.js';
import { ATTACKER, TARGET, serverTower, standardRig, driveRig, tag } from './rig.js';

const PORTS = [1883, 502, 5020, 8000, 9000];

export default defineAttack({
  id: 'scanning',
  name: 'Port Reconnaissance',
  type: 'Discovery · TON_IoT scanning',
  source: 'sentinel_chaos.py · mode 4 + 8',
  tool: 'nmap -sS -p 1883,502,5020,8000,9000',
  port: PORTS.join(','),
  mitre: 'T1046 · network service discovery',
  response: 'scan fingerprint + XDP drop',
  metric: { key: 'ports_probed', unit: '/ 5', base: 0, peak: 5 },
  dropRate: 900,
  build() {
    const group = new THREE.Group();
    const rig = standardRig(group, {
      cmd: 'nmap -sS -p 1883,502,5020,8000,9000 192.168.73.128',
      streamOpts: { count: 30, size: 0.035, speed: 0.7, color: C.lavender },
      lines: { attack: [['PORT     STATE  SERVICE', CSS.muted], ['1883/tcp open   mqtt', CSS.text], ['502/tcp  open   modbus', CSS.text]] },
    });
    const server = serverTower('VM2 · TARGET HOST');
    at(server.group, TARGET.x, 0, TARGET.z, group);

    // port sockets on the side of the host facing the attacker
    const sockets = PORTS.map((port, i) => {
      const y = 0.35 + i * 0.22;
      at(box(0.04, 0.14, 0.24, M.ink, 0.01), TARGET.x - 0.34, y, TARGET.z + 0.1, group);
      const light = at(led(C.lavender, 0.025), TARGET.x - 0.37, y, TARGET.z + 0.1, group);
      const label = at(tag(String(port), CSS.muted), TARGET.x - 0.85, y, TARGET.z + 0.1, group);
      label.scale.multiplyScalar(0.5);
      return light;
    });

    // radar sweep from the attacker
    const sweepMat = new THREE.MeshBasicMaterial({ color: C.lavender, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const sweep = at(new THREE.Mesh(new THREE.CircleGeometry(3.2, 32, -0.18, 0.36), sweepMat), ATTACKER.x, 0.02, ATTACKER.z, group);
    sweep.rotation.x = -Math.PI / 2;
    let sweeping = false;

    return {
      group,
      phase(p) {
        driveRig(rig, p, 7);
        sweeping = p === 'attack' || p === 'detected';
        animate(sweepMat, { opacity: sweeping ? 0.14 : 0, duration: 500 });
        if (p === 'idle' || p === 'mitigated') sockets.forEach((l) => setLed(l, false));
        if (p === 'detected') sockets.forEach((l) => setLed(l, true, { color: C.accent }));
      },
      update(s) {
        if (s.phase !== 'attack') return;
        sockets.forEach((l, i) => setLed(l, i < Math.round(s.value), { color: C.lavender }));
      },
      tick(dt, t) {
        rig.stream.update(dt);
        if (sweeping) sweep.rotation.z = Math.sin(t * 1.4) * 0.7 + 0.3;
      },
    };
  },
});
