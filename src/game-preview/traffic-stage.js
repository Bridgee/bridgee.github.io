import {
  BoxGeometry, CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, RingGeometry, Scene, WebGLRenderer,
  Vector3,
} from 'three';
import { mergePoint, rampGap, rampPose, ringPose } from './traffic-models.js';

const palette = {
  terrain: 0x334b47, grass: 0x50675a, road: 0x334554, shoulder: 0x819588,
  paint: 0xbac8b1, post: 0x26363b, lane: 0x566b70,
  moving: 0x7fc3b6, disturbed: 0xeca565, brake: 0xef7956,
  ramp: 0xe9b463, yield: 0x91dbab, black: 0x1b2d34, window: 0x334c58,
};

export function makeTrafficStage(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new Scene();
  scene.background = new Color(0x17272f);
  const daylight = new DirectionalLight(0xffdca7, 1.8);
  daylight.position.set(-7, 14, 3);
  scene.add(new HemisphereLight(0xdfedf8, 0x63594b, 1.95), daylight);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 70);
  const projected = new Vector3();
  const cube = new BoxGeometry(1, 1, 1);
  const materials = new Map();
  const circle = new CircleGeometry(1, 48);

  function material(color) {
    if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, roughness: 0.94 }));
    return materials.get(color);
  }

  function box(group, color, x, y, z, width, height, depth) {
    const piece = new Mesh(cube, material(color));
    piece.position.set(x, y, z);
    piece.scale.set(width, height, depth);
    group.add(piece);
    return piece;
  }

  function disc(group, color, radius, y, x = 0, z = 0, inner = 0) {
    const shape = new Mesh(inner ? new RingGeometry(inner, radius, 96) : circle, material(color));
    shape.rotation.x = -Math.PI / 2;
    shape.position.set(x, y, z);
    if (!inner) shape.scale.setScalar(radius);
    group.add(shape);
  }

  function ribbon(group, color, start, end, width, y) {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const strip = box(group, color, (start.x + end.x) / 2, y, (start.z + end.z) / 2,
      width, 0.036, Math.hypot(dx, dz) + 0.12);
    strip.rotation.y = Math.atan2(dx, dz);
  }

  function vehicle() {
    const group = new Group();
    box(group, palette.black, 0, 0.15, 0, 0.39, 0.2, 0.78);
    const body = box(group, palette.moving, 0, 0.29, 0, 0.44, 0.24, 0.81);
    box(group, palette.window, 0, 0.45, -0.07, 0.32, 0.15, 0.38);
    box(group, palette.paint, 0, 0.32, 0.414, 0.27, 0.055, 0.037);
    box(group, palette.disturbed, 0, 0.32, -0.414, 0.25, 0.048, 0.03);
    return { group, body };
  }

  const ring = new Group();
  box(ring, palette.terrain, 0, -0.12, 0, 13.85, 0.24, 13.55);
  disc(ring, palette.grass, 4.22, 0.031);
  disc(ring, palette.shoulder, 6.08, 0.046, 0, 0, 4.06);
  disc(ring, palette.road, 5.91, 0.055, 0, 0, 4.23);
  for (let i = 0; i < 36; i++) {
    const angle = i / 36 * Math.PI * 2;
    const marker = box(ring, palette.paint, 5.67 * Math.cos(angle), 0.064, 5.67 * Math.sin(angle), 0.047, 0.026, 0.28);
    marker.rotation.y = -angle;
  }
  for (const [x, z] of [[-2.4, 0.9], [-0.9, -2.4], [2.3, -1.3], [1.85, 2.4]]) {
    disc(ring, palette.terrain, 0.57, 0.039, x, z);
    box(ring, palette.post, x, 0.56, z, 0.1, 1.06, 0.1);
    box(ring, palette.paint, x, 1.12, z, 0.24, 0.12, 0.24);
  }
  for (let i = 0; i < 5; i++) {
    box(ring, palette.terrain, -0.9 + i * 0.43, 0.041, 0, 0.24, 0.025, 0.24);
  }

  const ramp = new Group();
  box(ramp, palette.terrain, 0, -0.115, 1, 28.4, 0.23, 9.5);
  for (let i = 0; i < 23; i++) {
    ribbon(ramp, palette.shoulder, rampPose(i / 23), rampPose((i + 1) / 23), 1.61, 0.034);
    ribbon(ramp, palette.road, rampPose(i / 23), rampPose((i + 1) / 23), 1.43, 0.053);
  }
  for (let i = 0; i < 12; i++) {
    const pose = rampPose(i / 14);
    const dash = box(ramp, palette.lane, pose.x, 0.08, pose.z, 0.052, 0.022, 0.33);
    dash.rotation.y = pose.angle;
  }
  box(ramp, palette.shoulder, 0, 0.035, 0, 28.25, 0.07, 2.1);
  box(ramp, palette.road, 0, 0.051, 0, 28.25, 0.073, 1.95);
  box(ramp, palette.paint, 0, 0.09, -0.83, 28.23, 0.02, 0.036);
  for (let x = -13.55; x <= 13.9; x += 0.72) {
    box(ramp, palette.paint, x, 0.092, 0.83, 0.36, 0.022, 0.039);
  }
  const gap = box(ramp, palette.yield, mergePoint - 0.12, 0.094, 0, 2.7, 0.013, 1.33);
  gap.material = new MeshBasicMaterial({ color: palette.yield, transparent: true, opacity: 0.24, depthWrite: false });
  for (const [x, z] of [[-11.5, -2.3], [-5.2, -2.3], [0.6, -2.3], [6, -2.3], [11.8, -2.3]]) {
    box(ramp, palette.post, x, 0.54, z, 0.11, 1.04, 0.11);
    box(ramp, palette.paint, x, 1.11, z, 0.22, 0.11, 0.24);
    box(ramp, palette.grass, x + 0.25, 0.09, z - 0.34, 0.72, 0.17, 0.47);
  }
  scene.add(ring, ramp);

  const actors = Array.from({ length: 32 }, () => vehicle());
  for (const actor of actors) scene.add(actor.group);

  function position(actor, pose, color) {
    actor.group.visible = true;
    actor.group.position.set(pose.x, 0.07, pose.z);
    actor.group.rotation.y = pose.angle;
    actor.body.material = material(color);
  }

  function resize(mode) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = width / height;
    const span = mode === 'ring' ? Math.max(13, 13.8 / ratio) : Math.max(8.7, 26 / ratio);
    camera.left = -span * ratio / 2;
    camera.right = span * ratio / 2;
    camera.top = span / 2;
    camera.bottom = -span / 2;
    camera.updateProjectionMatrix();
    if (mode === 'ring') {
      camera.position.set(0.1, 17, 10);
      camera.lookAt(0, 0, 0);
    } else {
      camera.position.set(0, 18, 11);
      camera.lookAt(0, 0, 1.65);
    }
    renderer.setSize(width, height, false);
  }

  function paint(mode, model) {
    for (const actor of actors) actor.group.visible = false;
    ring.visible = mode === 'ring';
    ramp.visible = mode === 'ramp';
    if (ring.visible) {
      model.cars.forEach((car, i) => {
        const pose = ringPose(car);
        const color = pose.slow ? palette.disturbed : palette.moving;
        position(actors[i], pose, car.id === model.brakedCar && model.elapsed < model.brakeUntil ? palette.brake : color);
      });
    } else {
      gap.material.opacity = rampGap(model).open ? 0.28 : 0.035;
      for (const [i, car] of model.mainline.entries()) {
        if (!actors[i]) break;
        const color = car.id === model.yielding ? palette.yield : car.merged ? palette.ramp : palette.moving;
        position(actors[i], { x: car.x, z: 0, angle: Math.PI / 2 }, color);
      }
      const queue = 3 - model.launched;
      for (let i = 0; i < queue; i++) {
        position(actors[actors.length - 1 - i], { x: -11.35 - i * 0.93, z: 4.75 + i * 0.27, angle: 1.9 }, palette.ramp);
      }
      if (model.ramp) position(actors[actors.length - 4], rampPose(model.ramp.progress), palette.ramp);
    }
    renderer.render(scene, camera);
  }

  function pickRingCar(cars, clientX, clientY) {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    let nearest = null;
    let limit = 24;
    for (const car of cars) {
      const pose = ringPose(car);
      projected.set(pose.x, 0.43, pose.z).project(camera);
      const x = left + (projected.x + 1) * width / 2;
      const y = top + (1 - projected.y) * height / 2;
      const distance = Math.hypot(x - clientX, y - clientY);
      if (distance < limit) {
        nearest = car.id;
        limit = distance;
      }
    }
    return nearest;
  }

  return { resize, paint, pickRingCar };
}
