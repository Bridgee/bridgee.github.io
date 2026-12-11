import {
  BoxGeometry, CircleGeometry, Color, ConeGeometry, DirectionalLight, Fog, Group,
  HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, OrthographicCamera, Scene, Vector3, WebGLRenderer,
} from 'three';
import { footprints, sites, spawn } from './world.js';

const colors = {
  sky: 0x122331, soil: 0x293e45, grass: 0x4a6459, paleGrass: 0x577663,
  darkGrass: 0x3d544d, pavement: 0x9b9a80, lightTile: 0xb1ab8d,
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
  scene.fog = new Fog(colors.sky, 31, 65);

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
  let width = 1;
  let height = 1;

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
  }

  function tile(color, x, z, w, d, height = 0.04) {
    box(color, x, height / 2, z, w, height, d);
  }

  tile(colors.soil, 0, 0, 320, 320, 0.005);
  box(colors.darkStone, 0, -0.34, 0.15, 31.2, 0.68, 18.3);
  tile(colors.grass, 0, 0.15, 30.6, 17.9, 0.032);
  for (const [x, z, w, d] of [[-10, -5.8, 8, 3], [0, -4.9, 7, 5], [11, -6.5, 6, 2], [-9, 6, 8, 3.1]]) {
    tile(colors.darkGrass, x, z, w, d, 0.038);
  }

  // The light walkway connects both entrances with one continuous, readable route.
  tile(colors.moss, 0, 2.5, 29.7, 3.35, 0.06);
  tile(colors.pavement, 0, 2.5, 29.7, 2.94, 0.075);
  for (let x = -13.45; x < 14.5; x += 1.12) {
    tile(colors.lightTile, x, 3.47, 1.06, 0.34, 0.081);
    tile(colors.lightTile, x, 1.52, 1.06, 0.31, 0.081);
  }
  for (const { x, z, width, depth } of [footprints.home, footprints.lab]) {
    tile(colors.lightTile, x, z + depth / 2 + 0.65, width + 0.95, 1.35, 0.095);
    shadow(scene, x + 0.28, 0.098, z + 0.24, width * 0.65, depth * 0.65);
  }
  tile(colors.pavement, -12.95, -0.85, 1.25, 4.6, 0.068);
  tile(colors.asphalt, 9.25, 6.36, 10, 3.78, 0.064);
  tile(colors.teal, 9.25, 6.36, 5.95, 1.84, 0.07);
  for (let x = 4.65; x < 14.2; x += 0.55) {
    tile(colors.cream, x, 4.58, 0.31, 0.07, 0.075);
    tile(colors.cream, x, 8.14, 0.31, 0.07, 0.075);
  }
  for (let i = 0; i < 5; i++) tile(colors.white, 9.5 + i * 0.27, 4.91, 0.13, 0.52, 0.081);

  const home = footprints.home;
  box(colors.cream, home.x, 1.08, home.z, home.width, 2.05, home.depth);
  box(colors.brick, home.x, 0.48, home.z + home.depth / 2, home.width, 0.72, 0.11);
  box(colors.brick, home.x, 0.52, home.z, home.width + 0.09, 0.69, home.depth);
  box(colors.cream, home.x, 2.12, home.z, home.width + 0.45, 0.17, home.depth + 0.42);
  box(colors.brick, home.x, 2.34, home.z, home.width + 0.6, 0.3, home.depth + 0.55);
  box(colors.trim, home.x, 2.55, home.z - 0.26, home.width + 0.34, 0.17, home.depth - 0.02);
  box(colors.brick, home.x, 2.73, home.z - 0.8, home.width + 0.25, 0.22, home.depth - 1.07);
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

  const planter = footprints.planter;
  box(colors.darkStone, planter.x, 0.21, planter.z, planter.width, 0.38, planter.depth);
  box(colors.darkGrass, planter.x, 0.4, planter.z, planter.width - 0.17, 0.08, planter.depth - 0.16);
  for (const [x, z, scale] of [[-13.45, -4.75, 0.98], [-6.3, -5.15, 1.34], [-3.6, -3.7, 1.10], [0.7, -4.3, 1.42], [3.15, -5, 1.26], [13.6, -5.5, 1.28], [-13.65, 5.65, 0.84], [-7.8, 6.5, 1.2], [-4.65, 5.7, 0.86], [0.3, -0.95, 0.82]]) {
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
  for (let i = 0; i < 19; i++) {
    const x = -13.6 + i * 1.49;
    box(colors.stone, x, 0.28, -6.78, 0.15, 0.55, 0.15);
    if (i < 18) box(colors.stone, x + 0.745, 0.4, -6.78, 1.49, 0.07, 0.075);
  }
  for (let i = 0; i < 29; i++) {
    const x = -14.1 + i * 1.01;
    const z = -5.8 + Math.sin(i * 7.17) * 0.52;
    tile(i % 4 === 0 ? colors.moss : colors.paleGrass, x, z, 0.25, 0.13, 0.05);
  }

  for (const [x, z, body] of [[5.06, 7.4, colors.amber], [13.55, 5.4, colors.mint]]) {
    box(colors.black, x, 0.2, z, 0.7, 0.28, 0.47);
    box(body, x, 0.33, z, 0.79, 0.24, 0.49);
    box(colors.darkTeal, x - 0.08, 0.49, z, 0.36, 0.12, 0.37);
    box(colors.white, x + 0.41, 0.33, z, 0.055, 0.07, 0.3);
  }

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
  const npcActor = figure(0x657f6c, colors.mint, true);
  npcActor.root.position.set(sites.pixel.x, 0, sites.pixel.z);
  npcActor.model.rotation.y = 0.38;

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

  function render(player, moving, dt, time) {
    playerActor.root.position.set(player.x, 0, player.z);
    playerActor.model.rotation.y = player.facing;
    const motion = !reducedMotion.matches && moving;
    playerActor.model.position.y = motion ? Math.abs(Math.sin(time * 12)) * 0.064 : 0;
    playerActor.legs[0].rotation.x = motion ? Math.sin(time * 12) * 0.42 : 0;
    playerActor.legs[1].rotation.x = -playerActor.legs[0].rotation.x;
    const handheld = width < 720;
    const targetX = handheld ? Math.max(-10.9, Math.min(11, player.x + 1.25)) : player.x * 0.25;
    const targetZ = handheld ? player.z - 0.9 : 0.65 + player.z * 0.18;
    const easing = reducedMotion.matches ? 1 : 1 - Math.exp(-6 * dt);
    focus.x += (targetX - focus.x) * easing;
    focus.z += (targetZ - focus.z) * easing;
    camera.position.set(focus.x + 7, 17.5, focus.z + 20);
    camera.lookAt(focus.x, 0.25, focus.z);
    renderer.render(scene, camera);
  }

  function project(site) {
    projectPoint.set(site.labelX, site.labelY, site.labelZ).project(camera);
    return { x: (projectPoint.x * 0.5 + 0.5) * width, y: (0.5 - projectPoint.y * 0.5) * height };
  }

  resize();
  focus.set(width < 720 ? spawn.x + 1.25 : spawn.x * 0.25, 0, width < 720 ? spawn.z - 0.9 : 0.65 + spawn.z * 0.18);

  return { resize, render, project };
}
