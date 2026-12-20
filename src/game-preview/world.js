import { gameData } from '../data/config/game.js';

export const bounds = { left: -31, right: 48, back: -20, front: 20 };
const originalBounds = { left: -19.7, right: 20.6, back: -11.5, front: 13.8 };

export const trafficZones = {
  ring: { x: -20.3, z: 12.7, scale: 0.87, width: 11.2, depth: 8.5 },
  ramp: { x: 36.5, z: -12.1, scale: 0.52, width: 19.6, depth: 6.8 },
  fleet: { x: -22.7, z: -11.15, scale: 1, width: 13.4, depth: 10.2 },
};

export const musicWalkway = [-21.7, 5.8, -17.35, 5.8, 1.45];

export const walkways = [
  [-27, 2.5, 29, 2.5, 2.94],
  [3.2, 2.5, 3.2, -4.8, 1.7], [22.2, 2.5, 22.2, -4.8, 1.5],
  [21, 2.5, 21, 5.725, 1.25], [20.375, 5.1, 24, 5.1, 1.25],
  [27, 2.5, 27, -9.4, 1.5], [26.25, -8.65, 31.9, -8.65, 1.5],
  [-13.15, 2.5, -13.15, 10.35, 1.6], [-15.9, 10.35, -9.825, 10.35, 1.45],
  [-10.55, 9.625, -10.55, 13.525, 1.45], [-11.275, 12.8, -5.8, 12.8, 1.45],
  [-18.8, 2.5, -18.8, 5.8, 1.45],
  musicWalkway, [-13.1, 2.5, -13.1, -9.025, 1.55],
  [-12.325, -8.25, -17.9, -8.25, 1.55],
  [-5.1, 2.5, -5.1, -2.65, 1.4],
  [-3.05, 2.5, -3.05, 0, 1.2],
  [-4.9, 4.42, 1.7, 4.42, 1.45],
];

function location(x, z, name, options) {
  return { x, z, labelX: x, labelY: 1.45, labelZ: z, radius: 1.25, name, ...options };
}

function area(x, z, name, legacyArea, options) {
  return location(x, z, name, { area: legacyArea, icon: gameData.areas[legacyArea].icon, ...options });
}

function character(x, z, name, color, options) {
  return location(x, z, name, { npc: gameData.npcs.find(npc => npc.name === name), color, ...options });
}

const collectiblePositions = [[-8.15, 4.4], [-4.1, -2.65], [11.8, 1.95], [26.65, -5.3], [-13.2, 7.8], [29.2, -9.2]];
const collectibleNames = { xp: 'XP token', achievement: 'Trophy', powerup: 'Speed boost' };

export const sites = {
  home: area(-9.5, 1.05, 'Home Base', 'home-area', { labelY: 3.7, labelZ: -0.25, radius: 3 }),
  pixel: character(-3.05, 0, 'Pixel', 0x657f6c, { labelY: 1.85, radius: 1.65 }),
  lab: area(8.55, 1.15, 'Research Lab', 'research-area', { labelY: 4.25, labelZ: -0.3, radius: 3.05 }),
  ring: location(-15.15, 10.5, 'Ring road', { labelY: 1.62, radius: 1.55 }),
  fleet: location(-17.4, -8.25, 'Fleet coordination', { labelY: 1.62, radius: 1.5 }),
  merge: location(31.2, -8.45, 'Ramp merging', { labelY: 1.62, labelZ: -8.36, radius: 1.55 }),
  crossing: location(7.4, 4.48, 'Pedestrian signal', { radius: 1.26, oppositeCurb: { x: 7.4, z: 6.25 } }),
  shuttle: location(3.85, 6.58, 'Shuttle trial', { labelY: 1.55, labelZ: 6.67, radius: 1.32 }),
  papers: area(-4, 4.75, 'Papers', 'papers-board', { labelY: 1.98, labelZ: 4.21, radius: 1.4 }),
  projects: area(-1.6, 4.75, 'Projects', 'projects-board', { labelY: 1.98, labelZ: 4.21, radius: 1.4 }),
  news: area(0.8, 4.75, 'News', 'news-board', { labelY: 1.98, labelZ: 4.21, radius: 1.4 }),
  gallery: area(22.2, -4.8, 'Photo Gallery', 'gallery-area', { labelY: 3.25, labelZ: -5.6, radius: 2.2 }),
  music: area(-21.7, 5.45, 'Music Studio', 'music-area', { labelY: 3.25, labelZ: 4.52, radius: 2.2 }),
  about: area(24, 5.1, 'About Me', 'about-area', { labelY: 3, labelZ: 4.35, radius: 2.05 }),
  contact: area(-5.8, 12.7, 'Contact Portal', 'contact-area', { labelY: 2.7, labelZ: 11.95, radius: 2.05 }),
  chen: character(5.75, 2.05, 'Dr. Chen', 0x4f82ac, { labelY: 1.56 }),
  maya: character(24.9, -3.65, 'Maya', 0x9d6d9d),
  alex: character(-18, 5.8, 'Alex', 0xba814d),
  luna: character(-5.15, -2.65, 'Luna', 0xb66168, { labelY: 1.63, radius: 1.5 }),
  ...Object.fromEntries(gameData.collectibles.map((item, index) => [
    `item-${index}`, location(...collectiblePositions[index], `Pick up ${collectibleNames[item.type]}`, { item, labelY: 1.05, radius: 0.95 }),
  ])),
};

