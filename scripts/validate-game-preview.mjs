import assert from 'node:assert/strict';
import { BoxGeometry, Scene } from 'three';
import { gameData } from '../src/data/config/game.js';
import { advanceCrosswalk, makeCrosswalk, requestCrossing, shuttleBlocksStep, shuttlePose } from '../src/game-preview/crosswalk.js';
import { makeSpawnEffect } from '../src/game-preview/district-visuals.js';
import { openGameSave, readProgress } from '../src/game-preview/save.js';
import { advanceShuttleTrial, makeShuttleTrial, parkingBay } from '../src/game-preview/shuttle-trial.js';
import { advanceRamp, advanceRing, brakeOnRing, makeRamp, makeRing, rampGoal, releaseRamp, toggleGapRequest } from '../src/game-preview/traffic-models.js';
import { canOccupy, districtFences, footprints, mapBuildingNear, nearestSite, siteWalkTarget, sites, spawn, walkingRoute } from '../src/game-preview/world.js';

const places = Object.values(sites);
assert.deepEqual(places.flatMap(site => site.area ?? []).sort(), Object.keys(gameData.areas).sort());
assert.deepEqual(places.flatMap(site => site.npc ?? []).map(npc => npc.name).sort(), gameData.npcs.map(npc => npc.name).sort());
assert.deepEqual(places.flatMap(site => site.item ?? []), gameData.collectibles);
assert.equal(districtFences.length, gameData.fences.length);
for (const scale of [2.3, 4, 6.4]) {
  for (const [id, { x, z }] of Object.entries(footprints)) {
    if (id !== 'planter') assert.equal(mapBuildingNear(x, z, scale), id === 'annex' ? 'lab' : id);
  }
  const { x, z } = footprints.contact;
  assert.equal(mapBuildingNear(x, z + 17 / scale, scale), 'contact');
  assert.equal(mapBuildingNear(x, z + 20 / scale, scale), undefined);
  assert.equal(mapBuildingNear(36, 12, scale), undefined);
}
assert.equal(mapBuildingNear(23, -2.9, 2.3), 'gallery');
assert.equal(mapBuildingNear(23, -0.5, 2.3), 'about');
assert.ok(canOccupy(-16.17, 2.5), 'The Music Studio fence should leave the main walkway open');
assert.deepEqual(readProgress(null).position, spawn);
assert.ok(canOccupy(spawn.x, spawn.z));
assert.equal(nearestSite(spawn), null, 'A new player should stand clear of doors and controls');
assert.ok(spawn.z > sites.news.z && spawn.x > sites.news.x && spawn.x < sites.shuttle.x - sites.shuttle.radius);
const spawnEffect = makeSpawnEffect(new Scene(), new BoxGeometry(), 0x9adeba, 0xdac7a0);
spawnEffect.start(spawn, 10);
assert.ok(spawnEffect.active && spawnEffect.paint(spawn, 10, false) > 0);
assert.equal(spawnEffect.paint({ x: spawn.x + 0.1, z: spawn.z }, 10.1, false), 0);
assert.equal(spawnEffect.paint(spawn, 11.2, false), 0);
assert.equal(spawnEffect.active, true);
assert.equal(spawnEffect.paint(spawn, 11.5, false), 0);
assert.equal(spawnEffect.active, false);
spawnEffect.start(spawn, 12);
assert.equal(spawnEffect.paint(spawn, 12, true), 0);
assert.equal(spawnEffect.active, true);
assert.equal(spawnEffect.paint(spawn, 12.1, true, true), 0);
assert.equal(spawnEffect.active, false);

for (const [id, site] of Object.entries(sites)) {
  assert.ok(canOccupy(site.x, site.z), `${id} should have a walkable approach`);
  assert.ok(walkingRoute(spawn, site).length, `${id} should be reachable from Home Base`);
  assert.equal(nearestSite(site), id);
  if (site.npc) {
    const approach = siteWalkTarget(site, spawn);
    assert.ok(Math.hypot(approach.x - site.x, approach.z - site.z) >= 0.8, `${id} needs room for both characters`);
    assert.ok(walkingRoute(spawn, approach).length);
    assert.equal(nearestSite(approach), id);
  }
}
for (const id of ['papers', 'projects', 'news']) {
  assert.equal(nearestSite({ x: sites[id].x, z: 3.5 }), id);
}

