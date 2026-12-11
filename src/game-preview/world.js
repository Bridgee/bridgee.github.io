export const bounds = { left: -14.4, right: 14.4, back: -7.4, front: 8.65 };

export const spawn = { x: -9.7, z: 3.65 };

export const sites = {
  home: { x: -9.5, z: 1.05, labelX: -9.5, labelY: 3.7, labelZ: -0.25, radius: 3, name: 'Home Base' },
  pixel: { x: -2.35, z: 2.35, labelX: -2.35, labelY: 1.85, labelZ: 2.35, radius: 2.05, name: 'Pixel' },
  lab: { x: 8.55, z: 1.15, labelX: 8.55, labelY: 4.25, labelZ: -0.3, radius: 3.05, name: 'Research Lab' },
};

export const footprints = {
  home: { x: -9.45, z: -2.35, width: 5.5, depth: 3.75 },
  lab: { x: 8.55, z: -2.55, width: 7.3, depth: 4.35 },
  annex: { x: 12.6, z: -3.05, width: 1.9, depth: 2.85 },
  planter: { x: 0.15, z: -0.95, width: 3.15, depth: 1.3 },
};

const playerRadius = 0.22;

function canOccupy(x, z) {
  return x >= bounds.left && x <= bounds.right && z >= bounds.back && z <= bounds.front
    && Object.values(footprints).every(box =>
      Math.abs(x - box.x) >= box.width / 2 + playerRadius
      || Math.abs(z - box.z) >= box.depth / 2 + playerRadius,
    );
}

export function movePlayer(player, inputX, inputZ, elapsed) {
  const magnitude = Math.hypot(inputX, inputZ);
  if (!magnitude) return false;

  const speed = 5.1;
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

export function nearestSite(player) {
  let closest = null;
  let distance = Infinity;
  for (const [id, site] of Object.entries(sites)) {
    const candidate = Math.hypot(player.x - site.x, player.z - site.z);
    if (candidate <= site.radius && candidate < distance) {
      distance = candidate;
      closest = id;
    }
  }
  return closest;
}
