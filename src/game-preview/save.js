import { canOccupy, fieldTasks, sites, spawn } from './world.js';

export const saveKey = 'website.interactive-25d.v1';

function ids(values, accepts) {
  return Array.isArray(values) ? [...new Set(values.filter(value => typeof value === 'string' && accepts(value)))] : [];
}

function inRange(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function readProgress(source) {
  let saved;
  try {
    saved = JSON.parse(source);
  } catch {
    // A damaged save can be replaced by a new game.
  }
  const visited = ids(saved?.visited, id => sites[id]?.area || sites[id]?.npc);
  const collected = ids(saved?.collected, id => Boolean(sites[id]?.item));
  const completed = ids(saved?.completed, id => Object.hasOwn(fieldTasks, id));
  const pin = saved?.pin;
  const waypoint = typeof pin?.site === 'string' && Object.hasOwn(sites, pin.site) && !sites[pin.site].item
    ? { site: pin.site, task: typeof pin.task === 'string' && Object.hasOwn(fieldTasks, pin.task) && fieldTasks[pin.task].site === pin.site ? pin.task : null }
    : null;
  const position = saved?.position;
  const hasSavedPosition = Number.isFinite(position?.x) && Number.isFinite(position?.z) && canOccupy(position.x, position.z);
  const facing = inRange(position?.facing, -Math.PI, Math.PI) ? position.facing : 0;
  const exploration = saved?.exploration;
  const level = Number.isInteger(exploration?.level) && inRange(exploration.level, 1, 150) ? exploration.level : 1;
  let xpToNextLevel = 100;
  for (let i = 1; i < level; i++) xpToNextLevel = Math.floor(xpToNextLevel * 1.2);
  const xp = Number.isInteger(exploration?.xp) && inRange(exploration.xp, 0, xpToNextLevel - 1) ? exploration.xp : 0;
  const records = saved?.records;
  const rawRing = records?.ring && typeof records.ring === 'object' ? records.ring : {};
  const ring = Object.fromEntries(Object.entries(rawRing).filter(([key, value]) =>
    /^(?:[0-9]|1[0-7]):(?:true|false)$/.test(key) && Number.isInteger(value) && inRange(value, 0, 18)));
  const ramp = records?.ramp;
  return {
    position: hasSavedPosition ? { x: position.x, z: position.z, facing } : { ...spawn },
    hasSavedPosition,
    visited, collected, completed, pin: waypoint,
    exploration: { level, xp, xpToNextLevel, achievements: ids(exploration?.achievements, id => /^[A-Z0-9_]+$/.test(id)) },
    records: {
      ring,
      ramp: Number.isInteger(ramp?.rolling) && inRange(ramp.rolling, 0, 3) && inRange(ramp.wait, 0, 86400)
        ? { rolling: ramp.rolling, wait: ramp.wait } : null,
      fleet: Number.isInteger(records?.fleet) && inRange(records.fleet, 14, 50) ? records.fleet : 0,
      shuttle: inRange(records?.shuttle, 0.1, 86400) ? records.shuttle : null,
    },
  };
}

export function openGameSave(getStorage = () => window.localStorage) {
  let storage;
  let lastRead = null;
  let status = 'ready';
  try {
    storage = getStorage();
    lastRead = storage.getItem(saveKey);
  } catch {
    status = 'unavailable';
  }

  function write(value) {
    if (status !== 'ready') return status;
    try {
      if (storage.getItem(saveKey) !== lastRead) status = 'changed';
      else if (value !== lastRead) {
        storage.setItem(saveKey, value);
        lastRead = value;
      }
    } catch {
      status = 'unavailable';
    }
    return status;
  }

  return {
    progress: readProgress(lastRead),
    get status() { return status; },
    write,
  };
}
