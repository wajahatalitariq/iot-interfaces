// Turns an attack spec into the same definition shape the devices use (see devices/index.js).
// Every attack runs a kill-chain cycle: standby → attacking → detected (VM2) → mitigated (VM3 / rollback).
import { rand, round, clamp } from '../kit.js';

const ORDER = ['idle', 'attack', 'detected', 'mitigated'];
const TICKS = { idle: 2, attack: 3, detected: 2, mitigated: 3 };
const LABEL = { idle: 'STANDBY', attack: 'ATTACKING', detected: 'DETECTED', mitigated: 'MITIGATED' };
const hot = (s) => s.phase === 'attack' || s.phase === 'detected';

/**
 * spec: { id, name, type, source, tool, port, mitre, response,
 *         metric: { key, unit, base, peak, decimals }, droppedKey?, dropRate?, view?,
 *         build(): { group, phase(phase, state), update?(state, prev), tick?(dt, t) } }
 */
export function defineAttack(spec) {
  const m = spec.metric;
  const lo = Math.min(m.base, m.peak), hi = Math.max(m.base, m.peak);

  const level = (p, t) =>
    p === 'attack' ? (t + 1) / TICKS.attack : p === 'detected' ? 1 : p === 'mitigated' ? Math.max(0, 1 - (t + 1) / TICKS.mitigated) : 0;
  const confidence = (p, t) => (p === 'idle' ? rand(0.5, 4) : p === 'attack' ? 38 + t * 22 + rand(0, 6) : rand(96.5, 99.8));

  const enter = (s, phase, t) => {
    const lv = level(phase, t);
    const span = m.peak - m.base;
    const value = clamp(m.base + span * lv + (lv > 0 && lv < 1 ? rand(-0.04, 0.04) * span : 0), lo, hi);
    const dropped = phase === 'mitigated' ? s.dropped + Math.round(rand(0.6, 1) * (spec.dropRate ?? 400)) : s.dropped;
    return { phase, t, value: round(value, m.decimals ?? 0), confidence: round(clamp(confidence(phase, t), 0, 99.9), 1), dropped };
  };

  return {
    id: `attack-${spec.id}`,
    group: 'attacks',
    name: spec.name,
    type: spec.type,
    file: spec.source,
    fileLabel: 'source',
    tags: [spec.tool, `port ${spec.port}`, spec.mitre, `response · ${spec.response}`],
    tagsTitle: 'Vector · ATT&CK · response',
    view: spec.view ?? { pos: [4.8, 3.3, 6.6], target: [0, 0.9, 0] },

    initial: () => enter({ dropped: 0 }, 'idle', 0),

    simulate(s) {
      let { phase, t } = s;
      t += 1;
      if (t >= TICKS[phase]) {
        phase = ORDER[(ORDER.indexOf(phase) + 1) % ORDER.length];
        t = 0;
      }
      return enter(s, phase, t);
    },

    readouts: (s) => [
      { key: 'phase', value: LABEL[s.phase], alert: hot(s) },
      { key: m.key, value: s.value, unit: m.unit, min: lo, max: hi, decimals: m.decimals ?? 0, alert: hot(s) },
      { key: 'detection_conf', value: s.confidence, unit: '%', min: 0, max: 100, decimals: 1 },
      { key: spec.droppedKey ?? 'dropped_pkts', value: s.dropped },
    ],

    controls: [
      { label: () => 'Launch attack', run: (s) => enter(s, 'attack', 0) },
      { label: () => 'Reset', run: () => enter({ dropped: 0 }, 'idle', 0) },
    ],

    build() {
      const scene = spec.build();
      return {
        group: scene.group,
        tick: scene.tick,
        apply(s, prev) {
          scene.update?.(s, prev);
          if (!prev || prev.phase !== s.phase) scene.phase(s.phase, s);
        },
      };
    },
  };
}
