import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box } from '../kit.js';
import { defineAttack } from './define.js';
import { ATTACKER, attackerStation, arc, packets, phaseRing, tag } from './rig.js';

const LAYERS = [5, 7, 7, 3];
const FEATURES = 17;

export default defineAttack({
  id: 'pgd',
  name: 'PGD Adversarial Evasion',
  type: 'Adversarial ML · ε-sweep',
  source: 'sentinel_chaos.py · mode 3',
  tool: 'PGD micro-noise  ε ∈ [0.01 … 0.20]',
  port: '8000',
  mitre: 'ATLAS AML.T0043 · craft adversarial data',
  response: 'adversarially hardened conformer: still detected',
  metric: { key: 'epsilon', unit: 'ε', base: 0, peak: 0.2, decimals: 2 },
  droppedKey: 'evasions_caught',
  dropRate: 7,
  build() {
    const group = new THREE.Group();
    const station = attackerStation('python3 sentinel_chaos.py --mode 3', {
      attack: [['ε=0.04  pred=ATTACK  conf=0.98', CSS.text], ['ε=0.12  pred=ATTACK  conf=0.96', CSS.text]],
      detected: [['ε=0.20  pred=ATTACK  conf=0.94', CSS.accent], ['[!] evasion failed: model robust', CSS.accent]],
      mitigated: [['[x] sample quarantined', CSS.mint], ['[x] source blocked at VM3', CSS.mint]],
    });
    at(station.group, ATTACKER.x, 0, ATTACKER.z, group);

    // input feature vector: 17 bars the attacker perturbs
    const bars = at(new THREE.Group(), -0.55, 0.35, 0.55, group);
    bars.rotation.y = -0.3;
    const barMat = new THREE.MeshStandardMaterial({ color: C.lavender, roughness: 0.5 });
    const base = Array.from({ length: FEATURES }, (_, i) => 0.25 + 0.5 * Math.abs(Math.sin(i * 1.7)));
    const barMeshes = base.map((h, i) => {
      const m = at(box(0.045, 1, 0.045, barMat, 0.008), (i - FEATURES / 2) * 0.06, 0, 0, bars);
      m.geometry.translate(0, 0.5, 0);
      m.scale.y = h;
      return m;
    });
    at(tag('17 FEATURES + ε NOISE', CSS.lavender), 0, 1.15, 0, bars);

    // conformer network: layered nodes and edges
    const net = at(new THREE.Group(), 1.1, 1.1, -0.3, group);
    net.rotation.y = -0.35;
    const layers = LAYERS.map((n, li) =>
      Array.from({ length: n }, (_, k) => {
        const mat = new THREE.MeshStandardMaterial({ color: 0x1e1e1c, emissive: C.mint, emissiveIntensity: 0.2, roughness: 0.3 });
        const node = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), mat);
        node.position.set((li - 1.5) * 0.45, (k - (n - 1) / 2) * 0.2, 0);
        net.add(node);
        return node;
      }),
    );
    const edgePts = [];
    for (let li = 0; li < layers.length - 1; li++)
      for (const a of layers[li]) for (const b of layers[li + 1]) edgePts.push(a.position, b.position);
    net.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edgePts), new THREE.LineBasicMaterial({ color: C.line, transparent: true, opacity: 0.6 })));
    const verdict = layers[3][1];
    at(tag('VM2 · CONFORMER', CSS.text), 0, 1.0, 0, net);
    const ring = phaseRing(0.85);
    at(ring.group, 1.1, 0, -0.3, group);

    const flow = packets(arc(new THREE.Vector3(-0.55, 0.9, 0.55), new THREE.Vector3(0.43, 1.1, -0.05), 0.3), { color: C.lavender, count: 20, size: 0.04, speed: 0.8 });
    group.add(flow.mesh);

    let eps = 0;
    return {
      group,
      phase(p) {
        station.show(p);
        ring.set(p);
        const active = p === 'attack' || p === 'detected';
        flow.rate = active ? 6 : 1.5;
        barMat.color.set(active ? C.accent : C.lavender);
        // the verdict node lights coral: the perturbed sample is still classified as an attack
        verdict.material.emissive.set(p === 'idle' ? C.mint : C.accent);
        animate(verdict.material, { emissiveIntensity: p === 'idle' ? 0.3 : 3, duration: 400 });
      },
      update(s) {
        eps = s.value;
      },
      tick(dt, t) {
        flow.update(dt);
        barMeshes.forEach((m, i) => (m.scale.y = Math.max(0.05, base[i] + Math.sin(t * 9 + i * 2.3) * eps * 2.5)));
        layers.forEach((layer, li) =>
          layer.forEach((n, k) => {
            if (n !== verdict) n.material.emissiveIntensity = 0.2 + 0.8 * Math.max(0, Math.sin(t * 3 - li * 0.9 + k));
          }),
        );
      },
    };
  },
});
