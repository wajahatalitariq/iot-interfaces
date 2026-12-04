import * as THREE from 'three';
import { animate, stagger } from 'animejs';
import { C, CSS, at, canvasTexture, font } from '../kit.js';
import { defineAttack } from './define.js';
import { TARGET, serverTower, standardRig, driveRig } from './rig.js';

const COLS = 4, ROWS = 4;

function fileFace(locked) {
  return canvasTexture(128, 0.78, (ctx, w, h) => {
    ctx.fillStyle = locked ? '#2b2b28' : CSS.text;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = locked ? CSS.accent : '#b5b5ac';
    if (locked) {
      // padlock glyph
      ctx.fillRect(w / 2 - 22, h / 2 - 6, 44, 34);
      ctx.strokeStyle = CSS.accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 - 8, 15, Math.PI, 0);
      ctx.stroke();
      ctx.font = font(16, 500);
      ctx.fillText('.locked', 30, h - 12);
    } else {
      for (let i = 0; i < 5; i++) ctx.fillRect(16, 22 + i * 22, w - 32 - (i % 2) * 30, 8);
    }
  }).texture;
}

export default defineAttack({
  id: 'ransomware',
  name: 'Ransomware Encryption',
  type: 'Impact · TON_IoT ransomware',
  source: 'ransomware_io_sim.py · mode 8',
  tool: 'SMB2_WRITE ENCRYPT_PAYLOAD .locked',
  port: '445',
  mitre: 'T1486 · data encrypted for impact',
  response: 'host-monitor IO spike → immune rollback',
  metric: { key: 'files_encrypted', unit: 'files', base: 0, peak: 128 },
  droppedKey: 'files_restored',
  dropRate: 45,
  build() {
    const group = new THREE.Group();
    const rig = standardRig(group, {
      cmd: 'python3 ransomware_io_sim.py --target smb://192.168.73.128',
      streamOpts: { count: 30, size: 0.05, speed: 0.5 },
      lines: { attack: [['[enc] /records/patients_01.db', CSS.accent], ['[enc] /records/vaccines.csv', CSS.accent]], mitigated: [['[x] IO burst killed by host monitor', CSS.mint], ['[x] snapshot restored (CP-10)', CSS.mint]] },
    });
    const server = serverTower('VM2 · FILE STORE');
    at(server.group, TARGET.x, 0, TARGET.z, group);

    const clean = fileFace(false), locked = fileFace(true);
    const wall = at(new THREE.Group(), TARGET.x - 0.1, 1.0, TARGET.z + 0.75, group);
    wall.rotation.y = -0.35;
    const cards = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const mat = new THREE.MeshBasicMaterial({ map: clean, toneMapped: false, side: THREE.DoubleSide });
        const card = at(new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), mat), (c - 1.5) * 0.27, (1.5 - r) * 0.33, 0, wall);
        cards.push(card);
      }
    }
    const flip = (toLocked, order) => {
      animate(cards.map((c) => c.rotation), {
        y: [0, Math.PI * 2], duration: 700, ease: 'inOutQuad', delay: stagger(70, { from: order }),
        onUpdate: () => cards.forEach((c) => {
          if (Math.abs(Math.cos(c.rotation.y)) < 0.2) c.material.map = toLocked ? locked : clean;
        }),
      });
    };

    let isLocked = false;
    return {
      group,
      phase(p) {
        driveRig(rig, p, 5);
        const wantLocked = p === 'attack' || p === 'detected';
        if (wantLocked !== isLocked) {
          isLocked = wantLocked;
          flip(wantLocked, wantLocked ? 'first' : 'center');
        }
        server.load(wantLocked ? 0.85 : 0.25, wantLocked ? C.accent : C.mint);
      },
      tick(dt, t) {
        rig.stream.update(dt);
        wall.position.y = 1.0 + Math.sin(t * 1.1) * 0.03;
      },
    };
  },
});
