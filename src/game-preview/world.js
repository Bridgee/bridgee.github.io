import { gameData } from '../data/config/game.js';

export const bounds = { left: -19.7, right: 20.6, back: -11.5, front: 13.8 };

export const spawn = { x: -9.7, z: 3.65 };

function location(x, z, name, options) {
  return { x, z, labelX: x, labelY: 1.45, labelZ: z, radius: 1.25, name, ...options };
}

function area(x, z, name, legacyArea, options) {
  return location(x, z, name, { area: legacyArea, icon: gameData.areas[legacyArea].icon, ...options });
}

function character(x, z, name, color, options) {
  return location(x, z, name, { npc: gameData.npcs.find(npc => npc.name === name), color, ...options });
}

const collectiblePositions = [[-12.8, 4.9], [1.8, -7.8], [12.8, 0.2], [16.8, -8.7], [-15.3, 8.4], [2.8, 10.5]];

export const sites = {
  home: area(-9.5, 1.05, 'Home Base', 'home-area', { labelY: 3.7, labelZ: -0.25, radius: 3, number: '01', route: true }),
  pixel: character(-2.35, 2.35, 'Pixel', 0x657f6c, { labelY: 1.85, radius: 2.05, route: true }),
  lab: area(8.55, 1.15, 'Research Lab', 'research-area', { labelY: 4.25, labelZ: -0.3, radius: 3.05, number: '02', route: true }),
  ring: { x: -8.05, z: 5.16, labelX: -8.05, labelY: 1.3, labelZ: 5.95, radius: 1.55, name: 'Ring test pad' },
  fleet: { x: -4.5, z: 0.02, labelX: -4.5, labelY: 1.65, labelZ: -1.5, radius: 1.5, name: 'Signal timing' },
  merge: { x: 11.65, z: 4.38, labelX: 11.65, labelY: 1.58, labelZ: 4.49, radius: 1.42, name: 'Merge pad' },
  crossing: { x: 7.4, z: 4.48, labelX: 7.4, labelY: 2.15, labelZ: 4.52, radius: 1.26, name: 'Pedestrian signal', oppositeCurb: { x: 7.4, z: 6.25 } },
  shuttle: { x: 4.23, z: 6.58, labelX: 4.16, labelY: 1.55, labelZ: 6.65, radius: 1.32, name: 'Shuttle trial' },
  papers: area(1.4, 0.88, 'Papers', 'papers-board', { labelY: 1.98, labelZ: 0.34 }),
  projects: area(3.45, 0.86, 'Projects', 'projects-board', { labelY: 1.98, labelZ: 0.32 }),
  news: area(3.15, -2.7, 'News', 'news-board', { labelY: 1.98, labelZ: -3.24 }),
  gallery: area(16.0, -3.1, 'Photo Gallery', 'gallery-area', { labelY: 3.25, labelZ: -3.9, radius: 2.2 }),
  music: area(-15.3, 7.6, 'Music Studio', 'music-area', { labelY: 3.25, labelZ: 6.55, radius: 2.2 }),
  about: area(16.4, 5.1, 'About Me', 'about-area', { labelY: 3, labelZ: 4.35, radius: 2.05 }),
  contact: area(-4.55, 10.15, 'Contact Portal', 'contact-area', { labelY: 2.7, labelZ: 9.5, radius: 2.05 }),
  chen: character(4.46, -1.15, 'Dr. Chen', 0x4f82ac),
  maya: character(18.65, -3, 'Maya', 0x9d6d9d),
  alex: character(-12.7, 8.45, 'Alex', 0xba814d),
  luna: character(-0.2, -5.5, 'Luna', 0xb66168),
  ...Object.fromEntries(gameData.collectibles.map((item, index) => [
    `item-${index}`, location(...collectiblePositions[index], `Collect ${item.type} item ${index + 1}`, { item, labelY: 1.3, radius: 0.95 }),
  ])),
};

export const fieldTasks = {
  crossing: { site: 'crossing', name: 'Test the crosswalk', detail: 'Ask for WALK, then cross the stripes while the shuttle waits.' },
  shuttle: { site: 'shuttle', name: 'Drive the test shuttle', detail: 'Yield at the crossing, drive a lap, and park in the marked bay.' },
  ring: { site: 'ring', name: 'Trace a shock wave', detail: 'Brake once at the ring pad and watch three following vehicles slow.' },
  ramp: { site: 'merge', name: 'Coordinate a merge', detail: 'Get three ramp vehicles onto the mainline at the merge pad.' },
  fleet: { site: 'fleet', name: 'Balance two queues', detail: 'At Signal timing, meet the 30-second goal for both approaches.' },
};

export function siteApproach(site, player) {
  const alternate = site.oppositeCurb;
  return alternate && Math.hypot(player.x - alternate.x, player.z - alternate.z) < Math.hypot(player.x - site.x, player.z - site.z)
    ? alternate : site;
}

export const footprints = {
  home: { x: -9.45, z: -2.35, width: 5.5, depth: 3.75, height: 2.45 },
  lab: { x: 8.55, z: -2.55, width: 7.3, depth: 4.35, height: 2.6 },
  annex: { x: 12.6, z: -3.05, width: 1.9, depth: 2.85, height: 1.95 },
  planter: { x: 0.15, z: -0.95, width: 3.15, depth: 1.3, height: 0.43 },
  gallery: { x: 16, z: -5.22, width: 4.55, depth: 3.04, height: 2.42 },
  music: { x: -15.3, z: 5.29, width: 4.1, depth: 3.35, height: 2.28 },
  about: { x: 16.4, z: 3.1, width: 4.1, depth: 2.6, height: 2.1 },
  contact: { x: -4.55, z: 8.53, width: 3.5, depth: 2.15, height: 1.84 },
};

