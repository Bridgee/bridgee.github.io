import { advanceCrosswalk, makeCrosswalk, requestCrossing } from './crosswalk.js';
import { fieldTasks, movePlayer, nearestSite, sites, spawn } from './world.js';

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
  const fieldButton = document.querySelector('#open-field-log');
  const fieldCount = document.querySelector('#field-count');
  const signalMarker = view.querySelector('[data-site="crossing"]');
  const signalLabel = signalMarker.querySelector('[data-marker-label]');

  const player = { ...spawn, facing: 0 };
  let current = nearestSite(player);
  let openPanel = null;
  let frame = 0;
  let previous = 0;
  let lastMove = 0;
  let lastPaint = 0;
  let needsRender = true;
  let operational = true;
  let fleetReady = false;
  let showTrafficScenario;
  let loadingExperiment = false;
  let lastExperiment;
  const keys = new Set();
  const pointers = new Map();
  const visited = new Set();
  const completed = new Set();
  const signal = makeCrosswalk();

  function updateObjective() {
    objective.textContent = completed.size === Object.keys(fieldTasks).length
      ? 'Field log complete'
      : visited.has('lab')
        ? 'Explore the outdoor test pads and field log'
        : visited.has('pixel')
          ? 'Try the pedestrian signal on the way to the Lab'
          : 'Follow the path to the Research Lab';
  }

  function markTask(id) {
    if (!fieldTasks[id] || completed.has(id)) return;
    completed.add(id);
    const task = document.querySelector(`[data-field-task="${id}"]`);
    task.classList.add('is-complete');
    task.querySelector('.field-check').textContent = '✓';
    task.querySelector('.field-state').textContent = 'Done';
    const count = Object.keys(fieldTasks).length;
    fieldCount.textContent = `${completed.size}/${count}`;
    fieldButton.setAttribute('aria-label', `Open field log, ${completed.size} of ${count} complete`);
    updateObjective();
  }

  function signalPrompt() {
    if (signal.phase === 'requested') return 'Shuttle approaching. Wait for WALK.';
    if (signal.phase === 'walk' && (!signal.cleared || !completed.has('crossing'))) return 'WALK. Cross the stripes.';
    if (signal.cleared) return 'Crossing logged. The shuttle resumes when the lane is clear.';
    return 'Request WALK at the pedestrian signal';
  }

  function refreshPrompt() {
    const prompt = current === 'crossing' ? signalPrompt() : current
      ? `Interact with ${sites[current].name}`
      : 'Walk toward a marker to interact';
    if (hint.textContent !== prompt) hint.textContent = prompt;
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
    updateObjective();
    for (const stop of routeStops) {
      stop.classList.toggle('is-visited', visited.has(stop.dataset.stop));
    }
  }

  function interact() {
    if (current && operational) activateSite(current);
  }

  function activateSite(id) {
    if (id === 'crossing' && operational) {
      requestCrossing(signal);
      refreshPrompt();
      needsRender = true;
    } else if (id === 'ring' || id === 'fleet' || id === 'merge') {
      startExperiment(id === 'merge' ? 'ramp' : id);
    } else {
      openSite(id);
    }
  }

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () => {
      if (openPanel === dialog) openPanel = null;
      clearInput();
    });
  }

  for (const marker of sceneMarkers) {
    marker.addEventListener('click', () => activateSite(marker.dataset.site));
  }
  for (const stop of routeStops) stop.addEventListener('click', () => openSite(stop.dataset.stop));
  fieldButton.addEventListener('click', () => openSite('field'));

  async function startExperiment(scenario, button) {
    if (loadingExperiment) return;
    const source = openPanel;
    const sourceWasOpen = Boolean(source?.open);
    loadingExperiment = true;
    if (button) button.disabled = true;
    experimentError.hidden = true;
    try {
      if (scenario === 'fleet' && !fleetReady) {
        const { connectFleet } = await import('./fleet.js');
        connectFleet(fleetDialog, markTask);
        fleetReady = true;
      } else if (scenario !== 'fleet' && !showTrafficScenario) {
        const { connectTraffic } = await import('./traffic-lab.js');
        showTrafficScenario = connectTraffic(trafficDialog, markTask);
      }
    } catch (error) {
      console.warn('The traffic experiment could not start.', error);
      if (sourceWasOpen) experimentError.hidden = false;
      else hint.textContent = 'The experiment could not load. Try the marker again.';
      return;
    } finally {
      loadingExperiment = false;
      if (button) button.disabled = false;
    }
    if (sourceWasOpen ? (openPanel !== source || !source.open) : openPanel?.open) return;
    lastExperiment = button ?? experimentButtons.find(entry => entry.dataset.experiment === scenario);
    if (sourceWasOpen) source.close();
    openPanel = null;
    openSite(scenario === 'fleet' ? 'fleet' : 'traffic');
    if (scenario !== 'fleet') showTrafficScenario(scenario);
  }

  for (const button of experimentButtons) {
    button.addEventListener('click', () => startExperiment(button.dataset.experiment, button));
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
    const label = signal.phase === 'requested' ? 'Waiting for WALK' : signal.phase === 'walk'
      ? (signal.remaining > 0 ? `WALK · ${Math.ceil(signal.remaining)} s` : 'Clear the crossing')
      : 'Pedestrian signal';
    if (signalLabel.textContent !== label) signalLabel.textContent = label;
    if (signalMarker.dataset.phase !== signal.phase) signalMarker.dataset.phase = signal.phase;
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
    if (!openPanel?.open) {
      const phase = signal.phase;
      const wasCleared = signal.cleared;
      advanceCrosswalk(signal, player, elapsed, !reducedMotion.matches);
      if (signal.cleared && !wasCleared) markTask('crossing');
      if (phase !== signal.phase || wasCleared !== signal.cleared) {
        refreshPrompt();
        needsRender = true;
      }
    }
    const ambient = !openPanel?.open && (!reducedMotion.matches || signal.phase !== 'idle');
    const interval = view.clientWidth < 760 ? 31 : 15;
    if (needsRender || (now - lastPaint >= interval && (ambient || now - lastMove < 650))) {
      const renderElapsed = lastPaint ? Math.min(0.1, (now - lastPaint) / 1000) : elapsed;
      graphics.render(player, moving, renderElapsed, now / 1000, signal);
      paintMarkers();
      needsRender = false;
      lastPaint = now;
    }
    frame = requestAnimationFrame(animate);
  }

  refreshPrompt();
  graphics.render(player, false, 0, 0, signal);
  paintMarkers();
  loading.hidden = true;
  frame = requestAnimationFrame(animate);
}
