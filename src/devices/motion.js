import * as THREE from 'three';
import { animate } from 'animejs';
import { C, M, at, box, cyl, led, setLed, glow, pulser } from '../kit.js';

const WALL_Z = -0.9, HEAD = new THREE.Vector3(0, 2.05, -0.5), AIM = new THREE.Vector3(0, 0, 1.0);
const WARM = 0xfff1dc;

export default {
  id: 'motion',
  name: 'Motion Light',
  file: 'IoT_Motion_Light',
  type: 'Smart Lighting / PIR',
  search: ['smart light bulb', 'motion sensor light'],
  view: { pos: [4.6, 2.9, 6.0], target: [0, 1.0, 0] },

  initial: () => ({ motion_status: 'clear', light_state: 'off' }),

  simulate(s) {
    const detected = s.motion_status === 'detected' ? Math.random() > 0.45 : Math.random() < 0.3;
    // light holds for one extra cycle after motion clears
    const light = detected || s.motion_status === 'detected' ? 'on' : 'off';
    return { motion_status: detected ? 'detected' : 'clear', light_state: light };
  },

  readouts: (s) => [
    { key: 'motion_status', value: s.motion_status.toUpperCase(), alert: s.motion_status === 'detected' },
    { key: 'light_state', value: s.light_state.toUpperCase() },
  ],

  controls: [{ label: () => 'Trigger motion', run: () => ({ motion_status: 'detected', light_state: 'on' }) }],

  build() {
    const group = new THREE.Group();

    const wall = at(box(2.8, 2.7, 0.14, M.dark, 0.02), 0, 1.35, WALL_Z, group);
    for (let i = 1; i < 9; i++) at(box(2.8, 0.012, 0.01, M.line, 0), 0, -1.35 + i * 0.3, 0.072, wall);

    // fixture
    const plate = at(cyl(0.15, 0.15, 0.05, M.shell, 32), 0, 2.15, WALL_Z + 0.095, group);
    plate.rotation.x = Math.PI / 2;
    at(box(0.07, 0.07, 0.32, M.shell, 0.02), 0, 2.12, WALL_Z + 0.27, group);
    const head = at(new THREE.Group(), HEAD.x, HEAD.y, HEAD.z, group);
    head.rotation.x = 0.55;
    at(box(0.56, 0.16, 0.34, M.shell, 0.05), 0, 0, 0, head);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x3a3a35, emissive: WARM, emissiveIntensity: 0, roughness: 0.2 });
    at(box(0.48, 0.02, 0.26, lensMat, 0.008), 0, -0.08, 0, head);

    // PIR sensor with faceted Fresnel dome
    at(box(0.16, 0.08, 0.1, M.shell, 0.02), 0, 1.86, WALL_Z + 0.12, group);
    const domeGeo = new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    at(new THREE.Mesh(domeGeo, new THREE.MeshStandardMaterial({ color: C.text, roughness: 0.25, flatShading: true })), 0, 1.82, WALL_Z + 0.14, group);
    const pirLed = at(led(C.accent, 0.016), 0.06, 1.87, WALL_Z + 0.175, group);

    // light
    const spot = at(new THREE.SpotLight(WARM, 0, 9, 0.62, 0.55, 1.4), HEAD.x, HEAD.y - 0.1, HEAD.z, group);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.target.position.copy(AIM);
    group.add(spot.target);

    const dir = AIM.clone().sub(HEAD);
    const len = dir.length();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(Math.tan(0.5) * len, len, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }),
    );
    cone.position.copy(HEAD).add(AIM).multiplyScalar(0.5);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    group.add(cone);
    const pool = at(glow(3.4, WARM, 0), AIM.x, 0.015, AIM.z, group);
    pool.rotation.x = -Math.PI / 2;

    // PIR detection fan on the floor
    const fanMat = new THREE.MeshBasicMaterial({ color: C.lavender, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide });
    const fan = at(new THREE.Mesh(new THREE.CircleGeometry(2.3, 48, -Math.PI / 2 - 0.75, 1.5), fanMat), 0, 0.01, WALL_Z + 0.1, group);
    fan.rotation.x = -Math.PI / 2;
    const arcMat = new THREE.MeshBasicMaterial({ color: C.lavender, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    for (const r of [0.8, 1.55, 2.3]) {
      const arc = at(new THREE.Mesh(new THREE.RingGeometry(r - 0.008, r, 64, 1, -Math.PI / 2 - 0.75, 1.5), arcMat), 0, 0.012, WALL_Z + 0.1, group);
      arc.rotation.x = -Math.PI / 2;
    }
    const ping = pulser(C.lavender, { size: 2.3 });
    ping.group.rotation.x = -Math.PI / 2;
    at(ping.group, 0, 0.02, WALL_Z + 0.1, group);

    // passer-by
    const figMat = new THREE.MeshStandardMaterial({ color: C.muted, roughness: 0.6, transparent: true, opacity: 0 });
    const fig = at(new THREE.Group(), 2.6, 0, 1.0, group);
    const torso = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.55, 6, 16), figMat), 0, 0.5, 0, fig);
    const headMesh = at(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), figMat), 0, 1.05, 0, fig);
    torso.castShadow = headMesh.castShadow = true;
    let walking = false;

    const walk = (toX, fadeTo, from) => {
      if (from !== undefined) fig.position.x = from;
      fig.rotation.y = toX < fig.position.x ? -Math.PI / 2 : Math.PI / 2;
      walking = true;
      animate(fig.position, { x: toX, duration: 2200, ease: 'inOutSine', onComplete: () => (walking = false) });
      animate(figMat, { opacity: fadeTo, duration: fadeTo ? 500 : 700, delay: fadeTo ? 0 : 1500 });
    };

    return {
      group,
      apply(s, prev) {
        const detected = s.motion_status === 'detected';
        const on = s.light_state === 'on';
        setLed(pirLed, detected);
        if (detected) {
          ping.burst(2, 260);
          animate(fanMat, { opacity: [0.22, 0.05], duration: 1200, ease: 'outQuad' });
        }
        if (!prev || prev.motion_status !== s.motion_status) {
          if (detected) walk(0.35, 1, 2.6);
          else if (prev) walk(-2.6, 0);
        }
        if (!prev || prev.light_state !== s.light_state) {
          const d = { duration: on ? 450 : 900, ease: on ? 'outExpo' : 'inOutQuad', delay: on ? 150 : 0 };
          animate(spot, { intensity: on ? 28 : 0, ...d });
          animate(cone.material, { opacity: on ? 0.09 : 0, ...d });
          animate(pool.material, { opacity: on ? 0.55 : 0, ...d });
          animate(lensMat, { emissiveIntensity: on ? 3 : 0, ...d });
        }
      },
      tick(dt, t) {
        const bob = walking ? Math.abs(Math.sin(t * 8)) * 0.05 : 0;
        torso.position.y = 0.5 + bob;
        headMesh.position.y = 1.05 + bob;
      },
    };
  },
};
