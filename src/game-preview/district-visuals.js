import {
  CanvasTexture, InstancedMesh, Mesh, MeshBasicMaterial, NearestFilter, Object3D, PlaneGeometry, SRGBColorSpace,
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
