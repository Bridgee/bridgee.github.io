// Distances and speeds are scenario parameters. These demonstrations are illustrative.
const ringLength = 240;
const ringCount = 18;
const carLength = 4;
const desiredSpeed = 15;
const timeHeadway = 1.45;
const minimumGap = 1.4;
const ringSpacing = ringLength / ringCount;
const nominalGap = ringSpacing - carLength;
const wrap = distance => (distance % ringLength + ringLength) % ringLength;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function followingAcceleration(speed, leaderSpeed, gap) {
  const acceleration = 1.25;
  const comfortableBraking = 1.6;
  const approach = speed * (speed - leaderSpeed) / (2 * Math.sqrt(acceleration * comfortableBraking));
  const desiredGap = minimumGap + Math.max(0, speed * timeHeadway + approach);
  return acceleration * (1 - (speed / desiredSpeed) ** 4 - (desiredGap / gap) ** 2);
}

function equilibriumSpeed() {
  let low = 0;
  let high = desiredSpeed;
  for (let i = 0; i < 25; i++) {
    const speed = (low + high) / 2;
    if (followingAcceleration(speed, speed, nominalGap) > 0) low = speed;
    else high = speed;
  }
  return (low + high) / 2;
}

const steadySpeed = equilibriumSpeed();

export function makeRing(smooth = false) {
  return {
    smooth,
    elapsed: 0,
    brakeUntil: 0,
    brakedCar: 0,
    triggered: false,
    assistUntil: 0,
    cars: Array.from({ length: ringCount }, (_, id) => ({
      id,
      position: id * ringSpacing,
      speed: steadySpeed,
    })),
    nextSpeeds: new Float64Array(ringCount),
    reached: new Set(),
  };
}

export function brakeOnRing(model, id = 0) {
  if (model.triggered) return false;
  model.triggered = true;
  model.brakedCar = id;
  model.brakeUntil = model.elapsed + 1.65;
  return true;
}

export function assistRing(model) {
  if (!model.triggered || model.assistUntil > 0) return false;
  model.assistUntil = model.elapsed + 4;
  return true;
}

export function advanceRing(model, dt) {
  const { cars, nextSpeeds } = model;
  const braking = model.elapsed < model.brakeUntil;
  const assist = model.elapsed < model.assistUntil;
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    const leader = cars[(i + 1) % cars.length];
    const second = cars[(i + 2) % cars.length];
    const gap = Math.max(0.25, wrap(leader.position - car.position) - carLength);
    let rate = followingAcceleration(car.speed, leader.speed, gap);
    if (model.smooth || assist) {
      // The second leader provides an early preview of the disturbance.
      rate += (assist ? 0.52 : 0.3) * (second.speed - car.speed);
    }
    if (braking && i === model.brakedCar) rate = Math.min(rate, -3.65);
    const safeDistance = Math.max(0, gap - 0.35);
    nextSpeeds[i] = Math.min(Math.max(0, car.speed + clamp(rate, -5, 2) * dt), safeDistance / dt);
  }
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    car.speed = nextSpeeds[i];
    car.position = wrap(car.position + car.speed * dt);
    if (model.triggered && car.speed < steadySpeed * 0.76) model.reached.add(car.id);
  }
  model.elapsed += dt;
}

export function ringQueues(model) {
  let slow = 0;
  let totalSpeed = 0;
  for (const car of model.cars) {
    if (car.speed < steadySpeed * 0.76) slow++;
    totalSpeed += car.speed;
  }
  return { slow, meanSpeed: (totalSpeed / model.cars.length) * 3.6, reached: model.reached.size };
}

export function ringPose(car) {
  const angle = (car.position / ringLength) * Math.PI * 2;
  const radius = 5.05;
  return {
    x: radius * Math.cos(angle),
    z: radius * Math.sin(angle),
    angle: -angle,
    slow: car.speed < steadySpeed * 0.76,
  };
}

export const mergePoint = 1.4;
const yieldLine = mergePoint - 3.1;
const cruise = 3.45;
const vehicleSpacing = 1.43;
const releaseTimes = [1.14, 1.24, 1.26, 1.45, 1.98];
const rampRun = 3.3;
export const rampGoal = 3;

export function makeRamp() {
  return {
    elapsed: 0,
    mainline: [11.5, 6.8, 2.15, -2.1, -6.18, -10.35].map((x, id) => ({ x, id })),
    nextId: 6,
    nextArrival: 1.26,
    arrivalIndex: 0,
    launched: 0,
    merged: 0,
    rollingMerges: 0,
    waiting: 0,
    requestUntil: 0,
    yielding: null,
    ramp: null,
  };
}

export function releaseRamp(model) {
  if (model.ramp || model.launched >= rampGoal) return false;
  model.launched++;
  model.ramp = { progress: 0, held: 0 };
  return true;
}

export function toggleGapRequest(model) {
  if (model.requestUntil > model.elapsed) {
    model.requestUntil = 0;
    model.yielding = null;
  } else if (model.merged < rampGoal) {
    model.requestUntil = model.elapsed + 7.5;
  }
}

export function rampGap(model) {
  let front = Infinity;
  let rear = Infinity;
  for (const car of model.mainline) {
    if (car.x >= mergePoint) front = Math.min(front, car.x - mergePoint);
    else rear = Math.min(rear, mergePoint - car.x);
  }
  return { front, rear, open: front >= 1.65 && rear >= 2.6 };
}

export function advanceRamp(model, dt) {
  model.elapsed += dt;
  if (model.elapsed >= model.nextArrival && (model.mainline.at(-1)?.x ?? Infinity) >= -15 + vehicleSpacing) {
    model.mainline.push({ x: -15, id: model.nextId++ });
    model.nextArrival = model.elapsed + releaseTimes[model.arrivalIndex++ % releaseTimes.length];
  }

  if (model.elapsed >= model.requestUntil) model.yielding = null;
  else if (model.yielding === null) {
    model.yielding = model.mainline.find(car => car.x <= yieldLine - 0.5 && car.x >= yieldLine - 11)?.id ?? null;
  }

  let leader = Infinity;
  for (const car of model.mainline) {
    const limit = car.id === model.yielding ? yieldLine : Infinity;
    const speed = car.id === model.yielding ? cruise * 0.55 : cruise;
    car.x = Math.max(car.x, Math.min(car.x + speed * dt, leader - vehicleSpacing, limit));
    leader = car.x;
  }
  if (model.mainline[0]?.x > 17) model.mainline.shift();

  const ramp = model.ramp;
  if (!ramp) return;
  if (ramp.progress < 1) ramp.progress = Math.min(1, ramp.progress + dt / rampRun);
  if (ramp.progress < 1) return;
  if (!rampGap(model).open) {
    model.waiting += dt;
    ramp.held += dt;
    return;
  }

  model.mainline.push({ x: mergePoint, id: model.nextId++, merged: true });
  model.mainline.sort((a, b) => b.x - a.x);
  model.merged++;
  if (ramp.held === 0) model.rollingMerges++;
  model.ramp = null;
  model.yielding = null;
  model.requestUntil = 0;
}

export function rampPose(progress) {
  const x = -10 + 11.4 * progress;
  const z = 4.55 * (1 - progress) ** 2;
  const tangentZ = -9.1 * (1 - progress);
  return { x, z, angle: Math.atan2(11.4, tangentZ) };
}
