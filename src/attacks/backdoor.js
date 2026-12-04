import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, led, setLed } from '../kit.js';
import { defineAttack } from './define.js';
import { ATTACKER, GATE_X, TARGET, arc, crossAt, packets, attackerStation, firewallGate, phaseRing, tag } from './rig.js';

export default defineAttack({
  id: 'backdoor',
  name: 'Reverse-Shell Backdoor',
  type: 'Persistence · TON_IoT backdoor',
  source: 'sentinel_chaos.py · mode 8 · backdoor',
  tool: 'C2_BEACON /bin/sh reverse',
  port: '4444',
  mitre: 'T1071 · C2 over app-layer protocol',
  response: 'egress beacon flag + XDP drop',
  metric: { key: 'c2_beacons', unit: '/min', base: 0, peak: 60 },
  droppedKey: 'dropped_beacons',
  dropRate: 20,
  build() {
    const group = new THREE.Group();
    const station = attackerStation('nc -lvnp 4444', {
      attack: [['listening on [any] 4444 ...', CSS.muted], ['connect from 192.168.73.128', CSS.accent], ['$ id  → uid=0(root)', CSS.text]],
    });
    at(station.group, ATTACKER.x, 0, ATTACKER.z, group);
    const gate = firewallGate();
    at(gate.group, GATE_X, 0, 0.2, group);

    // compromised IoT camera on a pole
    const cam = at(new THREE.Group(), TARGET.x, 0, TARGET.z, group);
    at(cyl(0.04, 0.05, 1.2, M.metal, 12), 0, 0.6, 0, cam);
    const head = at(new THREE.Group(), 0, 1.3, 0, cam);
    head.rotation.y = -0.6;
    at(box(0.5, 0.26, 0.28, M.shell, 0.06), 0, 0, 0, head);
    at(cyl(0.09, 0.09, 0.08, M.ink, 24), -0.27, 0, 0, head).rotation.z = Math.PI / 2;
    const camLed = at(led(C.mint, 0.02), 0.18, 0.09, 0.145, head);
    at(tag('IoT CAMERA · 4444', CSS.text), 0, 1.75, 0, cam);
    const ring = phaseRing(0.7);
    at(ring.group, TARGET.x, 0, TARGET.z, group);

    // reverse tunnel: traffic flows from the victim out to the attacker
    const curve = arc(TARGET.clone().setY(1.3), ATTACKER.clone().setY(0.95), 0.9);
    const tunnelMat = new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0, depthWrite: false });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.03, 8), tunnelMat));
    const beacons = packets(curve, { count: 20, size: 0.07, speed: 0.4, jitter: 0, geometry: new THREE.SphereGeometry(0.045, 12, 8) });
    beacons.onBlock = () => gate.flash();
    group.add(beacons.mesh);
    const cut = crossAt(curve, GATE_X);

    return {
      group,
      phase(p) {
        const active = p === 'attack' || p === 'detected';
        station.show(p);
        ring.set(p);
        gate.arm(p === 'mitigated');
        beacons.rate = active ? 2 : p === 'mitigated' ? 1.2 : 0;
        beacons.blockAt = p === 'mitigated' ? cut : null;
        animate(tunnelMat, { opacity: active ? 0.25 : p === 'mitigated' ? 0.06 : 0, duration: 600 });
        setLed(camLed, true, { color: active ? C.accent : C.mint });
      },
      tick(dt) {
        beacons.update(dt);
      },
    };
  },
});
