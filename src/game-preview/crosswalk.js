import { sites } from './world.js';

export const crossing = {
  x: sites.crossing.x,
  north: 4.77,
  south: 5.95,
  halfWidth: 0.61,
};

const track = { left: 4.9, right: 13.64, north: 5.22, south: 7.53 };
const topLength = track.right - track.left;
const endLength = track.south - track.north;
export const shuttleLap = 2 * (topLength + endLength);
export const shuttleStop = crossing.x - track.left - 0.98;
const cruise = 3.15;
export const walkSeconds = 7;

export function crossingCue(state) {
  if (state.phase === 'requested') return { phase: 'requested', seconds: null, label: 'Waiting for WALK' };
  if (state.phase === 'walk') {
    if (state.remaining <= 0) return { phase: 'clear', seconds: 0, label: 'Clear the crossing' };
    const seconds = Math.ceil(state.remaining);
    return { phase: 'walk', seconds, label: `WALK · ${seconds} s` };
  }
  return { phase: 'idle', seconds: null, label: 'Pedestrian signal' };
}

export function makeCrosswalk() {
  return { distance: 0, speed: cruise, phase: 'idle', remaining: 0, approach: null, cleared: false };
}

export function requestCrossing(state) {
  if (state.phase !== 'idle') return false;
  state.phase = 'requested';
  state.approach = null;
  state.cleared = false;
  return true;
}

export function shuttlePose(state) {
  let progress = (state.distance % shuttleLap + shuttleLap) % shuttleLap;
  if (progress <= topLength) return { x: track.left + progress, z: track.north, angle: Math.PI / 2 };
  progress -= topLength;
  if (progress <= endLength) return { x: track.right, z: track.north + progress, angle: 0 };
  progress -= endLength;
  if (progress <= topLength) return { x: track.right - progress, z: track.south, angle: -Math.PI / 2 };
  return { x: track.left, z: track.south - (progress - topLength), angle: Math.PI };
}

export function advanceCrosswalk(state, player, dt, ambient = true) {
  if (state.phase === 'walk') {
    state.remaining = Math.max(0, state.remaining - dt);
    const inStripeWidth = Math.abs(player.x - crossing.x) <= crossing.halfWidth;
    const onApproach = player.z <= crossing.north ? 'north' : player.z >= crossing.south ? 'south' : null;
    const inLane = inStripeWidth && !onApproach;

    if (!inStripeWidth) state.approach = null;
    else if (!state.approach && onApproach && state.remaining > 0) state.approach = onApproach;
    else if (onApproach && state.approach && onApproach !== state.approach) {
      state.cleared = true;
      state.approach = null;
    }

    if (state.remaining > 0 || inLane) return;
    state.phase = 'idle';
    state.speed = 0;
    return;
  }

  if (state.phase === 'idle' && !ambient) return;

  const approachingStop = state.phase === 'requested' && state.distance <= shuttleStop;
  const remaining = approachingStop ? shuttleStop - state.distance : Infinity;
  const targetSpeed = Math.min(cruise, Math.sqrt(6 * remaining));
  state.speed = Math.max(0, Math.min(state.speed + 2.8 * dt, targetSpeed));
  if (approachingStop && remaining <= Math.max(0.018, state.speed * dt)) {
    state.distance = shuttleStop;
    state.speed = 0;
    state.phase = 'walk';
    state.remaining = walkSeconds;
  } else {
    state.distance = (state.distance + state.speed * dt) % shuttleLap;
  }
}
