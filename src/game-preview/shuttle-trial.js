import { shuttleLap, shuttleStop } from './crosswalk.js';

const start = -1.2;
const brakeRate = 6.4;
export const yieldSeconds = 2.2;
export const yieldStart = shuttleStop - 1.03;
export const parkingBay = { start: shuttleLap - 1.78, end: shuttleLap - 0.62 };

export function makeShuttleTrial() {
  return { distance: start, speed: 0, phase: 'approach', remaining: yieldSeconds, braking: false, elapsed: 0 };
}

export function advanceShuttleTrial(trial, accelerate, brake, dt) {
  const maxSpeed = trial.phase === 'approach' || trial.phase === 'yield' ? 2.8 : 5.4;
  const acceleration = brake ? -brakeRate : accelerate ? 3.45 : -0.85;
  trial.braking = brake;
  trial.speed = Math.min(maxSpeed, Math.max(0, trial.speed + acceleration * dt));
  trial.distance += trial.speed * dt;

  if (trial.phase === 'approach' || trial.phase === 'yield') {
    if (trial.distance > shuttleStop) {
      trial.phase = 'missed-signal';
    } else if (trial.distance >= yieldStart && trial.speed === 0 && (brake || trial.phase === 'yield')) {
      trial.phase = 'yield';
      trial.remaining = Math.max(0, trial.remaining - dt);
      if (trial.remaining === 0) trial.phase = 'lap';
    } else {
      trial.phase = 'approach';
      trial.remaining = yieldSeconds;
    }
  } else if (trial.distance > parkingBay.end) {
    trial.phase = 'missed-bay';
  } else if (trial.distance >= parkingBay.start && trial.speed === 0) {
    trial.phase = 'passed';
  } else if (trial.distance >= parkingBay.start - 2.08) {
    trial.phase = 'park';
  }
}
