import { movePlayer, nearestSite, sites, spawn } from './world.js';

const keyboard = {
  arrowup: 'up', w: 'up',
  arrowdown: 'down', s: 'down',
  arrowleft: 'left', a: 'left',
  arrowright: 'right', d: 'right',
};
const vectors = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

export async function runPreview() {
  const view = document.querySelector('#world-view');
  const canvas = document.querySelector('#world-canvas');
  const fallback = document.querySelector('#world-fallback');
  const loading = document.querySelector('#world-loading');
  const action = document.querySelector('#world-action');
  const hint = document.querySelector('#interaction-hint');
  const objective = document.querySelector('#route-objective');
  const sceneMarkers = [...view.querySelectorAll('[data-site]')];
  const routeStops = [...document.querySelectorAll('[data-stop]')];
  const buttons = [...document.querySelectorAll('[data-direction]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fleetDialog = document.querySelector('#dialog-fleet');
  const trafficDialog = document.querySelector('#dialog-traffic');
  const experimentButtons = [...document.querySelectorAll('[data-experiment]')];
  const experimentError = document.querySelector('#experiment-load-error');

  const player = { ...spawn, facing: 0 };
  let current = nearestSite(player);
  let openPanel = null;
  let frame = 0;
  let previous = 0;
  let lastMove = 0;
  let needsRender = true;
  let operational = true;
  let fleetReady = false;
  let showTrafficScenario;
  let loadingExperiment = false;
  let lastExperiment;
  const keys = new Set();
  const pointers = new Map();
  const visited = new Set();

  function refreshPrompt() {
    const prompt = current ? `Interact with ${sites[current].name}` : 'Walk toward a marker to interact';
    hint.textContent = prompt;
    action.setAttribute('aria-label', current ? prompt : 'Interact');
    action.dataset.ready = String(Boolean(current));
    for (const button of sceneMarkers) button.dataset.nearby = String(button.dataset.site === current);
  }

  function clearInput() {
    keys.clear();
    pointers.clear();
    for (const button of buttons) button.classList.remove('is-pressed');
  }

  function revealFallback() {
    operational = false;
    cancelAnimationFrame(frame);
    clearInput();
    loading.hidden = true;
    fallback.hidden = false;
    view.dataset.unavailable = 'true';
    document.querySelector('#movement-controls').hidden = true;
    document.querySelector('#desktop-controls').hidden = true;
    for (const marker of sceneMarkers) marker.hidden = true;
  }

  function openSite(id) {
    if (openPanel?.open) return;
    const panel = document.getElementById(`dialog-${id}`);
    if (!panel) return;

    clearInput();
    openPanel = panel;
    panel.showModal();
    if (id in sites) visited.add(id);
    objective.textContent = visited.has('lab')
      ? 'Research Lab reached'
      : visited.has('pixel')
        ? 'Continue east to the Research Lab'
        : 'Follow the path to the Research Lab';
    for (const stop of routeStops) {
      stop.classList.toggle('is-visited', visited.has(stop.dataset.stop));
    }
  }

  function interact() {
    if (current && operational) openSite(current);
  }

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () => {
      if (openPanel === dialog) openPanel = null;
      clearInput();
    });
  }

  for (const marker of sceneMarkers) {
    marker.addEventListener('click', () => openSite(marker.dataset.site));
  }
  for (const stop of routeStops) stop.addEventListener('click', () => openSite(stop.dataset.stop));
  for (const button of experimentButtons) {
    button.addEventListener('click', async () => {
      if (loadingExperiment) return;
      const lab = openPanel;
      const scenario = button.dataset.experiment;
      loadingExperiment = true;
      button.disabled = true;
      experimentError.hidden = true;
      try {
        if (scenario === 'fleet' && !fleetReady) {
          const { connectFleet } = await import('./fleet.js');
          connectFleet(fleetDialog);
          fleetReady = true;
        } else if (scenario !== 'fleet' && !showTrafficScenario) {
          const { connectTraffic } = await import('./traffic-lab.js');
          showTrafficScenario = connectTraffic(trafficDialog);
        }
      } catch (error) {
        console.warn('The traffic experiment could not start.', error);
        experimentError.hidden = false;
        return;
      } finally {
        loadingExperiment = false;
        button.disabled = false;
      }
      if (openPanel !== lab || !lab?.open) return;
      lastExperiment = button;
      lab.close();
      openPanel = null;
      openSite(scenario === 'fleet' ? 'fleet' : 'traffic');
      if (scenario !== 'fleet') showTrafficScenario(scenario);
    });
  }
  trafficDialog.querySelector('[data-back-to-lab]').addEventListener('click', () => {
    trafficDialog.close();
    openPanel = null;
    openSite('lab');
    lastExperiment?.focus();
  });

  let graphics;
  try {
    const { createScene } = await import('./scene.js');
    graphics = createScene(canvas, view, reducedMotion);
  } catch (error) {
    console.warn('The preview could not initialize WebGL.', error);
    revealFallback();
    return;
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    revealFallback();
  });
  new ResizeObserver(() => {
    if (!operational) return;
    graphics.resize();
    needsRender = true;
  }).observe(view);
  reducedMotion.addEventListener('change', () => { needsRender = true; });

  function updateInteraction() {
    const next = nearestSite(player);
    if (next !== current) {
      current = next;
      refreshPrompt();
    }
  }

  function step(direction) {
    if (!operational || openPanel?.open) return;
    const [x, z] = vectors[direction];
    movePlayer(player, x, z, 0.095);
    updateInteraction();
    lastMove = performance.now();
  }

  window.addEventListener('keydown', event => {
    if (!operational || openPanel?.open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (keyboard[key]) {
      event.preventDefault();
      keys.add(key);
    } else if (key === ' ' && !(event.target instanceof Element && event.target.closest('button, a'))) {
      event.preventDefault();
      if (!event.repeat) interact();
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', clearInput);
  action.addEventListener('click', interact);

  for (const button of buttons) {
    const direction = button.dataset.direction;
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || openPanel?.open) return;
      pointers.set(event.pointerId, { direction, time: performance.now() });
      button.setPointerCapture(event.pointerId);
      button.classList.add('is-pressed');
    });

    function release(event, tap = false) {
      const pointer = pointers.get(event.pointerId);
      if (tap && pointer && performance.now() - pointer.time < 105) step(direction);
      pointers.delete(event.pointerId);
      if (![...pointers.values()].some(input => input.direction === direction)) button.classList.remove('is-pressed');
    }

    button.addEventListener('pointerup', event => release(event, true));
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', event => event.preventDefault());
    button.addEventListener('click', event => {
      if (!event.detail) step(direction);
    });
  }

  function paintMarkers() {
    for (const button of sceneMarkers) {
      const { x, y } = graphics.project(sites[button.dataset.site]);
      button.hidden = x < 63 || x > view.clientWidth - 63 || y < 78 || y > view.clientHeight - 92;
      if (!button.hidden) {
        button.style.left = `${Math.round(x)}px`;
        button.style.top = `${Math.round(y)}px`;
      }
    }
  }

  function animate(now) {
    const elapsed = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    previous = now;
    let moving = false;
    if (!openPanel?.open && (keys.size || pointers.size)) {
      const pressed = new Set([...keys].map(key => keyboard[key]));
      for (const { direction } of pointers.values()) pressed.add(direction);
      const x = Number(pressed.has('right')) - Number(pressed.has('left'));
      const z = Number(pressed.has('down')) - Number(pressed.has('up'));
      moving = movePlayer(player, x, z, elapsed);
      if (moving) lastMove = now;
      updateInteraction();
    }
    if (needsRender || now - lastMove < 650) {
      graphics.render(player, moving, elapsed, now / 1000);
      paintMarkers();
      needsRender = false;
    }
    frame = requestAnimationFrame(animate);
  }

  refreshPrompt();
  graphics.render(player, false, 0, 0);
  paintMarkers();
  loading.hidden = true;
  frame = requestAnimationFrame(animate);
}
