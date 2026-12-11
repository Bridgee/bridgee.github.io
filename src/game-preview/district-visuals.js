import {
  CanvasTexture, Group, InstancedMesh, Mesh, MeshBasicMaterial, NearestFilter, Object3D, PlaneGeometry, RingGeometry, SRGBColorSpace,
} from 'three';

export const stationGlyphs = {
  papers: ['11110', '10001', '11111', '10001', '11111'],
  projects: ['11000', '11111', '10001', '10001', '11111'],
  news: ['11111', '10101', '10111', '10001', '11111'],
  ring: ['01110', '10001', '10001', '10001', '01110'],
  fleet: ['00100', '00100', '11111', '00100', '00100'],
  merge: ['00010', '10010', '01010', '00110', '00010'],
  shuttle: ['01110', '11111', '11011', '11111', '01010'],
};

const signals = {
  idle: { color: '#f18a76', rows: ['01110', '01010', '11011', '10001', '10001', '01110'] },
  requested: { color: '#f7c679', rows: ['01110', '10001', '00110', '00100', '00000', '00100'] },
  walk: { color: '#b4f8b1', rows: ['00100', '00100', '01110', '10101', '00100', '01010', '10001'] },
  clear: { color: '#f7c679', rows: ['00100', '00100', '00100', '00100', '00000', '00100'] },
};
const digits = [
  ['111', '101', '101', '101', '111'], ['010', '110', '010', '010', '111'],
  ['111', '001', '111', '100', '111'], ['111', '001', '111', '001', '111'],
  ['101', '101', '111', '001', '001'], ['111', '100', '111', '001', '111'],
  ['111', '100', '111', '101', '111'], ['111', '001', '010', '010', '010'],
];

export function drawPixels(rows, plot) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '1') plot(x, y);
  });
}

export function makeCrossingScreens(scene, poles) {
  const canvas = document.createElement('canvas');
  canvas.width = 13;
  canvas.height = 9;
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  const geometry = new PlaneGeometry(0.66, 0.46);
  const material = new MeshBasicMaterial({ map: texture });
  for (const { x, z } of poles) {
    const screen = new Mesh(geometry, material);
    screen.position.set(x, 1.31, z + 0.127);
    scene.add(screen);
  }

  let previous = '';
  return ({ phase, seconds }) => {
    const key = `${phase}:${seconds}`;
    if (key === previous) return;
    previous = key;
    const signal = signals[phase];
    context.fillStyle = '#14272b';
    context.fillRect(0, 0, 13, 9);
    const digit = seconds === null ? null : digits[Math.min(7, seconds)];
    context.fillStyle = signal.color;
    drawPixels(signal.rows, (x, y) => context.fillRect(x + (digit ? 1 : 4), y + 1, 1, 1));
    if (digit) drawPixels(digit, (x, y) => context.fillRect(x + 9, y + 2, 1, 1));
    texture.needsUpdate = true;
  };
}

export function makeGroundTrail(scene) {
  const maxMarkers = 32;
  const material = new MeshBasicMaterial({ color: 0xf2c17e });
  const marks = new InstancedMesh(new PlaneGeometry(0.23, 0.15), material, maxMarkers);
  marks.count = 0;
  marks.frustumCulled = false;
  scene.add(marks);
  const transform = new Object3D();
  transform.rotation.x = -Math.PI / 2;

  return (points, walking) => {
    marks.count = 0;
    if (points.length < 2) return;
    material.color.setHex(walking ? 0xb2efc3 : 0xf2c17e);
    let offset = 0.72;
    for (let i = 1; i < points.length && marks.count < maxMarkers; i++) {
      const start = points[i - 1];
      const end = points[i];
      const distance = Math.hypot(end.x - start.x, end.z - start.z);
      for (; offset < distance && marks.count < maxMarkers; offset += 0.72) {
        transform.position.set(start.x + (end.x - start.x) * offset / distance, 0.107,
          start.z + (end.z - start.z) * offset / distance);
        transform.updateMatrix();
        marks.setMatrixAt(marks.count++, transform.matrix);
      }
      offset -= distance;
    }
    marks.instanceMatrix.needsUpdate = true;
  };
}

export function makeSpawnEffect(scene, pixelGeometry, mint, cream) {
  const effect = new Group();
  effect.visible = false;
  scene.add(effect);

  const ringMaterial = new MeshBasicMaterial({ color: mint, transparent: true, depthWrite: false });
  const ring = new Mesh(new RingGeometry(0.67, 0.79, 12), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.105;
  effect.add(ring);

  const sparks = new Group();
  effect.add(sparks);
  const pixelMaterial = new MeshBasicMaterial({ color: cream, transparent: true, depthWrite: false });
  const pixels = Array.from({ length: 8 }, (_, index) => {
    const mesh = new Mesh(pixelGeometry, pixelMaterial);
    const angle = index * Math.PI / 4;
    sparks.add(mesh);
    return { mesh, x: Math.cos(angle), z: Math.sin(angle), delay: (index % 3) * 0.035 };
  });

  let started = 0;
  const duration = 1.4;

  return {
    get active() { return effect.visible; },
    start(point, time) {
      effect.position.set(point.x, 0, point.z);
      started = time;
      effect.visible = true;
    },
    paint(player, time, reducedMotion, obscured = false) {
      const age = Math.max(0, time - started);
      if (!effect.visible || obscured || age >= duration) {
        effect.visible = false;
        return 0;
      }

      const progress = age / duration;
      const fade = Math.min(1, (duration - age) / 0.6);
      ring.scale.setScalar(reducedMotion ? 1.05 : 0.86 + (1 - (1 - progress) ** 2) * 1.02);
      ringMaterial.opacity = 0.95 * fade;
      sparks.visible = !reducedMotion;
      if (reducedMotion) return 0;

      pixelMaterial.opacity = 0.9 * fade;
      for (const { mesh, x, z, delay } of pixels) {
        const drift = Math.max(0, progress - delay);
        const radius = 0.37 + drift * 0.7;
        mesh.position.set(x * radius, 0.16 + Math.sin(drift * Math.PI) * 0.48, z * radius);
        mesh.scale.setScalar(0.105 * (1 - drift * 0.75));
      }

      // The effect stays where the player appeared if they start moving before it fades.
      const atSpawn = player.x === effect.position.x && player.z === effect.position.z;
      return atSpawn ? 0.45 * Math.max(0, 1 - age / 0.38) ** 2 : 0;
    },
  };
}
