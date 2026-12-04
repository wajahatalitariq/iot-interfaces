import * as THREE from 'three';
import { C, CSS, at, rand } from '../kit.js';
import { defineAttack } from './define.js';
import { standardRig, driveRig } from './rig.js';
import modbus from '../devices/modbus.js';

const SAFE = { coils: 0b10110010, discrete_inputs: 0b01100101, holding_register: 1234, input_register: 2048, last_fc: 'FC1', op: 'read' };

export default defineAttack({
  id: 'injection',
  name: 'Modbus Command Injection',
  type: 'ICS impact · TON_IoT injection',
  source: 'sentinel_chaos.py · mode 8 · injection',
  tool: 'Modbus FC5 write single coil (forged)',
  port: '502',
  mitre: 'T0855 · unauthorized command message',
  response: 'conformer flag + XDP drop',
  metric: { key: 'forged_coil_writes', unit: 'writes', base: 0, peak: 48 },
  droppedKey: 'dropped_frames',
  dropRate: 30,
  view: { pos: [4.6, 3.0, 6.4], target: [0.2, 0.8, -0.2] },
  build() {
    const group = new THREE.Group();
    // reuse the Smart Modbus device, scaled down, as the victim PLC
    const plc = modbus.build();
    plc.group.scale.setScalar(0.55);
    at(plc.group, 0.95, 0, -0.55, group);
    plc.apply(SAFE);

    const rig = standardRig(group, {
      cmd: 'modbus-cli write-coil 192.168.73.128:502 --addr 1 --on',
      streamOpts: { count: 20, size: 0.06, speed: 0.45 },
      hitPoint: new THREE.Vector3(0.6, 0.6, -0.4),
      ringRadius: 1.1,
      lines: { attack: [['TX 00 01 00 00 00 06 01 05 00 01 FF 00', CSS.accent], ['RX echo: coil 1 forced ON', CSS.text]] },
    });
    rig.ring.group.position.set(0.95, 0, -0.55);

    let phase = 'idle', last = 0;
    rig.stream.onArrive = () => {
      const now = performance.now();
      if (phase === 'mitigated' || now - last < 700) return;
      last = now;
      plc.apply({ ...SAFE, coils: Math.floor(rand(0, 256)), holding_register: Math.floor(rand(0, 65535)), last_fc: 'FC1', op: 'write' });
    };

    return {
      group,
      phase(p) {
        phase = p;
        driveRig(rig, p, 3);
        if (p === 'mitigated' || p === 'idle') plc.apply(SAFE);
      },
      tick(dt, t) {
        rig.stream.update(dt);
        plc.tick?.(dt, t);
      },
    };
  },
});
