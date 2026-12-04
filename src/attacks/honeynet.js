import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, led, setLed } from '../kit.js';
import { defineAttack } from './define.js';
import { ATTACKER, arc, packets, attackerStation, phaseRing, tag } from './rig.js';

const REAL = new THREE.Vector3(1.25, 0, -0.85);
const DECOY = new THREE.Vector3(0.55, 0, 0.75);

function plc(material, ledColor) {
  const g = new THREE.Group();
  at(box(0.8, 1.0, 0.45, material, 0.04), 0, 0.5, 0, g);
  const leds = Array.from({ length: 6 }, (_, i) => at(led(ledColor, 0.022), -0.25 + (i % 3) * 0.12, 0.75 - Math.floor(i / 3) * 0.12, 0.23, g));
  return { g, leds };
}

export default defineAttack({
  id: 'honeynet',
  name: 'Honeynet Tripwire Probe',
  type: 'Deception · Sentinel-Deceive',
  source: 'sentinel_chaos.py · mode 7',
  tool: 'SYN → :5020 + MQTT hospital/chiller/override',
  port: '5020',
  mitre: 'T1046 · network service discovery',
  response: 'decoy tripwire → attacker fingerprinted + blocked',
  metric: { key: 'decoy_hits', unit: 'hits', base: 0, peak: 24 },
  droppedKey: 'trapped_probes',
  dropRate: 8,
  view: { pos: [4.6, 3.2, 6.6], target: [0, 0.8, 0] },
  build() {
    const group = new THREE.Group();
    const station = attackerStation('nc -zv 192.168.73.128 5020', {
      attack: [['Connection to 5020 succeeded!', CSS.text], ['publish hospital/chiller/override', CSS.text]],
      detected: [['[!] tripwire fired on decoy PLC', CSS.accent], ['[!] attacker fingerprinted', CSS.accent]],
      mitigated: [['[x] all real assets hidden', CSS.mint], ['[x] 192.168.73.131 blocked', CSS.mint]],
    });
    at(station.group, ATTACKER.x, 0, ATTACKER.z, group);

    const real = plc(M.shell, C.mint);
    at(real.g, REAL.x, 0, REAL.z, group);
    at(tag('REAL PLC · 502', CSS.text), REAL.x, 1.35, REAL.z, group);
    real.leds.forEach((l) => setLed(l, true, { intensity: 1.6 }));

    const decoyMat = new THREE.MeshStandardMaterial({ color: C.lavender, transparent: true, opacity: 0.35, roughness: 0.3, wireframe: false });
    const decoy = plc(decoyMat, C.lavender);
    at(decoy.g, DECOY.x, 0, DECOY.z, group);
    decoy.g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.8, 1.0, 0.45)), new THREE.LineBasicMaterial({ color: C.lavender })).translateY(0.5));
    at(tag('DECOY PLC · 5020', CSS.lavender), DECOY.x, 1.35, DECOY.z, group);

    // trap cage that drops over the attacker once the tripwire fires
    const cageMat = new THREE.MeshBasicMaterial({ color: C.lavender, wireframe: true, transparent: true, opacity: 0 });
    const cage = at(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.7, 16, 4, true), cageMat), ATTACKER.x, 3.2, ATTACKER.z, group);
    const ring = phaseRing(0.8);
    at(ring.group, DECOY.x, 0, DECOY.z, group);

    const probes = packets(arc(ATTACKER.clone().setY(0.95), DECOY.clone().setY(0.7), 0.6), { color: C.lavender, count: 20, size: 0.05, speed: 0.55 });
    probes.onArrive = () => decoy.leds.forEach((l) => setLed(l, true, { duration: 60 }));
    group.add(probes.mesh);

    return {
      group,
      phase(p) {
        station.show(p);
        ring.set(p);
        const active = p === 'attack' || p === 'detected';
        probes.rate = active ? 4 : 0;
        if (!active) decoy.leds.forEach((l) => setLed(l, false));
        const trapped = p === 'detected' || p === 'mitigated';
        animate(cage.position, { y: trapped ? 0.85 : 3.2, duration: trapped ? 700 : 900, ease: trapped ? 'outBounce' : 'inQuad' });
        animate(cageMat, { opacity: trapped ? 0.5 : 0, duration: 400 });
        cageMat.color.set(p === 'mitigated' ? C.mint : C.lavender);
      },
      tick(dt, t) {
        probes.update(dt);
        cage.rotation.y = t * 0.3;
      },
    };
  },
});
