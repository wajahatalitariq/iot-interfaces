import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, led, setLed } from '../kit.js';
import { defineAttack } from './define.js';
import { ATTACKER, GATE_X, arc, crossAt, packets, attackerStation, firewallGate, phaseRing, tag } from './rig.js';

const VAN = new THREE.Vector3(0.55, 0, 0.85);
const BARS = 12, THRESHOLD = 4;

export default defineAttack({
  id: 'slowdrip',
  name: 'Slow-Drip GPS Exfiltration',
  type: 'APT stealth channel · IoT_GPS_Tracker',
  source: 'sentinel_chaos.py · mode 6',
  tool: '12 pkts · Δfeature ±0.03 · Δt = 2 s',
  port: '1883',
  mitre: 'T1030 · data transfer size limits',
  response: 'CUSUM drift alarm + XDP drop',
  metric: { key: 'cusum', unit: `/ h=${THRESHOLD}`, base: 0, peak: 5.2, decimals: 2 },
  droppedKey: 'dropped_drips',
  dropRate: 3,
  view: { pos: [4.4, 3.2, 6.6], target: [0, 0.9, 0] },
  build() {
    const group = new THREE.Group();
    const station = attackerStation('python3 sentinel_chaos.py --mode 6', {
      attack: [['#03  τ=0.012  CUSUM=1.41', CSS.muted], ['#07  τ=0.019  CUSUM=3.02', CSS.text]],
      detected: [['#10  CUSUM=4.31 > h  APT FLAG', CSS.accent], ['[!] slow-drip channel exposed', CSS.accent]],
    });
    at(station.group, ATTACKER.x, 0, ATTACKER.z, group);
    const gate = firewallGate();
    at(gate.group, GATE_X, 0, 0.2, group);

    // hospital fleet van carrying the GPS tracker
    const van = at(new THREE.Group(), VAN.x, 0, VAN.z, group);
    van.rotation.y = -0.5;
    at(box(1.2, 0.55, 0.62, M.shell, 0.08), 0, 0.42, 0, van);
    at(box(0.42, 0.4, 0.6, M.shell, 0.08), 0.72, 0.35, 0, van);
    at(box(0.3, 0.2, 0.62, M.ink, 0.04), 0.78, 0.45, 0, van);
    at(box(1.22, 0.07, 0.63, M.coral, 0.01), 0, 0.42, 0, van);
    for (const [x, z] of [[-0.38, 0.3], [0.55, 0.3], [-0.38, -0.3], [0.55, -0.3]]) at(cyl(0.13, 0.13, 0.08, M.ink, 20), x, 0.13, z, van).rotation.x = Math.PI / 2;
    const tracker = at(box(0.18, 0.06, 0.12, M.dark, 0.02), -0.2, 0.73, 0, van);
    const trackerLed = at(led(C.mint, 0.018), -0.2, 0.78, 0, van);
    at(tag('GPS TRACKER', CSS.text), -0.2, 1.15, 0, van);
    const ring = phaseRing(1.0);
    at(ring.group, VAN.x, 0, VAN.z, group);

    // drips leave the tracker towards the attacker's collector
    const curve = arc(VAN.clone().setY(0.8), ATTACKER.clone().setY(0.95), 1.1);
    const drips = packets(curve, { count: 10, size: 0.045, speed: 0.22, jitter: 0, geometry: new THREE.SphereGeometry(0.03, 10, 8) });
    drips.onBlock = () => gate.flash();
    group.add(drips.mesh);
    const cut = crossAt(curve, GATE_X);

    // CUSUM chart: bars plus the alarm threshold
    const chart = at(new THREE.Group(), 1.15, 0.1, -1.0, group);
    chart.rotation.y = -0.55;
    const unit = 0.22;
    const barMats = [];
    const bars = Array.from({ length: BARS }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: C.lavender, toneMapped: false });
      barMats.push(mat);
      const b = at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.06), mat), (i - BARS / 2) * 0.14, 0, 0, chart);
      b.geometry.translate(0, 0.5, 0);
      b.scale.y = 0.001;
      return b;
    });
    at(new THREE.Mesh(new THREE.BoxGeometry(BARS * 0.14 + 0.1, 0.012, 0.08), new THREE.MeshBasicMaterial({ color: C.accent, toneMapped: false })), -0.07, THRESHOLD * unit, 0, chart);
    at(tag('CUSUM  h = 4', CSS.accent), -0.07, THRESHOLD * unit + 0.32, 0, chart);
    const history = [];

    return {
      group,
      phase(p) {
        station.show(p);
        ring.set(p);
        gate.arm(p === 'mitigated');
        const active = p === 'attack' || p === 'detected';
        drips.rate = active ? 0.9 : p === 'mitigated' ? 0.6 : 0;
        drips.blockAt = p === 'mitigated' ? cut : null;
        setLed(trackerLed, true, { color: active ? C.accent : C.mint });
        if (p === 'idle') history.length = 0;
      },
      update(s) {
        history.push(s.value);
        if (history.length > BARS) history.shift();
        bars.forEach((b, i) => {
          const v = history[i] ?? 0;
          animate(b.scale, { y: Math.max(0.001, v * unit), duration: 700, ease: 'outExpo' });
          barMats[i].color.set(v > THRESHOLD ? C.accent : C.lavender);
        });
      },
      tick(dt) {
        drips.update(dt);
      },
    };
  },
});
