import * as THREE from 'three';
import { animate } from 'animejs';
import { C, CSS, M, at, box, cyl, sphere, led, setLed, screen, fillPanel, font, pulser, clamp, round, rand } from '../kit.js';

const R = 0.8, GLOBE_Y = 1.8, TRAIL = 40;

function latLon(lat, lon, r, out = new THREE.Vector3()) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return out.set(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

function drawLabel(ctx, w, h, s) {
  fillPanel(ctx, w, h);
  ctx.fillStyle = CSS.mint;
  ctx.font = font(26);
  ctx.fillText('● FIX 3D', 20, 44);
  ctx.fillStyle = CSS.text;
  ctx.font = font(30, 500);
  ctx.fillText(`${s.latitude.toFixed(4)}°`, 20, 104);
  ctx.fillText(`${s.longitude.toFixed(4)}°`, 20, 150);
}

// Random-walk an asset in transit; `big` jumps to a far waypoint.
function move(s, big) {
  const heading = s.heading + rand(-0.5, 0.5);
  const step = big ? rand(12, 25) : rand(0.4, 1.2);
  const latitude = clamp(s.latitude + Math.cos(heading) * step, -70, 70);
  let longitude = s.longitude + Math.sin(heading) * step;
  if (longitude > 180) longitude -= 360;
  if (longitude < -180) longitude += 360;
  return { latitude: round(latitude, 4), longitude: round(longitude, 4), heading };
}

export default {
  id: 'gps',
  name: 'GPS Tracker',
  file: 'IoT_GPS_Tracker',
  type: 'Location / Asset Sensor',
  search: ['gps tracker', 'iot sensor module'],
  view: { pos: [3.8, 2.7, 5.6], target: [0, 1.3, 0] },

  initial: () => ({ latitude: 51.5074, longitude: -0.1278, heading: rand(0, Math.PI * 2) }),

  simulate: (s) => move(s, false),

  readouts: (s) => [
    { key: 'latitude', value: s.latitude, unit: '°', min: -90, max: 90, decimals: 4 },
    { key: 'longitude', value: s.longitude, unit: '°', min: -180, max: 180, decimals: 4 },
  ],

  controls: [{ label: () => 'Jump to new waypoint', run: (s) => move(s, true) }],

  build() {
    const group = new THREE.Group();

    // tracker puck
    const tracker = at(new THREE.Group(), 0, 0, 0.3, group);
    at(box(1.0, 0.26, 0.66, M.shell, 0.11), 0, 0.13, 0, tracker);
    at(box(0.84, 0.02, 0.5, M.dark, 0.01), 0, 0.265, 0, tracker);
    const label = screen(0.42, 0.2, drawLabel, { px: 320 });
    label.mesh.rotation.x = -Math.PI / 2;
    at(label.mesh, -0.1, 0.277, 0, tracker);
    const beacon = at(led(C.mint, 0.03), 0.3, 0.28, 0.12, tracker);
    for (let i = 0; i < 4; i++) at(box(0.02, 0.012, 0.36, M.line, 0.004), 0.22 + i * 0.045, 0.278, -0.04, tracker);
    at(cyl(0.035, 0.035, 0.42, M.ink, 12), -0.38, 0.45, -0.22, tracker);
    const tip = at(sphere(0.05, M.coral), -0.38, 0.68, -0.22, tracker);
    const loop = at(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 24), M.metal), 0.56, 0.13, -0.2, tracker);
    loop.rotation.x = Math.PI / 2;

    // globe
    const globe = at(new THREE.Group(), 0, GLOBE_Y, -0.3, group);
    globe.add(sphere(R, new THREE.MeshStandardMaterial({ color: C.surface, roughness: 0.75 }), 48, 32));
    const lineMat = new THREE.LineBasicMaterial({ color: C.muted, transparent: true, opacity: 0.25 });
    const v = new THREE.Vector3();
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 6) pts.push(latLon(lat, lon, R * 1.002));
      globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }
    for (let lon = -180; lon < 180; lon += 30) {
      const pts = [];
      for (let lat = -90; lat <= 90; lat += 6) pts.push(latLon(lat, lon, R * 1.002));
      globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }
    // fibonacci dot shell
    const dots = [];
    for (let i = 0, n = 900; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * Math.PI * (3 - Math.sqrt(5));
      dots.push(Math.cos(th) * r * R * 1.01, y * R * 1.01, Math.sin(th) * r * R * 1.01);
    }
    const dotGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    globe.add(new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: C.mint, size: 0.012, transparent: true, opacity: 0.55 })));

    // orbit ring + satellite (not part of the globe's spin)
    const orbit = at(new THREE.Group(), 0, GLOBE_Y, -0.3, group);
    orbit.rotation.set(0.5, 0, 0.3);
    orbit.add(new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.004, 6, 128), new THREE.MeshBasicMaterial({ color: C.lavender, transparent: true, opacity: 0.6 })));
    const sat = at(new THREE.Group(), 1.05, 0, 0, orbit);
    sat.add(box(0.06, 0.06, 0.06, M.shell, 0.01));
    at(box(0.2, 0.004, 0.06, M.lavender, 0), 0, 0, 0, sat);

    // marker
    const marker = new THREE.Group();
    globe.add(marker);
    const pin = at(new THREE.Group(), 0, 0, 0, marker);
    const cone = at(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 16), M.coral), 0, 0.08, 0, pin);
    cone.rotation.x = Math.PI;
    at(sphere(0.055, M.coral), 0, 0.18, 0, pin);
    const ping = pulser(C.accent, { size: 0.28 });
    ping.group.rotation.x = -Math.PI / 2;
    at(ping.group, 0, 0.005, 0, marker);
    const UP = new THREE.Vector3(0, 1, 0);
    const placeMarker = (lat, lon) => {
      latLon(lat, lon, R, v);
      marker.position.copy(v);
      marker.quaternion.setFromUnitVectors(UP, v.clone().normalize());
    };

    const trailPos = new Float32Array(TRAIL * 3);
    const trailGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    trailGeo.setDrawRange(0, 0);
    globe.add(new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: C.mint })));
    const history = [];

    // beam from antenna to the marker
    const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const beam = new THREE.Line(beamGeo, new THREE.LineDashedMaterial({ color: C.lavender, dashSize: 0.06, gapSize: 0.05, transparent: true, opacity: 0.8 }));
    beam.frustumCulled = false;
    group.add(beam);
    const a = new THREE.Vector3(), b = new THREE.Vector3();

    const pos = { lat: 0, lon: 0 };
    let first = true;

    return {
      group,
      apply(s) {
        label.redraw(s);
        latLon(s.latitude, s.longitude, R, v);
        let targetY = -Math.atan2(v.x, v.z);
        // shortest way round
        while (targetY - globe.rotation.y > Math.PI) targetY -= Math.PI * 2;
        while (targetY - globe.rotation.y < -Math.PI) targetY += Math.PI * 2;
        const targetX = THREE.MathUtils.degToRad(s.latitude) * 0.7;

        history.push(latLon(s.latitude, s.longitude, R * 1.005));
        if (history.length > TRAIL) history.shift();
        history.forEach((p, i) => p.toArray(trailPos, i * 3));
        trailGeo.attributes.position.needsUpdate = true;
        trailGeo.setDrawRange(0, history.length);

        if (first) {
          first = false;
          Object.assign(pos, { lat: s.latitude, lon: s.longitude });
          placeMarker(pos.lat, pos.lon);
          globe.rotation.set(targetX, targetY, 0);
          return;
        }
        let lon = s.longitude;
        if (lon - pos.lon > 180) lon -= 360;
        if (lon - pos.lon < -180) lon += 360;
        animate(pos, { lat: s.latitude, lon, duration: 1100, ease: 'inOutCubic', onUpdate: () => placeMarker(pos.lat, pos.lon) });
        animate(globe.rotation, { x: targetX, y: targetY, duration: 1400, ease: 'inOutCubic' });
        animate(pin.scale, { y: [0.4, 1], duration: 900, delay: 900, ease: 'outElastic(1, .5)' });
        ping.burst(2, 250);
        setLed(beacon, true, { duration: 80 });
        setTimeout(() => setLed(beacon, false), 220);
      },
      tick(dt, t) {
        sat.position.set(Math.cos(t * 0.6) * 1.05, Math.sin(t * 0.6) * 1.05, 0);
        sat.rotation.z = t * 0.6;
        tip.getWorldPosition(a);
        marker.getWorldPosition(b);
        beamGeo.attributes.position.setXYZ(0, a.x, a.y, a.z);
        beamGeo.attributes.position.setXYZ(1, b.x, b.y, b.z);
        beamGeo.attributes.position.needsUpdate = true;
        beam.computeLineDistances();
        beam.material.dashOffset -= dt * 0.2;
      },
    };
  },
};
