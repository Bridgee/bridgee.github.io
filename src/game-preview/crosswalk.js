import { sites } from './world.js';

export const crossing = {
  x: sites.crossing.x,
  north: 4.77,
  south: 5.95,
  halfWidth: 0.61,
};
export const crossingPoles = [{ x: crossing.x + 1.25, z: 4.36 }, { x: crossing.x - 0.77, z: 6.19 }];

const track = { left: 4.9, right: 13.64, north: 5.22, south: 7.53 };
const topLength = track.right - track.left;
const endLength = track.south - track.north;
export const shuttleLap = 2 * (topLength + endLength);
export const shuttleStop = crossing.x - track.left - 0.98;
const cruise = 3.15;
const yieldGap = 0.91;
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
  return { distance: 0, speed: cruise, phase: 'idle', remaining: 0, approach: null, cleared: false, yieldingToPlayer: false };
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

function approachToPlayer(state, player) {
  const { x, z } = player;
  const lanes = [
    [z - track.north, x - track.left, topLength, 0],
    [x - track.right, z - track.north, endLength, topLength],
    [z - track.south, track.right - x, topLength, topLength + endLength],
    [x - track.left, track.south - z, endLength, 2 * topLength + endLength],
  ];
  let remaining = Infinity;
  for (const [across, along, length, start] of lanes) {
    if (Math.abs(across) > 0.61 || along < -0.15 || along > length + 0.15) continue;
    const position = start + Math.max(0, Math.min(length, along));
    const delta = position - state.distance;
    const forward = delta >= -0.12 ? Math.max(0, delta) : delta + shuttleLap;
    if (forward <= 3.6) remaining = Math.min(remaining, Math.max(0, forward - yieldGap));
  }
  return remaining;
}

export function shuttleBlocksStep(state, before, after) {
  const { x, z, angle } = shuttlePose(state);
  const alongX = Math.sin(angle);
  const alongZ = Math.cos(angle);
  const overlap = point => Math.max(
    Math.abs((point.x - x) * alongX + (point.z - z) * alongZ) / 0.61,
    Math.abs((point.x - x) * alongZ - (point.z - z) * alongX) / 0.48,
  );
  const clearance = overlap(after);
  return clearance < 1 && clearance < overlap(before);
}

export function advanceCrosswalk(state, player, dt, ambient = true) {
  if (state.phase === 'walk') {
    state.yieldingToPlayer = false;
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
  const signalDistance = approachingStop ? shuttleStop - state.distance : Infinity;
  const playerDistance = approachToPlayer(state, player);
  const remaining = Math.min(signalDistance, playerDistance);
  state.yieldingToPlayer = playerDistance < signalDistance;
  const targetSpeed = Math.min(cruise, Math.sqrt(6 * remaining));
  state.speed = Math.max(0, Math.min(state.speed + 2.8 * dt, targetSpeed));
  if (remaining <= Math.max(0.018, state.speed * dt)) {
    state.distance = (state.distance + remaining) % shuttleLap;
    state.speed = 0;
    if (!state.yieldingToPlayer) {
      state.distance = shuttleStop;
      state.phase = 'walk';
      state.remaining = walkSeconds;
    }
  } else {
    state.distance = (state.distance + state.speed * dt) % shuttleLap;
  }
}
