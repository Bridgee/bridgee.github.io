import {
  BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, RingGeometry,
} from 'three';
import { makeRamp, makeRing, mergePoint, rampGap, rampPose, ringPose } from './traffic-models.js';
import { trafficZones } from './world.js';

const asphalt = 0x273d42;
const apron = 0x637969;
const cream = 0xc4c6a3;
const amber = 0xf4b96d;
const mint = 0x9be3b4;
const teal = 0x65aeb2;
const coral = 0xf29078;

function roadStrip(scene, points, width) {
  const sides = points.map((point, i) => {
    const previous = points[Math.max(0, i - 1)];
    const next = points[Math.min(i + 1, points.length - 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const scale = width / (2 * Math.hypot(dx, dz));
    return [[point.x - dz * scale, 0.094, point.z + dx * scale], [point.x + dz * scale, 0.094, point.z - dx * scale]];
  });
  const vertices = [];
  for (let i = 1; i < sides.length; i++) {
    const [a, b] = sides[i - 1];
    const [c, d] = sides[i];
    vertices.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  const surface = new Mesh(geometry, new MeshBasicMaterial({ color: asphalt }));
  scene.add(surface);
}

function locate(zone, pose) {
  return { x: zone.x + pose.x * zone.scale, z: zone.z + pose.z * zone.scale, angle: pose.angle };
}

export function buildWorldTraffic(scene, cube, tile, box) {
  const { ring, ramp, fleet } = trafficZones;
  const ringRadius = 5.05 * ring.scale;
  const ringSurface = new Mesh(new RingGeometry(ringRadius - 0.55, ringRadius + 0.57, 56), new MeshBasicMaterial({ color: asphalt }));
  ringSurface.position.set(ring.x, 0.097, ring.z);
  ringSurface.rotation.x = -Math.PI / 2;
  scene.add(ringSurface);
  tile(apron, ring.x, ring.z, 10.7, 10.55, 0.064);
  tile(0x4a6858, ring.x, ring.z, 4.3, 4.3, 0.07);
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    for (const edge of [-0.48, 0.51]) {
      tile(cream, ring.x + Math.cos(angle) * (ringRadius + edge), ring.z + Math.sin(angle) * (ringRadius + edge), 0.11, 0.11, 0.109);
    }
  }
  for (const offset of [-1.15, 0, 1.15]) {
    tile(0x91a88c, ring.x + offset, ring.z, 0.45, 0.17, 0.085);
    tile(0x91a88c, ring.x, ring.z + offset, 0.17, 0.45, 0.085);
  }

  tile(apron, ramp.x, ramp.z + 0.9, 17.4, 5.5, 0.061);
  tile(asphalt, ramp.x + 0.5, ramp.z, 16.7, 1.56, 0.086);
  tile(cream, ramp.x + 0.5, ramp.z - 0.79, 16.45, 0.075, 0.101);
  tile(cream, ramp.x - 4.5, ramp.z + 0.76, 6.4, 0.075, 0.101);
  tile(cream, ramp.x + 6.2, ramp.z + 0.76, 4.95, 0.075, 0.101);
  roadStrip(scene, Array.from({ length: 18 }, (_, i) => locate(ramp, rampPose(i / 17))), 0.92);
  for (let offset = -7.7; offset <= 8.9; offset += 0.84) {
    tile(cream, ramp.x + offset, ramp.z - 0.69, 0.49, 0.058, 0.103);
  }
  for (const progress of [0.03, 0.14, 0.27, 0.42, 0.58]) {
    const position = locate(ramp, rampPose(progress));
    tile(cream, position.x, position.z + 0.38, 0.22, 0.075, 0.108);
  }
  const mergeX = ramp.x + mergePoint * ramp.scale;
  const controls = {
    gap: { labelX: mergeX + 0.65, labelY: 1.00, labelZ: ramp.z + 3.2 },
  };
  const gapMark = new Mesh(cube, new MeshBasicMaterial({ color: mint }));
  gapMark.position.set(mergeX, 0.111, ramp.z + 0.48);
  gapMark.scale.set(2.18, 0.021, 0.085);
  scene.add(gapMark);
  const mergeLamp = new Mesh(cube, new MeshBasicMaterial({ color: amber }));
  box(0x26363b, mergeX, 0.38, ramp.z + 1.18, 0.13, 0.73, 0.14);
  mergeLamp.position.set(mergeX, 0.79, ramp.z + 1.18);
  mergeLamp.scale.setScalar(0.24);
  scene.add(mergeLamp);

  tile(apron, fleet.x, fleet.z, 12.8, 10.65, 0.054);
  tile(asphalt, fleet.x, fleet.z, 12.2, 1.7, 0.088);
  tile(asphalt, fleet.x, fleet.z, 1.7, 10.2, 0.091);
  for (const edge of [-0.73, 0.73]) {
    for (const offset of [-5.5, -4.6, -3.7, -2.8, -1.9, 1.9, 2.8, 3.7, 4.6, 5.5]) {
      tile(cream, fleet.x + offset, fleet.z + edge, 0.46, 0.056, 0.104);
      if (Math.abs(offset) < 5) tile(cream, fleet.x + edge, fleet.z + offset, 0.056, 0.46, 0.104);
    }
  }
  tile(cream, fleet.x - 1.02, fleet.z, 0.09, 1.41, 0.106);
  tile(cream, fleet.x, fleet.z - 1.02, 1.41, 0.09, 0.106);
  const fleetSignals = Object.fromEntries([['a', -1.25, 1.04], ['b', 1.05, -1.27]].map(([lane, dx, dz]) => {
    const x = fleet.x + dx;
    const z = fleet.z + dz;
    controls[`lane-${lane}`] = { labelX: x + (lane === 'a' ? -0.46 : 0.48), labelY: 1.88, labelZ: z };
    box(0x26363b, x, 0.67, z, 0.15, 1.27, 0.15);
    box(lane === 'a' ? teal : amber, x, 0.42, z + 0.021, 0.25, 0.24, 0.16);
    const lamp = new Mesh(cube, new MeshBasicMaterial());
    lamp.position.set(x, 1.30, z);
    lamp.scale.set(0.37, 0.30, 0.30);
    scene.add(lamp);
    return [lane, lamp];
  }));

  const models = {
    ring: makeRing(), ramp: makeRamp(), fleet: { phase: 'a', waiting: { a: 4, b: 2 }, moving: [], now: 0 },
  };
  const bodies = new InstancedMesh(cube, new MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }), 64);
  const roofs = new InstancedMesh(cube, new MeshStandardMaterial({ color: 0x263b42 }), 64);
  const lights = new InstancedMesh(cube, new MeshBasicMaterial({ color: 0xffffff }), 64);
  for (const mesh of [bodies, roofs, lights]) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const transform = new Object3D();
  const tint = new Color();
  let count = 0;
  let dirty = true;

  function car({ x, z, angle }, color, lamp = 0xf4e0a9) {
    transform.rotation.y = angle;
    transform.position.set(x, 0.206, z);
    transform.scale.set(0.38, 0.23, 0.66);
    transform.updateMatrix();
    bodies.setMatrixAt(count, transform.matrix);
    bodies.setColorAt(count, tint.setHex(color));
    transform.position.y = 0.355;
    transform.scale.set(0.28, 0.112, 0.32);
    transform.updateMatrix();
    roofs.setMatrixAt(count, transform.matrix);
    transform.position.set(x + Math.sin(angle) * 0.322, 0.231, z + Math.cos(angle) * 0.322);
    transform.scale.set(0.25, 0.044, 0.023);
    transform.updateMatrix();
    lights.setMatrixAt(count, transform.matrix);
    lights.setColorAt(count++, tint.setHex(lamp));
  }

  function fleetCar(lane, position) {
    if (lane === 'a') car({ x: fleet.x + position, z: fleet.z, angle: Math.PI / 2 }, teal);
    else car({ x: fleet.x, z: fleet.z + position, angle: 0 }, amber);
  }

  function paint() {
    if (!dirty) return;
    dirty = false;
    count = 0;
    for (const entry of models.ring.cars) {
      const pose = ringPose(entry);
      const braking = models.ring.brakedCar === entry.id && models.ring.elapsed < models.ring.brakeUntil;
      car(locate(ring, pose), braking ? coral : pose.slow ? amber : entry.id % 3 === 0 ? teal : 0x91aa9f, braking ? coral : undefined);
    }
    for (const entry of models.ramp.mainline) {
      car(locate(ramp, { x: entry.x, z: 0, angle: Math.PI / 2 }), entry.merged ? teal : entry.id === models.ramp.yielding ? amber : 0xadb3a2);
    }
    const approach = rampPose(models.ramp.ramp?.progress ?? 0);
    if (models.ramp.ramp || models.ramp.launched < 3) car(locate(ramp, approach), teal);
    const gap = rampGap(models.ramp).open;
    gapMark.material.color.setHex(gap ? mint : 0x86705b);
    mergeLamp.material.color.setHex(gap ? mint : amber);
    for (const lane of ['a', 'b']) {
      fleetSignals[lane].material.color.setHex(models.fleet.phase === lane ? mint : coral);
      for (let i = 0; i < Math.min(5, models.fleet.waiting[lane]); i++) fleetCar(lane, -1.43 - 0.79 * i);
    }
    for (const { lane, started } of models.fleet.moving) {
      fleetCar(lane, -1.35 + 6.42 * Math.min(1, (models.fleet.now - started) / 690));
    }
    for (const mesh of [bodies, roofs, lights]) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    paint,
    controls,
    setModel(mode, model) {
      models[mode] = model;
      dirty = true;
    },
    ringCars() {
      return models.ring.cars.map(car => ({ id: car.id, ...locate(ring, ringPose(car)) }));
    },
  };
}
