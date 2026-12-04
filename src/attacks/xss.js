import * as THREE from 'three';
import { C, CSS, M, at, box, screen, fillPanel, font } from '../kit.js';
import { defineAttack } from './define.js';
import { TARGET, arc, packets, serverTower, standardRig, driveRig } from './rig.js';

function drawPortal(ctx, w, h, s) {
  fillPanel(ctx, w, h, '#f1efe8');
  ctx.fillStyle = '#2b2b28';
  ctx.fillRect(0, 0, w, 44);
  ctx.fillStyle = CSS.muted;
  ctx.font = font(18);
  ctx.fillText('192.168.73.128:8000/portal?q=…', 120, 28);
  [CSS.accent, CSS.muted, CSS.mint].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(22 + i * 22, 22, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#232321';
  ctx.font = font(30, 600, 'sans');
  ctx.fillText('Hospital Victim Portal', 28, 96);
  ctx.strokeStyle = '#43433d';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 120, w - 56, 52);
  const active = s.phase === 'attack' || s.phase === 'detected';
  const safe = s.phase === 'mitigated';
  ctx.font = font(20);
  ctx.fillStyle = active ? CSS.accent : safe ? '#4f7a33' : '#77776b';
  ctx.fillText(safe ? '&lt;script&gt;alert(1)&lt;/script&gt;' : active ? '<script>alert(1)</script>' : 'search records…', 42, 153);
  ctx.fillStyle = '#b5b5ac';
  for (let i = 0; i < 4; i++) ctx.fillRect(28, 200 + i * 30, w - 56 - i * 60, 12);
  if (active) {
    // injected alert dialog
    ctx.fillStyle = 'rgba(35,35,33,.35)';
    ctx.fillRect(0, 44, w, h - 44);
    ctx.fillStyle = '#232321';
    ctx.fillRect(w / 2 - 150, 150, 300, 120);
    ctx.fillStyle = CSS.accent;
    ctx.fillRect(w / 2 - 150, 150, 300, 6);
    ctx.fillStyle = CSS.text;
    ctx.font = font(22, 500);
    ctx.textAlign = 'center';
    ctx.fillText('alert(1)', w / 2, 210);
    ctx.fillStyle = CSS.muted;
    ctx.font = font(16);
    ctx.fillText('script executed in victim session', w / 2, 244);
    ctx.textAlign = 'left';
  }
  if (safe) {
    ctx.fillStyle = '#4f7a33';
    ctx.font = font(18, 500);
    ctx.fillText('✓ payload escaped by sanitizer', 28, h - 24);
  }
}

export default defineAttack({
  id: 'xss',
  name: 'Reflected XSS',
  type: 'Web injection · TON_IoT xss',
  source: 'sentinel_chaos.py · mode 8 · xss',
  tool: 'GET /?q=<script>alert(1)</script>',
  port: '8000',
  mitre: 'T1059.007 · JavaScript',
  response: 'payload signature flag + XDP drop',
  metric: { key: 'payload_reflections', unit: 'req', base: 0, peak: 36 },
  dropRate: 12,
  build() {
    const group = new THREE.Group();
    const rig = standardRig(group, {
      cmd: "curl ':8000/?q=<script>alert(1)</script>'",
      streamOpts: { count: 16, size: 0.07, speed: 0.4, color: C.lavender },
    });
    const server = serverTower('VM2 · VICTIM PORTAL');
    at(server.group, TARGET.x, 0, TARGET.z, group);

    // floating browser window showing the portal
    const browser = at(new THREE.Group(), 0.15, 1.75, 1.05, group);
    browser.rotation.y = 0.15;
    at(box(1.3, 0.92, 0.04, M.ink, 0.03), 0, 0, 0, browser);
    const page = screen(1.24, 0.86, drawPortal, { px: 520 });
    at(page.mesh, 0, 0, 0.022, browser);

    // the reflected payload travels from the server to the victim's browser
    const reflect = packets(arc(TARGET.clone().setY(1.2), new THREE.Vector3(0.15, 1.75, 1.05), 0.4), { count: 12, size: 0.06, speed: 0.55 });
    group.add(reflect.mesh);

    return {
      group,
      phase(p, s) {
        driveRig(rig, p, 2.5);
        reflect.rate = p === 'attack' || p === 'detected' ? 2 : 0;
        page.redraw(s);
        server.load(0.3, p === 'attack' || p === 'detected' ? C.accent : C.mint);
      },
      tick(dt, t) {
        rig.stream.update(dt);
        reflect.update(dt);
        browser.position.y = 1.75 + Math.sin(t * 1.3) * 0.03;
      },
    };
  },
});
