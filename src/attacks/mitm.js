import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, led, setLed } from '../kit.js';
import { defineAttack } from './define.js';
import { TARGET, arc, packets, attackerStation, serverTower, phaseRing, tag } from './rig.js';

const CLIENT = new THREE.Vector3(-1.8, 0, -0.9);
const MIDDLE = new THREE.Vector3(-0.45, 0, 1.25);

export default defineAttack({
  id: 'mitm',
  name: 'MQTT Man-in-the-Middle',
  type: 'Interception · TON_IoT mitm',
  source: 'sentinel_chaos.py · mode 8 · mitm',
  tool: 'MQTT CONNECT  client-id: mitm_spoof_id',
  port: '1883',
  mitre: 'T1557 · adversary-in-the-middle',
  response: 'spoofed client-id flag + source blacklist',
  metric: { key: 'spoofed_msgs', unit: 'msgs', base: 0, peak: 220 },
  droppedKey: 'dropped_spoofs',
  dropRate: 150,
  view: { pos: [4.6, 3.4, 6.8], target: [-0.2, 0.8, 0.1] },
  build() {
    const group = new THREE.Group();

    // legitimate sensor
    const client = at(new THREE.Group(), CLIENT.x, 0, CLIENT.z, group);
    at(box(0.5, 0.7, 0.4, M.shell, 0.06), 0, 0.35, 0, client);
    at(box(0.36, 0.2, 0.01, M.ink, 0.01), 0, 0.5, 0.205, client);
    const clientLed = at(led(C.mint, 0.02), 0.14, 0.2, 0.205, client);
    at(tag('IoT SENSOR', CSS.text), 0, 1.05, 0, client);

    const broker = serverTower('VM2 · MQTT BROKER');
    at(broker.group, TARGET.x, 0, TARGET.z, group);

    const station = attackerStation('bettercap -eval "arp.spoof on"', {
      attack: [['[arp] spoofing gateway ...', CSS.text], ['[mqtt] relaying as mitm_spoof_id', CSS.accent]],
      mitigated: [['[x] spoofed id rejected by VM2', CSS.mint], ['[x] 192.168.73.131 blacklisted', CSS.mint]],
    });
    at(station.group, MIDDLE.x, 0, MIDDLE.z, group);
    station.group.rotation.y = -0.3;
    const ring = phaseRing(0.75);
    at(ring.group, MIDDLE.x, 0, MIDDLE.z, group);

    const a = CLIENT.clone().setY(0.7);
    const b = TARGET.clone().setY(0.8);
    const m = MIDDLE.clone().setY(1.0);
    const direct = packets(arc(a, b, 1.0), { color: C.mint, count: 30, speed: 0.4 });
    const legIn = packets(arc(a, m, 0.5), { color: C.mint, count: 25, speed: 0.6 });
    const legOut = packets(arc(m, b, 0.5), { color: C.accent, count: 25, speed: 0.6 });
    group.add(direct.mesh, legIn.mesh, legOut.mesh);
    direct.rate = 4;

    return {
      group,
      phase(p) {
        const active = p === 'attack' || p === 'detected';
        station.show(p);
        ring.set(p);
        direct.rate = active ? 0 : 4;
        legIn.rate = active ? 4 : 0;
        legOut.rate = active ? 5 : 0;
        setLed(clientLed, true, { color: active ? C.accent : C.mint });
        broker.load(0.3, active ? C.accent : C.mint);
        animate(station.group.scale, { x: active ? 1.06 : 1, y: active ? 1.06 : 1, z: active ? 1.06 : 1, duration: 500 });
      },
      tick(dt) {
        direct.update(dt);
        legIn.update(dt);
        legOut.update(dt);
      },
    };
  },
});
