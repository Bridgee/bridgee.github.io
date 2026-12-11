import { advanceCrosswalk, makeCrosswalk, requestCrossing } from './crosswalk.js';
import { advanceShuttleTrial, makeShuttleTrial } from './shuttle-trial.js';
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
const driveResults = {
  passed: ['Trial complete', 'You yielded for pedestrians, completed the loop, and parked inside the bay.'],
  'missed-signal': ['You passed the stop line', 'Brake sooner and come to a full stop inside the yellow approach. Wait for GO before moving.'],
  'missed-bay': ['You passed the parking bay', 'Slow down when PARK appears, then roll forward and stop inside the yellow outline.'],
};

export async function runPreview() {
  const view = document.querySelector('#world-view');
  const shell = view.closest('main');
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
  const pinButtons = [...document.querySelectorAll('[data-pin]')];
  const signalMarker = view.querySelector('[data-site="crossing"]');
  const signalLabel = signalMarker.querySelector('[data-marker-label]');
  const driveHud = document.querySelector('#drive-hud');
  const driveInstruction = document.querySelector('#drive-instruction');
  const driveSignal = document.querySelector('#drive-signal');
  const driveSpeed = document.querySelector('#drive-speed');
  const driveControls = document.querySelector('#drive-controls');
  const driveExit = document.querySelector('#exit-drive');
  const driveResult = document.querySelector('#dialog-drive-result');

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
  let pinned = null;
  let trial = null;
  let trialOrigin = null;
  const keys = new Set();
  const pointers = new Map();
  const visited = new Set();
  const completed = new Set();
  const signal = makeCrosswalk();

  function updateObjective() {
    objective.textContent = pinned ? `Pinned · ${sites[fieldTasks[pinned].site].name}`
      : completed.size === Object.keys(fieldTasks).length
      ? 'Field log complete'
      : visited.has('lab')
        ? 'Explore the outdoor test pads and field log'
        : visited.has('pixel')
          ? 'Try the pedestrian signal on the way to the Lab'
          : 'Follow the path to the Research Lab';
  }

  function pinTask(id) {
    pinned = id;
    for (const button of pinButtons) {
      const active = button.dataset.pin === id;
      button.setAttribute('aria-pressed', String(active));
      button.textContent = active ? 'Unpin' : 'Pin';
      button.setAttribute('aria-label', `${button.textContent} ${fieldTasks[button.dataset.pin].name}`);
    }
    for (const marker of sceneMarkers) marker.classList.toggle('is-pinned', marker.dataset.site === fieldTasks[id]?.site);
    updateObjective();
    refreshPrompt();
  }

  function markTask(id) {
    if (!fieldTasks[id] || completed.has(id)) return;
    completed.add(id);
    const task = document.querySelector(`[data-field-task="${id}"]`);
    task.classList.add('is-complete');
    task.querySelector('.field-check').textContent = '✓';
    task.querySelector('.field-state').textContent = 'Done';
    task.querySelector('.pin-task').hidden = true;
    const count = Object.keys(fieldTasks).length;
    fieldCount.textContent = `${completed.size}/${count}`;
    fieldButton.setAttribute('aria-label', `Open field log, ${completed.size} of ${count} complete`);
    if (pinned === id) pinTask(null);
    else updateObjective();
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
    let guidance = prompt;
    const destination = fieldTasks[pinned]?.site;
    if (destination && destination !== current) {
      const dx = sites[destination].x - player.x;
      const dz = sites[destination].z - player.z;
      guidance = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '→ Walk east' : '← Walk west')
        : (dz > 0 ? '↓ Walk south' : '↑ Walk north');
    }
    if (hint.textContent !== guidance) hint.textContent = guidance;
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
    if (trial) leaveTrial();
    operational = false;
    cancelAnimationFrame(frame);
    clearInput();
    loading.hidden = true;
    fallback.hidden = false;
    view.dataset.unavailable = 'true';
    document.querySelector('#movement-controls').hidden = true;
    document.querySelector('#desktop-controls').hidden = true;
    for (const marker of sceneMarkers) marker.hidden = true;
    for (const button of pinButtons) button.disabled = true;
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
      if (id === 'shuttle') trialOrigin = document.activeElement;
      openSite(id);
    }
  }

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () => {
      if (openPanel === dialog) {
        openPanel = null;
        clearInput();
      }
    });
  }

  for (const marker of sceneMarkers) {
    marker.addEventListener('click', () => activateSite(marker.dataset.site));
  }
  for (const stop of routeStops) stop.addEventListener('click', () => openSite(stop.dataset.stop));
  fieldButton.addEventListener('click', () => openSite('field'));
  for (const button of pinButtons) button.addEventListener('click', () => {
    pinTask(pinned === button.dataset.pin ? null : button.dataset.pin);
    openPanel.close();
    view.focus({ preventScroll: true });
  });

  function paintTrial() {
    const waiting = trial.phase === 'approach' || trial.phase === 'yield' || trial.phase === 'missed-signal';
    const parking = trial.phase === 'park' || trial.phase === 'passed' || trial.phase === 'missed-bay';
    const status = waiting ? 'STOP' : parking ? 'PARK' : 'GO';
    const message = trial.phase === 'yield' ? `Hold still for green · ${Math.ceil(trial.remaining)} s`
      : waiting ? 'Brake inside the yellow approach.'
      : parking ? 'Stop inside the yellow bay.'
      : 'Finish the loop and watch for the parking bay.';
    if (driveInstruction.textContent !== message) driveInstruction.textContent = message;
    if (driveSignal.textContent !== status) {
      driveSignal.textContent = status;
      driveSignal.dataset.phase = waiting ? 'red' : parking ? 'park' : 'green';
    }
    const speed = String(Math.round(trial.speed * 3.6));
    if (driveSpeed.textContent !== speed) driveSpeed.textContent = speed;
  }

  function setDriving(driving) {
    driveHud.hidden = !driving;
    driveExit.hidden = !driving;
    driveControls.hidden = !driving;
    shell.toggleAttribute('data-driving', driving);
    buttons.find(button => button.dataset.direction === 'up').setAttribute('aria-label', driving ? 'Accelerate' : 'Move up');
    buttons.find(button => button.dataset.direction === 'down').setAttribute('aria-label', driving ? 'Brake' : 'Move down');
    needsRender = true;
  }

  function startTrial() {
    openPanel?.close();
    openPanel = null;
    clearInput();
    trial = makeShuttleTrial();
    setDriving(true);
    paintTrial();
    driveExit.focus({ preventScroll: true });
  }

  function leaveTrial() {
    openPanel?.close();
    openPanel = null;
    clearInput();
    trial = null;
    setDriving(false);
    refreshPrompt();
    if (trialOrigin instanceof HTMLElement && trialOrigin !== document.body && !trialOrigin.hidden) {
      trialOrigin.focus({ preventScroll: true });
    } else fieldButton.focus({ preventScroll: true });
    trialOrigin = null;
  }

  function drive(accelerating, braking, elapsed) {
    advanceShuttleTrial(trial, accelerating, braking, elapsed);
    paintTrial();
    const result = driveResults[trial.phase];
    if (!result) return;
    if (trial.phase === 'passed') markTask('shuttle');
    document.querySelector('#drive-result-title').textContent = result[0];
    document.querySelector('#drive-result-detail').textContent = result[1];
    openSite('drive-result');
    needsRender = true;
  }

  document.querySelector('#start-drive').addEventListener('click', startTrial);
  document.querySelector('#retry-drive').addEventListener('click', startTrial);
  document.querySelector('#leave-drive-result').addEventListener('click', leaveTrial);
  driveExit.addEventListener('click', leaveTrial);
  driveResult.addEventListener('cancel', event => {
    event.preventDefault();
    leaveTrial();
  });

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
    if (trial || (sourceWasOpen ? (openPanel !== source || !source.open) : openPanel?.open)) return;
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
    } else if (pinned) refreshPrompt();
  }

  function step(direction) {
    if (!operational || openPanel?.open) return;
    if (trial) {
      drive(direction === 'up', direction === 'down', 0.095);
      return;
    }
    const [x, z] = vectors[direction];
    movePlayer(player, x, z, 0.095);
    updateInteraction();
    lastMove = performance.now();
  }

  window.addEventListener('keydown', event => {
    if (!operational || openPanel?.open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (trial && key === 'escape') {
      event.preventDefault();
      leaveTrial();
    } else if (keyboard[key]) {
      event.preventDefault();
      keys.add(key);
    } else if (!trial && key === ' ' && !(event.target instanceof Element && event.target.closest('button, a'))) {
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
      button.hidden = Boolean(trial) || x < 63 || x > view.clientWidth - 63 || y < 78 || y > view.clientHeight - 92;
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
    if (!openPanel?.open && (trial || keys.size || pointers.size)) {
      const pressed = new Set([...keys].map(key => keyboard[key]));
      for (const { direction } of pointers.values()) pressed.add(direction);
      if (trial) {
        drive(pressed.has('up'), pressed.has('down'), elapsed);
      } else if (pressed.size) {
        const x = Number(pressed.has('right')) - Number(pressed.has('left'));
        const z = Number(pressed.has('down')) - Number(pressed.has('up'));
        moving = movePlayer(player, x, z, elapsed);
        if (moving) lastMove = now;
        updateInteraction();
      }
    }
    if (!trial && !openPanel?.open) {
      const phase = signal.phase;
      const wasCleared = signal.cleared;
      advanceCrosswalk(signal, player, elapsed, !reducedMotion.matches);
      if (signal.cleared && !wasCleared) markTask('crossing');
      if (phase !== signal.phase || wasCleared !== signal.cleared) {
        refreshPrompt();
        needsRender = true;
      }
    }
    const ambient = !openPanel?.open && (trial || !reducedMotion.matches || signal.phase !== 'idle');
    const interval = view.clientWidth < 760 ? 31 : 15;
    if (needsRender || (now - lastPaint >= interval && (ambient || now - lastMove < 650))) {
      const renderElapsed = lastPaint ? Math.min(0.1, (now - lastPaint) / 1000) : elapsed;
      graphics.render(player, moving, renderElapsed, now / 1000, signal, trial);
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