const step = 1 / 120;
for (const [from, to] of [[4.48, 6.25], [6.25, 4.48]]) {
  const signal = makeCrosswalk();
  const pedestrian = { x: sites.crossing.x, z: from };
  assert.equal(requestCrossing(signal), true);
  for (let frame = 0; frame < 1200 && signal.phase !== 'walk'; frame++) {
    advanceCrosswalk(signal, pedestrian, step);
  }
  assert.equal(signal.phase, 'walk');
  advanceCrosswalk(signal, pedestrian, step);
  pedestrian.z = to;
  advanceCrosswalk(signal, pedestrian, step);
  assert.equal(signal.cleared, true);
}

const shuttle = makeCrosswalk();
const pedestrian = { x: 8.8, z: 5.22 };
for (let frame = 0; frame < 640; frame++) advanceCrosswalk(shuttle, pedestrian, step);
assert.equal(shuttle.speed, 0);
assert.equal(shuttle.yieldingToPlayer, true);
assert.equal(shuttleBlocksStep(shuttle, pedestrian, shuttlePose(shuttle)), true);
for (let frame = 0; frame < 125; frame++) advanceCrosswalk(shuttle, { x: pedestrian.x, z: 4.25 }, step);
assert.ok(shuttle.speed > 0);
assert.equal(shuttle.yieldingToPlayer, false);

const trial = makeShuttleTrial();
for (let frame = 0; frame < 2400 && trial.phase !== 'passed'; frame++) {
  const approaching = trial.phase === 'approach' || trial.phase === 'yield';
  const brakingDistance = trial.speed ** 2 / 12.8;
  const brake = approaching ? trial.distance >= 0.68
    : trial.distance + brakingDistance >= parkingBay.start + 0.35;
  advanceShuttleTrial(trial, !brake, brake, step);
}
assert.equal(trial.phase, 'passed');

const [standard, smoother] = [false, true].map(smooth => {
  const ring = makeRing(smooth);
  assert.equal(brakeOnRing(ring, 6), true);
  for (let frame = 0; frame < 12 * 40; frame++) advanceRing(ring, 1 / 40);
  assert.ok(ring.reached.has(6));
  return ring.reached.size;
});
assert.ok(standard >= 4 && smoother < standard);

const ramp = makeRamp();
for (let attempt = 1; attempt <= rampGoal; attempt++) {
  toggleGapRequest(ramp);
  assert.equal(releaseRamp(ramp), true);
  for (let frame = 0; frame < 20 * 40 && ramp.merged < attempt; frame++) advanceRamp(ramp, 1 / 40);
  assert.equal(ramp.merged, attempt);
}
assert.equal(ramp.rollingMerges, rampGoal);

const source = JSON.stringify({
  position: { x: sites.news.x, z: sites.news.z, facing: 0 },
  visited: ['papers', 'projects', 'news'],
  collected: ['item-0'],
  completed: ['ramp', 'ring'],
  pin: { site: 'news', task: null },
  records: { ring: { '6:false': standard, '6:true': smoother } },
});
assert.deepEqual(readProgress(source).pin, { site: 'news', task: null });
assert.deepEqual(readProgress(source).collected, ['item-0']);
assert.deepEqual(readProgress(source).position, { x: sites.news.x, z: sites.news.z, facing: 0 });
assert.deepEqual(readProgress(JSON.stringify({ reset: 1 })).position, spawn);
let stored = null;
const storage = () => ({ getItem: () => stored, setItem: (_, value) => { stored = value; } });
const active = openGameSave(storage);
const stale = openGameSave(storage);
assert.equal(active.write(source), 'ready');
assert.equal(stale.write('null'), 'changed');
assert.equal(openGameSave(storage).progress.position.x, sites.news.x);

console.log(`2.5D preview validation passed: ${places.length} locations, Classic content parity, traffic models, and local saves.`);