// The lawn between News and the shuttle course leaves the player room to approach either.
export const spawn = { x: 1.7, z: 7.65, facing: 0.32 };

export const fieldTasks = {
  crossing: { site: 'crossing', name: 'Test the crosswalk', detail: 'Ask for WALK, then cross the stripes while the shuttle waits.' },
  shuttle: { site: 'shuttle', name: 'Drive the test shuttle', detail: 'Yield at the crossing, drive a lap, and park in the marked bay.' },
  ring: { site: 'ring', name: 'Trace a shock wave', detail: 'Brake one car and watch the slowdown travel around the ring.' },
  ramp: { site: 'merge', name: 'Coordinate a merge', detail: 'Get three cars onto the highway.' },
  fleet: { site: 'fleet', name: 'Balance two queues', detail: 'Clear 14 vehicles in 30 seconds, with at least 5 from each lane.' },
};

export function siteApproach(site, player) {
  const alternate = site.oppositeCurb;
  return alternate && Math.hypot(player.x - alternate.x, player.z - alternate.z) < Math.hypot(player.x - site.x, player.z - site.z)
    ? alternate : site;
}

export function siteWalkTarget(site, player) {
  if (!site.npc) return siteApproach(site, player);
  const approach = { x: site.x, z: site.z + 0.9 };
  return canOccupy(approach.x, approach.z) ? approach : site;
}

export const footprints = {
  home: { x: -9.45, z: -2.35, width: 5.5, depth: 3.75, height: 2.45 },
  lab: { x: 8.55, z: -2.55, width: 7.3, depth: 4.35, height: 2.6 },
  annex: { x: 12.6, z: -3.05, width: 1.9, depth: 2.85, height: 1.95 },
  planter: { x: 0.15, z: -0.95, width: 3.15, depth: 1.3, height: 0.43 },
  gallery: { x: 22.2, z: -6.92, width: 4.55, depth: 3.04, height: 2.42 },
  music: { x: -21.7, z: 3.18, width: 4.1, depth: 3.35, height: 2.28 },
  about: { x: 24, z: 3.1, width: 4.1, depth: 2.6, height: 2.1 },
  contact: { x: -5.8, z: 11.08, width: 3.5, depth: 2.15, height: 1.84 },
};

// The expanded SVG uses a uniform scale. Grow small targets in screen pixels,
// choosing the closest visible footprint where two touch regions overlap.
export function mapBuildingNear(x, z, pixelsPerUnit) {
  if (x < bounds.left || x > bounds.right || z < bounds.back || z > bounds.front) return;
  const reach = 18 / pixelsPerUnit;
  let nearest;
  let distance = Infinity;
  for (const [id, building] of Object.entries(footprints)) {
    if (id === 'planter') continue;
    const dx = Math.abs(x - building.x);
    const dz = Math.abs(z - building.z);
    const halfWidth = building.width / 2;
    const halfDepth = building.depth / 2;
    if (dx > Math.max(halfWidth, reach) || dz > Math.max(halfDepth, reach)) continue;
    const gap = Math.hypot(Math.max(0, dx - halfWidth), Math.max(0, dz - halfDepth));
    if (gap < distance) {
      distance = gap;
      nearest = id === 'annex' ? 'lab' : id;
    }
  }
  return nearest;
}

const span = { x: bounds.right - bounds.left, z: bounds.front - bounds.back };
const originalWidth = originalBounds.right - originalBounds.left;
const originalDepth = originalBounds.front - originalBounds.back;
export const districtFences = gameData.fences.map(fence => ({
  x: originalBounds.left + (fence.x + fence.width / 2) / gameData.world.width * originalWidth,
  // Keep the Music Studio fence along the lawn instead of across the main sidewalk.
  z: originalBounds.back + (fence.y + fence.height / 2) / gameData.world.height * originalDepth - (fence.x === 200 ? 2.02 : 0),
  width: fence.width / gameData.world.width * originalWidth,
  depth: fence.height / gameData.world.height * originalDepth,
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
    if (candidate <= site.radius && candidate < distance && clearPath(player, approach)) {
      distance = candidate;
      closest = id;
    }
  }
  return closest;
}
