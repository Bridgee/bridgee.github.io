import {
  Box3, BoxGeometry, CircleGeometry, Color, ConeGeometry, DirectionalLight, Fog, Group,
  HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, OrthographicCamera, Plane, Raycaster, RingGeometry, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { bounds, districtFences, footprints, musicWalkway, sites, trafficZones, walkways } from './world.js';
import { crossing, crossingCue, shuttlePose, shuttleStop, walkSeconds } from './crosswalk.js';
import { drawPixels, makeCrossingScreens, makeGroundTrail, makeSpawnEffect, stationGlyphs } from './district-visuals.js';
import { parkingBay, yieldSeconds, yieldStart } from './shuttle-trial.js';
import { buildWorldTraffic } from './world-traffic.js';

const colors = {
  sky: 0x122331, soil: 0x293e45, grass: 0x416954, paleGrass: 0x61815d,
  darkGrass: 0x365442, pavement: 0x9b9a80, lightTile: 0xb1ab8d,
  moss: 0x71806a, stone: 0x586869, darkStone: 0x303c47, curb: 0x8e9b83,
  amber: 0xf6be68, cream: 0xdac7a0, brick: 0xa75c47, trim: 0x413d45,
  teal: 0x426a71, darkTeal: 0x284451, glass: 0x67a7ae, mint: 0x9adeba,
  asphalt: 0x44515a, white: 0xc8d5bb, black: 0x212d39,
};

export function createScene(canvas, view, reducedMotion) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  const scene = new Scene();
  scene.background = new Color(colors.sky);
  scene.fog = new Fog(colors.sky, 33, 81);

  const fill = new HemisphereLight(0xd7e9f5, 0x635146, 2.05);
  const sunlight = new DirectionalLight(0xffd6a3, 2.25);
  sunlight.position.set(-8, 14, 4);
  scene.add(fill, sunlight);

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 95);
  const materials = new Map();
  const batches = new Map();
  const cube = new BoxGeometry(1, 1, 1);
  const silhouette = new CircleGeometry(1, 24);
  const canopy = new ConeGeometry(1, 1, 6);
  const shadowMaterial = new MeshBasicMaterial({
    color: 0x18252a, opacity: 0.2, transparent: true, depthWrite: false,
  });
  const projectPoint = new Vector3();
  const focus = new Vector3();
  const picker = new Raycaster();
  const pickCoordinates = new Vector2();
  const pickedGround = new Vector3();
  const pickedObject = new Vector3();
  const walkPlane = new Plane(new Vector3(0, 1, 0), -0.079);
  const pickObjects = [];
  let width = 1;
  let height = 1;
  let experiment = null;

  function pickBox(site, x, y, z, w, h, d) {
    pickObjects.push({ site, bounds: new Box3(
      new Vector3(x - w / 2, y - h / 2, z - d / 2),
      new Vector3(x + w / 2, y + h / 2, z + d / 2),
    ) });
  }

  for (const [id, { x, z, width: w, depth: d, height: h }] of Object.entries(footprints)) {
    if (id === 'planter') pickBox(null, x, h / 2, z, w, h, d);
    else pickBox(id === 'annex' ? 'lab' : id, x, h / 2, z, w + 0.32, h + 0.36, d + 0.32);
  }
  for (const { x, z, width: w, depth: d } of districtFences) pickBox(null, x, 0.28, z, w, 0.56, d);

  const palette = (color, glow = false) => {
    const key = `${color}:${glow}`;
    if (!materials.has(key)) {
      materials.set(key, new MeshStandardMaterial({
        color,
        roughness: 0.9,
        ...(glow ? { emissive: color, emissiveIntensity: 0.38 } : {}),
      }));
    }
    return materials.get(key);
  };

  function box(color, x, y, z, w, h, d, glow = false) {
    const material = palette(color, glow);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push([x, y, z, w, h, d]);
  }

  function shadow(parent, x, y, z, w, d) {
    const shape = new Mesh(silhouette, shadowMaterial);
    shape.position.set(x, y, z);
    shape.rotation.x = -Math.PI / 2;
    shape.scale.set(w, d, 1);
    parent.add(shape);
    return shape;
  }

  function tile(color, x, z, w, d, height = 0.04) {
    box(color, x, height / 2, z, w, height, d);
  }

  function paving(x, z, width, depth) {
    tile(colors.moss, x, z, width + 0.4, depth + 0.4, 0.059);
    tile(colors.pavement, x, z, width + 0.06, depth + 0.06, 0.074);
  }

  function signGlyph(id, color, x, y, z, pixelSize) {
    drawPixels(stationGlyphs[id], (col, row) => {
      box(color, x + (col - 2) * pixelSize, y + (2 - row) * pixelSize, z, pixelSize, pixelSize, 0.023, true);
    });
  }

  tile(colors.soil, 0, 0, 320, 320, 0.005);
  const groundWidth = bounds.right - bounds.left + 0.85;
  const groundDepth = bounds.front - bounds.back + 0.85;
  const groundX = (bounds.right + bounds.left) / 2;
  const groundZ = (bounds.front + bounds.back) / 2;
  box(colors.darkStone, groundX, -0.34, groundZ, groundWidth + 0.4, 0.68, groundDepth + 0.4);
  tile(colors.grass, groundX, groundZ, groundWidth, groundDepth, 0.032);
  for (const [x, z, w, d] of [[-10, -5.8, 8, 3], [0, -4.9, 7, 5], [11, -6.5, 6, 2], [-9, 6, 8, 3.1]]) {
    tile(colors.darkGrass, x, z, w, d, 0.038);
  }

  // Use the same paths as the district map.
  for (const [fromX, fromZ, toX, toZ, pathWidth] of walkways) {
    const x = (fromX + toX) / 2;
    const z = (fromZ + toZ) / 2;
    const width = Math.abs(toX - fromX) || pathWidth;
    const depth = Math.abs(toZ - fromZ) || pathWidth;
    paving(x, z, width, depth);
  }
  for (let x = -25.8; x < 28.35; x += 1.12) {
    tile(colors.lightTile, x, 3.47, 1.06, 0.34, 0.081);
    tile(colors.lightTile, x, 1.52, 1.06, 0.31, 0.081);
  }
  for (const { x, z, width, depth } of [footprints.home, footprints.lab]) {
    tile(colors.lightTile, x, z + depth / 2 + 0.65, width + 0.95, 1.35, 0.095);
    shadow(scene, x + 0.28, 0.098, z + 0.24, width * 0.65, depth * 0.65);
  }
  tile(colors.pavement, -5, -2.8, 3.45, 2.3, 0.076);
  for (const x of [-5.99, -4.03]) box(colors.trim, x, 0.16, -3.7, 0.16, 0.25, 0.42);
  box(colors.stone, -5.01, 0.35, -3.7, 2.13, 0.14, 0.50);
  tile(colors.asphalt, 9.25, 6.36, 10, 3.78, 0.064);
  tile(colors.teal, 9.25, 6.36, 5.95, 1.84, 0.07);
  for (let x = 4.65; x < 14.2; x += 0.55) {
    tile(colors.cream, x, 4.58, 0.31, 0.07, 0.075);
    tile(colors.cream, x, 8.14, 0.31, 0.07, 0.075);
  }
  for (let i = -3; i <= 3; i++) {
    tile(colors.white, crossing.x + i * 0.181, (crossing.north + crossing.south) / 2,
      0.092, crossing.south - crossing.north, 0.084);
  }

  const approach = shuttlePose({ distance: yieldStart });
  const stopLine = shuttlePose({ distance: shuttleStop });
  for (const offset of [-0.35, 0.35]) {
    tile(colors.amber, (approach.x + stopLine.x) / 2, approach.z + offset, stopLine.x - approach.x, 0.055, 0.092);
  }
  tile(colors.white, stopLine.x + 0.48, stopLine.z, 0.069, 1, 0.086);
  const bayStart = shuttlePose({ distance: parkingBay.start });
  const bayEnd = shuttlePose({ distance: parkingBay.end });
  const bayMiddle = (bayStart.z + bayEnd.z) / 2;
  for (const offset of [-0.46, 0.46]) {
    tile(colors.amber, bayStart.x + offset, bayMiddle, 0.067, bayStart.z - bayEnd.z, 0.092);
  }
  for (const point of [bayStart, bayEnd]) tile(colors.amber, point.x, point.z, 0.92, 0.067, 0.093);

  const worldTraffic = buildWorldTraffic(scene, cube, tile, box);
  const stations = Object.entries({ ring: colors.amber, fleet: colors.cream, merge: colors.mint, shuttle: 0x9bc9d3 });
  for (const [id, accent] of stations) {
    const { x, z } = sites[id];
    tile(colors.curb, x, z + 0.09, 0.71, 0.67, 0.096);
    box(colors.darkTeal, x, 0.31, z + 0.09, 0.32, 0.56, 0.25);
    box(colors.black, x, 0.68, z + 0.09, 0.55, 0.4, 0.28);
    box(colors.teal, x, 0.68, z + 0.238, 0.47, 0.32, 0.03);
    signGlyph(id, accent, x, 0.68, z + 0.266, 0.048);
    pickBox(id, x, 0.68, z + 0.12, 0.58, 0.44, 0.34);
    pickBox(id, x, 0.31, z + 0.09, 0.33, 0.58, 0.26);
  }

  const poles = [{ x: crossing.x + 0.70, z: 4.36 }, { x: crossing.x - 0.77, z: 6.19 }];
  for (const pole of poles) {
    box(colors.curb, pole.x, 0.105, pole.z, 0.28, 0.16, 0.28);
    box(colors.trim, pole.x, 0.67, pole.z, 0.088, 1.35, 0.094);
    box(colors.black, pole.x, 1.31, pole.z, 0.75, 0.54, 0.23);
    box(colors.amber, pole.x, 0.61, pole.z + 0.078, 0.13, 0.14, 0.068, true);
    pickBox('crossing', pole.x, 1.31, pole.z, 0.77, 0.56, 0.25);
    pickBox('crossing', pole.x, 0.67, pole.z, 0.13, 1.35, 0.13);
  }
  const sidewalkLamps = [];
  for (const z of [crossing.north - 0.08, crossing.south + 0.08]) {
    for (const offset of [-0.47, 0, 0.47]) {
      tile(colors.curb, crossing.x + offset, z, 0.26, 0.23, 0.09);
      const lamp = new Mesh(cube, palette(colors.darkTeal));
      lamp.position.set(crossing.x + offset, 0.106, z);
      lamp.scale.set(0.155, 0.035, 0.134);
      scene.add(lamp);
      sidewalkLamps.push(lamp);
    }
  }

  const home = footprints.home;
  box(colors.cream, home.x, 1.08, home.z, home.width, 2.05, home.depth);
  box(colors.brick, home.x, 0.48, home.z + home.depth / 2, home.width, 0.72, 0.11);
  box(colors.brick, home.x, 0.52, home.z, home.width + 0.09, 0.69, home.depth);
  box(colors.cream, home.x, 2.12, home.z, home.width + 0.45, 0.17, home.depth + 0.42);
  box(colors.brick, home.x, 2.34, home.z, home.width + 0.6, 0.3, home.depth + 0.55);
  box(colors.trim, home.x, 2.55, home.z - 0.26, home.width + 0.34, 0.17, home.depth - 0.02);
  box(colors.brick, home.x, 2.73, home.z - 0.8, home.width + 0.25, 0.22, home.depth - 1.07);
  pickBox('home', home.x, 2.53, home.z - 0.24, home.width + 0.38, 0.53, home.depth);
  box(colors.brick, home.x + 1.45, 2.92, home.z - 1.08, 0.47, 0.73, 0.5);
  box(colors.trim, home.x + 1.45, 3.28, home.z - 1.08, 0.56, 0.1, 0.62);
  const homeFront = home.z + home.depth / 2;
  box(colors.trim, home.x, 0.78, homeFront + 0.075, 1.18, 1.55, 0.18);
  box(colors.amber, home.x, 0.98, homeFront + 0.177, 0.58, 0.54, 0.021, true);
  box(colors.amber, home.x + 0.33, 0.55, homeFront + 0.18, 0.09, 0.06, 0.04, true);
  box(colors.white, home.x, 0.1, homeFront + 0.43, 1.42, 0.16, 0.65);
  for (const offset of [-1.62, 1.62]) {
    box(colors.trim, home.x + offset, 1.26, homeFront + 0.03, 1.10, 0.99, 0.105);
    box(colors.amber, home.x + offset, 1.26, homeFront + 0.097, 0.87, 0.76, 0.036, true);
    box(colors.trim, home.x + offset, 1.26, homeFront + 0.13, 0.07, 0.79, 0.055);
    box(colors.cream, home.x + offset, 0.77, homeFront + 0.13, 1.2, 0.12, 0.24);
    box(colors.brick, home.x + offset, 1.8, homeFront + 0.2, 1.26, 0.1, 0.45);
  }
  for (const z of [-3.35, -1.7]) {
    box(colors.trim, home.x + home.width / 2, 1.21, z, 0.13, 0.94, 0.95);
    box(colors.amber, home.x + home.width / 2 + 0.075, 1.22, z, 0.06, 0.7, 0.72, true);
    box(colors.trim, home.x + home.width / 2 + 0.11, 1.22, z, 0.06, 0.74, 0.07);
  }

  const lab = footprints.lab;
  const labFront = lab.z + lab.depth / 2;
  box(colors.teal, lab.x, 1.23, lab.z, lab.width, 2.35, lab.depth);
  box(colors.darkTeal, lab.x, 0.28, lab.z, lab.width + 0.12, 0.47, lab.depth + 0.13);
  box(colors.darkTeal, lab.x, 2.42, lab.z, lab.width + 0.41, 0.31, lab.depth + 0.4);
  box(colors.curb, lab.x, 2.6, lab.z, lab.width + 0.29, 0.11, lab.depth + 0.28);
  box(colors.darkTeal, lab.x + 1.42, 2.95, lab.z - 0.72, 3.75, 0.63, 2.35);
  box(colors.teal, lab.x + 1.42, 3.28, lab.z - 0.72, 3.91, 0.14, 2.49);
  pickBox('lab', lab.x + 1.42, 2.99, lab.z - 0.72, 3.91, 0.74, 2.49);
  box(colors.cream, lab.x, 1.99, labFront + 0.065, lab.width, 0.15, 0.13);
  box(colors.mint, lab.x, 2.135, labFront + 0.09, lab.width - 0.22, 0.065, 0.08, true);
  box(colors.darkTeal, lab.x, 0.89, labFront + 0.11, 1.58, 1.73, 0.2);
  box(colors.glass, lab.x - 0.34, 1.01, labFront + 0.23, 0.5, 1.16, 0.035);
  box(colors.glass, lab.x + 0.34, 1.01, labFront + 0.23, 0.5, 1.16, 0.035);
  box(colors.amber, lab.x, 1.82, labFront + 0.26, 0.53, 0.1, 0.07, true);
  box(colors.curb, lab.x, 0.104, labFront + 0.47, 1.83, 0.17, 0.74);
  for (const dx of [-2.65, -1.57, 1.57, 2.65]) {
    box(colors.darkTeal, lab.x + dx, 1.23, labFront + 0.065, 0.96, 1.15, 0.16);
    box(colors.glass, lab.x + dx, 1.29, labFront + 0.159, 0.77, 0.89, 0.035, true);
    box(colors.darkTeal, lab.x + dx, 1.44, labFront + 0.19, 0.82, 0.053, 0.047);
    box(colors.mint, lab.x + dx - 0.22, 1.42, labFront + 0.181, 0.055, 0.56, 0.035);
  }
  for (let i = 0; i < 4; i++) {
    const x = lab.x - 2.85 + i * 0.64;
    box(colors.darkTeal, x, 2.73, lab.z - 1.1, 0.55, 0.18, 1.62);
    box(colors.glass, x, 2.845, lab.z - 1.1, 0.46, 0.042, 1.49);
    for (const z of [-1.62, -1.17, -0.72]) box(colors.white, x, 2.87, lab.z + z, 0.46, 0.016, 0.032);
  }
  box(colors.trim, lab.x + 2.35, 3.7, lab.z - 0.93, 0.08, 0.82, 0.08);
  box(colors.amber, lab.x + 2.35, 4.13, lab.z - 0.93, 0.16, 0.13, 0.16, true);

  const annex = footprints.annex;
  box(colors.darkTeal, annex.x, 0.95, annex.z, annex.width, 1.85, annex.depth);
  box(colors.curb, annex.x, 1.91, annex.z, annex.width + 0.18, 0.13, annex.depth + 0.23);
  box(colors.glass, annex.x, 1.03, annex.z + annex.depth / 2 + 0.025, 1.28, 0.63, 0.055);

  for (const [id, wall, roof, accent] of [
    ['gallery', 0x827681, 0x494654, 0xbeb3da],
    ['music', 0x8c5b49, 0x4f4148, 0xf4b76b],
    ['about', 0x617e76, 0x344c52, 0xa0d6a9],
    ['contact', 0x697485, 0x404e5c, 0xa1bdd0],
  ]) {
    const { x, z, width: w, depth: d, height } = footprints[id];
    const front = z + d / 2;
    if (id === 'music') {
      const [, pathZ, , , pathWidth] = musicWalkway;
      const start = front - 0.06;
      const end = pathZ + pathWidth / 2;
      paving(x, (start + end) / 2, w + 0.52, end - start);
    } else {
      tile(colors.lightTile, x, front + 0.58, w + 0.52, 1.28, 0.083);
    }
    box(wall, x, height / 2, z, w, height, d);
    box(roof, x, 0.22, z, w + 0.09, 0.35, d + 0.11);
    box(roof, x, height, z, w + 0.35, 0.26, d + 0.3);
    box(accent, x, height - 0.32, front + 0.085, w - 0.25, 0.075, 0.08, true);
    box(roof, x, 0.78, front + 0.095, 0.92, 1.43, 0.18);
    box(accent, x, 1.0, front + 0.207, 0.66, 0.44, 0.038, true);
    for (const offset of [-w * 0.32, w * 0.32]) {
      box(roof, x + offset, 1.15, front + 0.055, 0.73, 0.74, 0.12);
      box(accent, x + offset, 1.15, front + 0.131, 0.54, 0.56, 0.042, true);
    }
  }

  for (const [id, accent] of [['papers', 0xc8c1a5], ['projects', colors.mint], ['news', colors.amber]]) {
    const { x, z } = sites[id];
    const postZ = z - 0.62;
    tile(colors.lightTile, x, postZ, 1.4, 0.8, 0.084);
    box(colors.trim, x, 0.62, postZ, 0.13, 1.1, 0.18);
    box(colors.trim, x, 1.02, postZ, 1.18, 0.78, 0.17);
    box(colors.darkTeal, x, 1.02, postZ + 0.104, 0.97, 0.59, 0.04);
    box(accent, x - 0.41, 1.02, postZ + 0.132, 0.038, 0.56, 0.022, true);
    signGlyph(id, accent, x, 1.02, postZ + 0.155, 0.069);
    pickBox(id, x, 1.02, postZ + 0.03, 1.21, 0.81, 0.26);
    pickBox(id, x, 0.42, postZ, 0.18, 0.79, 0.21);
  }

  const planter = footprints.planter;
  box(colors.darkStone, planter.x, 0.21, planter.z, planter.width, 0.38, planter.depth);
  box(colors.darkGrass, planter.x, 0.4, planter.z, planter.width - 0.17, 0.08, planter.depth - 0.16);
  for (const [x, z, scale] of [[-13.45, -4.75, 0.98], [-6.3, -5.15, 1.34], [-3.6, -3.7, 1.10], [0.7, -4.3, 1.42], [3.15, -5, 1.26], [13.6, -5.5, 1.28], [-13.65, 5.65, 0.84], [-11.25, 6.65, 1.2], [-6.5, 7.4, 0.86], [0.3, -0.95, 0.82], [-25, -4, 1.31], [-26, 8, 1.08], [-26.4, 15.45, 1.5], [-12, 15, 1.22], [-7, -12, 1.38], [19.6, -9, 1.22], [27.2, -5, 1.43], [29.4, 5.15, 1.2], [28, 17.0, 1.19], [18, 17.7, 1.45]]) {
    box(colors.trim, x, 0.6 * scale, z, 0.17 * scale, 1.2 * scale, 0.17 * scale);
    for (const [level, radius, height, color] of [[1.32, 0.79, 1.03, colors.darkGrass], [1.96, 0.59, 1.0, colors.paleGrass]]) {
      const layer = new Mesh(canopy, palette(color));
      layer.position.set(x, level * scale, z);
      layer.scale.set(radius * scale, height * scale, radius * scale);
      layer.rotation.y = 0.31;
      scene.add(layer);
    }
    shadow(scene, x + 0.18, 0.044, z + 0.15, 0.73 * scale, 0.43 * scale);
  }

  for (const x of [-12.9, -6.1, 1.62, 5, 12.6]) {
    box(colors.curb, x, 0.11, 0.72, 0.45, 0.19, 0.45);
    box(colors.trim, x, 0.71, 0.72, 0.11, 1.39, 0.11);
    box(colors.amber, x, 1.46, 0.72, 0.24, 0.25, 0.24, true);
    box(colors.trim, x, 1.61, 0.72, 0.3, 0.08, 0.3);
  }
  for (const { x, z, width: w, depth: d } of districtFences) {
    const horizontal = w > d;
    for (const sign of [-1, 1]) {
      box(colors.stone, x + (horizontal ? sign * w / 2 : 0), 0.29, z + (horizontal ? 0 : sign * d / 2), 0.15, 0.56, 0.15);
    }
    for (const y of [0.2, 0.43]) box(colors.stone, x, y, z, horizontal ? w : 0.105, 0.075, horizontal ? 0.105 : d);
  }
  for (let i = 0; i < 29; i++) {
    const x = -14.1 + i * 1.01;
    const z = -5.8 + Math.sin(i * 7.17) * 0.52;
    tile(i % 4 === 0 ? colors.moss : colors.paleGrass, x, z, 0.25, 0.13, 0.05);
  }

  box(colors.black, 12.63, 0.19, 6.4, 0.7, 0.28, 0.47);
  box(colors.amber, 12.63, 0.32, 6.4, 0.79, 0.24, 0.49);
  box(colors.darkTeal, 12.55, 0.46, 6.4, 0.36, 0.12, 0.37);

  const transform = new Object3D();
  for (const [material, instances] of batches) {
    const mesh = new InstancedMesh(cube, material, instances.length);
    instances.forEach(([x, y, z, w, h, d], i) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    });
    scene.add(mesh);
  }

  const paintCrossing = makeCrossingScreens(scene, poles);
  const setGroundTrail = makeGroundTrail(scene);
  const stationLamps = Object.fromEntries(stations.map(([id, color]) => {
    const { x, z } = sites[id];
    const lamp = new Mesh(cube, palette(color, true));
    lamp.position.set(x, 0.935, z + 0.09);
    lamp.scale.set(0.30, 0.09, 0.18);
    scene.add(lamp);
    return [id, { lamp, color }];
  }));

  function setStationLights(completed, pinned) {
    for (const [id, { lamp, color }] of Object.entries(stationLamps)) {
      lamp.material = palette(id === pinned ? colors.amber : completed.has(id) ? colors.mint : color, true);
    }
  }

  const shuttle = new Group();
  shadow(shuttle, 0, 0.08, 0, 0.36, 0.52);
  function shuttlePart(color, x, y, z, w, h, d, glow = false) {
    const mesh = new Mesh(cube, palette(color, glow));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    shuttle.add(mesh);
    return mesh;
  }
  shuttlePart(colors.black, 0, 0.2, 0, 0.55, 0.24, 0.88);
  shuttlePart(colors.mint, 0, 0.34, 0, 0.59, 0.29, 0.91);
  shuttlePart(colors.darkTeal, 0, 0.5, -0.08, 0.48, 0.15, 0.57);
  shuttlePart(colors.white, -0.16, 0.36, 0.463, 0.11, 0.06, 0.03, true);
  shuttlePart(colors.white, 0.16, 0.36, 0.463, 0.11, 0.06, 0.03, true);
  const brakeLights = shuttlePart(0xab5c49, 0, 0.35, -0.465, 0.42, 0.06, 0.04);
  scene.add(shuttle);

  function figure(coat, accent, robot = false) {
    const root = new Group();
    shadow(root, 0, 0.097, 0, 0.37, 0.26);
    const model = new Group();
    root.add(model);

    function piece(parent, color, x, y, z, w, h, d, glow = false) {
      const mesh = new Mesh(cube, palette(color, glow));
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      parent.add(mesh);
      return mesh;
    }

    piece(model, coat, 0, 0.65, 0, 0.35, 0.39, 0.235);
    piece(model, accent, 0, 0.67, 0.13, 0.21, 0.12, 0.038, robot);
    piece(model, robot ? colors.darkStone : 0xe3b189, 0, 1.015, 0, 0.33, 0.32, 0.295);
    piece(model, coat, 0, 1.18, -0.013, 0.38, 0.105, 0.33);
    piece(model, coat, 0, 1.135, 0.145, 0.34, 0.04, 0.15);
    if (robot) {
      piece(model, colors.amber, 0, 1.34, 0, 0.085, 0.15, 0.085, true);
      piece(model, colors.mint, 0, 1.022, 0.153, 0.25, 0.105, 0.025, true);
    } else {
      for (const x of [-0.074, 0.074]) piece(model, colors.black, x, 1.007, 0.157, 0.048, 0.055, 0.03);
    }

    const legs = [];
    for (const x of [-0.102, 0.102]) {
      const leg = new Group();
      leg.position.set(x, 0.48, 0);
      piece(leg, colors.darkTeal, 0, -0.155, 0, 0.145, 0.29, 0.17);
      piece(leg, colors.black, 0, -0.302, 0.045, 0.15, 0.1, 0.27);
      model.add(leg);
      legs.push(leg);
    }
    for (const x of [-0.231, 0.231]) {
      piece(model, coat, x, 0.68, 0, 0.132, 0.34, 0.151);
      piece(model, robot ? colors.darkStone : 0xe3b189, x, 0.49, 0, 0.124, 0.09, 0.14);
    }
    scene.add(root);
    return { root, model, legs };
  }

  const playerActor = figure(0x4a8682, colors.cream);
  const spawnEffect = makeSpawnEffect(scene, cube, colors.mint, colors.cream);
  for (const [id, site] of Object.entries(sites)) {
    if (!site.npc) continue;
    const actor = figure(site.color, id === 'pixel' ? colors.mint : colors.cream, id === 'pixel');
    actor.root.position.set(site.x, 0, site.z);
    actor.model.rotation.y = 0.38;
    pickBox(id, site.x, 0.72, site.z, 0.6, 1.42, 0.53);
  }
  const pickupMeshes = Object.fromEntries(Object.entries(sites).filter(([, site]) => site.item).map(([id, site]) => {
    const color = site.item.type === 'powerup' ? 0x9dd9f6 : site.item.type === 'achievement' ? colors.amber : colors.mint;
    const mesh = new Mesh(cube, palette(color, true));
    mesh.position.set(site.x, 0.54, site.z);
    mesh.rotation.z = Math.PI * 0.25;
    mesh.scale.set(0.27, 0.28, 0.27);
    scene.add(mesh);
    pickBox(id, site.x, 0.55, site.z, 0.54, 0.62, 0.54);
    const ground = new Mesh(new RingGeometry(0.19, 0.29, 12), new MeshBasicMaterial({ color }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(site.x, 0.1, site.z);
    scene.add(ground);
    return [id, { mesh, ground }];
  }));
  const footsteps = Array.from({ length: 7 }, () => {
    const mesh = new Mesh(cube, palette(colors.cream));
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, until: 0 };
  });
  let nextStep = 0;
  let footstepIndex = 0;
  const pedestrian = figure(0xba7a57, colors.cream);
  pedestrian.root.visible = false;
  const walkMarker = new Mesh(new RingGeometry(0.26, 0.39, 16), new MeshBasicMaterial({ color: colors.mint }));
  walkMarker.rotation.x = -Math.PI / 2;
  walkMarker.visible = false;
  scene.add(walkMarker);

  function resize() {
    width = view.clientWidth;
    height = view.clientHeight;
    if (!width || !height) return;
    const ratio = width / height;
    const tall = ratio < 0.85;
    const vertical = tall ? 18.5 : Math.max(17.2, Math.min(23, 30.5 / ratio));
    camera.left = -vertical * ratio / 2;
    camera.right = vertical * ratio / 2;
    camera.top = vertical / 2;
    camera.bottom = -vertical / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function render(player, moving, dt, time, signal, trial = null, collected = new Set()) {
    worldTraffic.paint();
    playerActor.root.visible = !trial;
    playerActor.root.position.set(player.x, 0, player.z);
    playerActor.model.rotation.y = player.facing;
    if (walkMarker.visible) walkMarker.scale.setScalar(reducedMotion.matches ? 1 : 1 + Math.sin(time * 5) * 0.13);
    const motion = !reducedMotion.matches && moving;
    const landingLift = spawnEffect.paint(player, time, reducedMotion.matches, Boolean(trial || experiment));
    playerActor.model.position.y = motion ? Math.abs(Math.sin(time * 12)) * 0.064 : landingLift;
    playerActor.legs[0].rotation.x = motion ? Math.sin(time * 12) * 0.42 : 0;
    playerActor.legs[1].rotation.x = -playerActor.legs[0].rotation.x;
    for (const [id, { mesh, ground }] of Object.entries(pickupMeshes)) {
      ground.visible = mesh.visible = !experiment && !collected.has(id);
      mesh.position.y = reducedMotion.matches ? 0.54 : 0.54 + Math.sin(time * 2 + mesh.position.x) * 0.12;
      mesh.rotation.y = reducedMotion.matches ? 0 : time * 1.5;
    }
    if (motion && time >= nextStep) {
      const footstep = footsteps[footstepIndex];
      const side = footstepIndex % 2 ? 1 : -1;
      footstep.mesh.position.set(player.x + Math.cos(player.facing) * 0.14 * side, 0.1, player.z - Math.sin(player.facing) * 0.14 * side);
      footstep.until = time + 0.4;
      footstepIndex = (footstepIndex + 1) % footsteps.length;
      nextStep = time + 0.13;
    }
    for (const { mesh, until } of footsteps) {
      mesh.visible = !trial && !reducedMotion.matches && time < until;
      if (mesh.visible) mesh.scale.setScalar((until - time) * 0.34);
    }
    const pose = shuttlePose(trial ?? signal);
    shuttle.position.set(pose.x, 0, pose.z);
    const turn = pose.angle - shuttle.rotation.y;
    shuttle.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn))
      * (reducedMotion.matches || dt === 0 ? 1 : 1 - Math.exp(-11 * dt));
    const yielding = trial?.phase === 'yield';
    const cue = trial ? crossingCue(yielding ? { phase: 'walk', remaining: trial.remaining } : { phase: 'idle' }) : crossingCue(signal);
    paintCrossing(cue);
    const curbColor = cue.phase === 'walk' ? colors.mint : cue.phase === 'idle' ? colors.darkTeal : colors.amber;
    for (const lamp of sidewalkLamps) lamp.material = palette(curbColor, cue.phase !== 'idle');
    pedestrian.root.visible = trial ? trial.phase === 'approach' || yielding : signal.phase !== 'idle';
    if (pedestrian.root.visible) {
      const progress = trial ? 1 - trial.remaining / yieldSeconds
        : signal.phase === 'walk' ? Math.min(1, (walkSeconds - signal.remaining) / 1.8) : 0;
      const startZ = crossing.north - 0.18;
      pedestrian.root.position.set(crossing.x + (trial ? 0 : 0.48), 0, startZ + progress * (crossing.south + 0.18 - startZ));
      const stride = progress > 0 && progress < 1 && !reducedMotion.matches ? Math.sin(time * 11) * 0.38 : 0;
      pedestrian.legs[0].rotation.x = stride;
      pedestrian.legs[1].rotation.x = -stride;
    }
    const braking = trial ? trial.braking : (signal.yieldingToPlayer || signal.phase !== 'idle') && signal.speed < 1.7;
    brakeLights.material = braking ? palette(0xf38064, true) : palette(0xab5c49);
    const handheld = width < 720;
    const lookAhead = 0.84;
    let targetX = trial ? pose.x + Math.sin(shuttle.rotation.y) * lookAhead
      : handheld ? player.x + 0.55 : player.x - Math.max(-3, Math.min(3, player.x * 0.23));
    let targetZ = trial ? pose.z + Math.cos(shuttle.rotation.y) * lookAhead
      : handheld ? player.z - 0.9 : player.z * 0.88;
    let zoom = trial ? (height < 430 ? 1.9 : 1.28) : 1;
    if (experiment) {
      const zone = trafficZones[experiment];
      const compact = height <= 430 && width / height > 1.2;
      const horizontal = camera.right - camera.left;
      const vertical = camera.top - camera.bottom;
      zoom = Math.min(2, horizontal * (compact ? 0.52 : 0.93) / zone.width, vertical * (compact ? 0.91 : 0.57) / zone.depth);
      const across = compact ? horizontal * 0.235 / zoom : 0;
      const forward = compact ? 0 : vertical * 0.33 / zoom;
      const angleLength = Math.hypot(7, 20);
      targetX = zone.x + (across * 20 + forward * 7) / angleLength;
      targetZ = zone.z + (forward * 20 - across * 7) / angleLength;
    }
    const easing = reducedMotion.matches || dt === 0 ? 1 : 1 - Math.exp(-(experiment ? 10 : 6) * dt);
    focus.x += (targetX - focus.x) * easing;
    focus.z += (targetZ - focus.z) * easing;
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    camera.position.set(focus.x + 7, 17.5, focus.z + 20);
    camera.lookAt(focus.x, 0.25, focus.z);
    renderer.render(scene, camera);
  }

  function project(site) {
    projectPoint.set(site.labelX, site.labelY, site.labelZ).project(camera);
    return { x: (projectPoint.x * 0.5 + 0.5) * width, y: (0.5 - projectPoint.y * 0.5) * height };
  }

  function targetAt(clientX, clientY, collected) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pickCoordinates.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
    picker.setFromCamera(pickCoordinates, camera);
    if (!picker.ray.intersectPlane(walkPlane, pickedGround)) return null;
    let distance = picker.ray.origin.distanceToSquared(pickedGround);
    let target = { ground: { x: pickedGround.x, z: pickedGround.z } };
    for (const { site, bounds } of pickObjects) {
      if (collected.has(site) || !picker.ray.intersectBox(bounds, pickedObject)) continue;
      const candidate = picker.ray.origin.distanceToSquared(pickedObject);
      if (candidate >= distance) continue;
      distance = candidate;
      target = site ? { site } : null;
    }
    return target;
  }

  function setWalkTarget(point) {
    walkMarker.visible = Boolean(point);
    if (point) walkMarker.position.set(point.x, 0.113, point.z);
  }

  function pickRingCar(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const cursorX = clientX - rect.left;
    const cursorY = clientY - rect.top;
    let best = null;
    let distance = 24;
    for (const car of worldTraffic.ringCars()) {
      const point = project({ labelX: car.x, labelY: 0.38, labelZ: car.z });
      const candidate = Math.hypot(point.x - cursorX, point.y - cursorY);
      if (candidate >= distance) continue;
      distance = candidate;
      best = car.id;
    }
    return best;
  }

  resize();

  return {
    resize, render, project, targetAt, setWalkTarget, setGroundTrail, setStationLights, pickRingCar,
    startSpawn: spawnEffect.start,
    get spawnActive() { return spawnEffect.active; },
    projectTrafficControl(id) { return project(worldTraffic.controls[id]); },
    setExperiment(mode) { experiment = mode; }, setTrafficModel: worldTraffic.setModel,
  };
}