const span = { x: bounds.right - bounds.left, z: bounds.front - bounds.back };
export const districtFences = gameData.fences.map(fence => ({
  x: bounds.left + (fence.x + fence.width / 2) / gameData.world.width * span.x,
  z: bounds.back + (fence.y + fence.height / 2) / gameData.world.height * span.z,
  width: fence.width / gameData.world.width * span.x,
  depth: fence.height / gameData.world.height * span.z,
}));
const obstacles = [...Object.values(footprints), ...districtFences];

const playerRadius = 0.22;

export function canOccupy(x, z) {
  return x >= bounds.left && x <= bounds.right && z >= bounds.back && z <= bounds.front
    && obstacles.every(box =>
      Math.abs(x - box.x) >= box.width / 2 + playerRadius
      || Math.abs(z - box.z) >= box.depth / 2 + playerRadius,
    );
}

function crossesObstacle(from, to, obstacle) {
  let enter = 0;
  let exit = 1;
  for (const axis of ['x', 'z']) {
    const halfSize = (axis === 'x' ? obstacle.width : obstacle.depth) / 2 + playerRadius;
    const min = obstacle[axis] - halfSize;
    const max = obstacle[axis] + halfSize;
    const delta = to[axis] - from[axis];
    if (delta === 0) {
      if (from[axis] <= min || from[axis] >= max) return false;
      continue;
    }
    const near = (min - from[axis]) / delta;
    const far = (max - from[axis]) / delta;
    enter = Math.max(enter, Math.min(near, far));
    exit = Math.min(exit, Math.max(near, far));
    if (enter >= exit) return false;
  }
  return true;
}

function clearPath(from, to) {
  return canOccupy(to.x, to.z) && obstacles.every(obstacle => !crossesObstacle(from, to, obstacle));
}

function smoothRoute(from, points) {
  const route = [];
  let anchor = from;
  for (let next = 0; next < points.length;) {
    const visible = points.findLastIndex((point, index) => index >= next && clearPath(anchor, point));
    const index = Math.max(next, visible);
    anchor = points[index];
    route.push(anchor);
    next = index + 1;
  }
  return route;
}

export function walkingRoute(from, to) {
  if (!canOccupy(to.x, to.z)) return [];
  if (clearPath(from, to)) return [to];
  const columns = Math.ceil(span.x);
  const rows = Math.ceil(span.z);
  const point = cell => ({ x: bounds.left + cell % columns + 0.5, z: bounds.back + Math.floor(cell / columns) + 0.5 });
  const startX = Math.min(columns - 1, Math.floor(from.x - bounds.left));
  const startZ = Math.min(rows - 1, Math.floor(from.z - bounds.back));
  const queue = [];
  const parent = new Map();
  for (let z = Math.max(0, startZ - 1); z <= Math.min(rows - 1, startZ + 1); z++) {
    for (let x = Math.max(0, startX - 1); x <= Math.min(columns - 1, startX + 1); x++) {
      const cell = z * columns + x;
      if (clearPath(from, point(cell))) {
        parent.set(cell, null);
        queue.push(cell);
      }
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    const origin = point(cell);
    if (Math.hypot(to.x - origin.x, to.z - origin.z) < 2 && clearPath(origin, to)) {
      const route = [to];
      for (let start = cell; start !== null; start = parent.get(start)) route.push(point(start));
      return smoothRoute(from, route.reverse());
    }
    const column = cell % columns;
    const neighbors = [cell - columns, cell + columns];
    if (column > 0) neighbors.push(cell - 1);
    if (column < columns - 1) neighbors.push(cell + 1);
    for (const candidate of neighbors) {
      if (candidate < 0 || candidate >= rows * columns || parent.has(candidate) || !clearPath(origin, point(candidate))) continue;
      parent.set(candidate, cell);
      queue.push(candidate);
    }
  }
  return [];
}

export function followWalkingRoute(player, walk, distance) {
  const { x, z } = player;
  while (distance > 0 && walk.next < walk.points.length) {
    const target = walk.points[walk.next];
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const remaining = Math.hypot(dx, dz);
    if (remaining <= distance) {
      player.x = target.x;
      player.z = target.z;
      walk.next++;
      distance -= remaining;
    } else {
      player.x += dx * distance / remaining;
      player.z += dz * distance / remaining;
      distance = 0;
    }
    if (remaining > 0) player.facing = Math.atan2(dx, dz);
  }
  return player.x !== x || player.z !== z;
}

export function movePlayer(player, inputX, inputZ, elapsed, speed = 5.1) {
  const magnitude = Math.hypot(inputX, inputZ);
  if (!magnitude) return false;

  const step = speed * elapsed / magnitude;
  const nextX = player.x + inputX * step;
  const nextZ = player.z + inputZ * step;
  const startX = player.x;
  const startZ = player.z;

  if (canOccupy(nextX, player.z)) player.x = nextX;
  if (canOccupy(player.x, nextZ)) player.z = nextZ;
  player.facing = Math.atan2(inputX, inputZ);

  return player.x !== startX || player.z !== startZ;
}

export function nearestSite(player, collected) {
  let closest = null;
  let distance = Infinity;
  for (const [id, site] of Object.entries(sites)) {
    if (collected?.has(id)) continue;
    const approach = siteApproach(site, player);
    const candidate = Math.hypot(player.x - approach.x, player.z - approach.z);
    if (candidate <= site.radius && candidate < distance) {
      distance = candidate;
      closest = id;
    }
  }
  return closest;
}
