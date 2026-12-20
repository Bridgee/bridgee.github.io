import { advanceCrosswalk, crossingCue, crossingPoles, makeCrosswalk, requestCrossing, shuttleBlocksStep } from './crosswalk.js';
import { connectDistrictContent } from './district-content.js';
import { openGameSave } from './save.js';
import { speedBoostSeconds } from '../game/entities.js';
import { showGameNotification } from '../game/notifications.js';
import { advanceShuttleTrial, makeShuttleTrial, yieldStart } from './shuttle-trial.js';
import { canOccupy, fieldTasks, followWalkingRoute, mapBuildingNear, movePlayer, nearestSite, siteApproach, siteWalkTarget, sites, walkingRoute } from './world.js';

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

function covers(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function beginTap(event) {
  if (!event.isPrimary || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  return { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
}

function isTap(press, event) {
  const slop = event.pointerType === 'touch' ? 18 : 12;
  return press?.id === event.pointerId && event.timeStamp - press.time <= 500
    && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= slop;
}

export async function runPreview() {
  const view = document.querySelector('#world-view');
  const shell = view.closest('main');
  const savedGame = openGameSave();
  const restored = savedGame.progress;
  const content = connectDistrictContent(shell, scheduleProgressSave, refreshPrompt);
  const canvas = document.querySelector('#world-canvas');
  const fallback = document.querySelector('#world-fallback');
  const loading = document.querySelector('#world-loading');
  const action = document.querySelector('#world-action');
  const hint = document.querySelector('#interaction-hint');
  const walkingHint = document.querySelector('#walking-hint');
  const nearbyAction = document.querySelector('#nearby-action');
  const objective = document.querySelector('#route-objective');
  const sceneMarkers = [...view.querySelectorAll('[data-site]')];
  const markerById = Object.fromEntries(sceneMarkers.map(marker => [marker.dataset.site, marker]));
  const markerSizes = new Map();
  const buttons = [...document.querySelectorAll('[data-direction]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fleetDialog = document.querySelector('#dialog-fleet');
  const trafficDialog = document.querySelector('#dialog-traffic');
  const worldControls = [...view.querySelectorAll('[data-world-control]')].map(button => {
    const id = button.dataset.worldControl;
    const mode = id === 'gap' ? 'ramp' : 'fleet';
    const source = id === 'gap' ? trafficDialog.querySelector('#traffic-request')
      : fleetDialog.querySelector(`button[data-phase="${id.at(-1)}"]`);
    button.addEventListener('click', () => source.click());
    return { button, source, id, mode };
  });
  const mapButton = document.querySelector('#open-district-map');
  const mapPlayers = [...document.querySelectorAll('[data-map-player]')];
  const mapRoutes = [...document.querySelectorAll('[data-map-route]')];
  const mapWalks = [...document.querySelectorAll('[data-map-walk]')];
  const mapSites = [...document.querySelectorAll('[data-map-site]')];
  const directory = document.querySelector('#dialog-district');
  const districtDrawing = directory.querySelector('.district-map-drawing');
  const mapHint = directory.querySelector('#district-map-hint');
  const mapInstructions = mapHint.textContent;
  const clearWaypoint = document.querySelector('#clear-waypoint');
  const walkToPin = document.querySelector('#walk-to-pin');
  const nextTaskButton = document.querySelector('#pin-next-task');
  const finishedLog = document.querySelector('#field-log-complete');
  const saveStatus = document.querySelector('#save-status');
  const resetOpen = document.querySelector('#show-reset-progress');
  const resetConfirmation = document.querySelector('#reset-progress-confirmation');
  const boostStatus = document.querySelector('#speed-boost');
  const markerExclusions = [...shell.querySelectorAll(
    '.wayfinder-intro, .portfolio-link, .district-instruments > *, .desktop-controls, .movement-controls button, .action-prompt :is(p, button)',
  )];
  let excludedRects = [];
  const fieldButton = document.querySelector('#open-field-log');
  const fieldCount = document.querySelector('#field-count');
  const pinButtons = [...document.querySelectorAll('[data-pin]')];
  const signalMarker = view.querySelector('[data-site="crossing"]');
  const signalLabel = signalMarker.querySelector('[data-marker-label]');
  const yieldNote = document.querySelector('#shuttle-yield-note');
  const driveHud = document.querySelector('#drive-hud');
  const driveInstruction = document.querySelector('#drive-instruction');
  const driveSignal = document.querySelector('#drive-signal');
  const driveSpeed = document.querySelector('#drive-speed');
  const driveControls = document.querySelector('#drive-controls');
  const driveExit = document.querySelector('#exit-drive');
  const driveResult = document.querySelector('#dialog-drive-result');
  const driveRecord = document.querySelector('#drive-record');
  const shuttleBest = document.querySelector('#shuttle-best');

  const player = restored.position;
  const visited = new Set(restored.visited);
  const completed = new Set(restored.completed);
  const collected = new Set(restored.collected);
  const records = restored.records;
  let current = nearestSite(player, collected);
  let openPanel = null;
  let frame = 0;
  let previous = 0;
  let lastMove = 0;
  let lastPaint = 0;
  let needsRender = true;
  let spawnPending = true;
  let operational = true;
  let resetFleet;
  let trafficControls;
  let activeExperiment;
  let loadingExperiment = false;
  let lastExperiment;
  let pinned = null;
  let waypoint = null;
  let waypointOrigin;
  let waypointRoute = [];
  let graphics;
  let walk = null;
  let groundPress = null;
  let mapPress = null;
  let hoveredSite = null;
  let trial = null;
  let trialOrigin = null;
  let saveTimer = 0;
  let restarting = false;
  let mapPosition = '';
  let shownBoost = 0;
  const keys = new Set();
  const pointers = new Map();
  const signal = makeCrosswalk();

  function showSaveStatus(status) {
    const message = status === 'changed' ? 'Another tab changed the save. Reload this page to resume saving.'
      : status === 'unavailable' ? 'This browser could not save your progress.' : 'Progress is saved in this browser.';
    if (saveStatus.textContent !== message) saveStatus.textContent = message;
    resetOpen.disabled = status !== 'ready';
  }

  function flushProgressSave() {
    if (!saveTimer || restarting) return;
    clearTimeout(saveTimer);
    saveTimer = 0;
    showSaveStatus(savedGame.write(JSON.stringify({
      position: player, collected: [...collected], visited: [...visited], completed: [...completed],
      pin: waypoint ? { site: waypoint, task: pinned } : null,
      exploration: content.explorationProgress(), records,
    })));
  }

  function scheduleProgressSave() {
    if (!saveTimer && !restarting && savedGame.status === 'ready') saveTimer = window.setTimeout(flushProgressSave, 650);
  }

  function closeAndWalk() {
    openPanel.close();
    openPanel = null;
    view.focus({ preventScroll: true });
  }

  function updateObjective() {
    const message = waypoint ? `Pinned · ${sites[waypoint].name}` : '';
    objective.textContent = message;
    objective.hidden = !message;
  }

  function pinDestination(destination, id = null, save = true) {
    pinned = id;
    waypoint = destination;
    waypointOrigin = null;
    for (const button of document.querySelectorAll('[data-pin], [data-waypoint]')) {
      const task = fieldTasks[button.dataset.pin];
      const active = task ? button.dataset.pin === id : button.dataset.waypoint === waypoint;
      button.setAttribute('aria-pressed', String(active));
      button.textContent = active ? 'Unpin' : 'Pin';
      button.setAttribute('aria-label', `${button.textContent} ${task?.name ?? sites[button.dataset.waypoint].name}`);
    }
    for (const marker of sceneMarkers) marker.classList.toggle('is-pinned', marker.dataset.site === waypoint);
    for (const marker of mapSites) marker.classList.toggle('is-pinned', marker.dataset.mapSite === waypoint);
    updateStationLights();
    clearWaypoint.hidden = waypoint === null;
    walkToPin.hidden = waypoint === null;
    updateObjective();
    refreshPrompt();
    if (save) scheduleProgressSave();
  }

  function showCompletedTask(id) {
    const task = document.querySelector(`[data-field-task="${id}"]`);
    task.classList.add('is-complete');
    task.querySelector('.field-check').textContent = '✓';
    task.querySelector('.field-state').textContent = 'Done';
    for (const marker of mapSites) {
      if (marker.dataset.mapTask === id) marker.classList.add('is-done');
    }
  }

  function updateFieldCount() {
    const count = Object.keys(fieldTasks).length;
    fieldCount.textContent = `${completed.size}/${count}`;
    fieldButton.setAttribute('aria-label', `Open traffic challenges, ${completed.size} of ${count} complete`);
    nextTaskButton.hidden = completed.size === count;
    finishedLog.hidden = completed.size !== count;
  }

  function markTask(id) {
    if (!Object.hasOwn(fieldTasks, id)) return;
    if (!completed.has(id)) {
      completed.add(id);
      showCompletedTask(id);
      updateFieldCount();
      updateStationLights();
      showGameNotification(`Challenge complete · ${fieldTasks[id].name}`, { duration: 2200 });
      scheduleProgressSave();
    }
    if (pinned === id) pinDestination(null);
    else updateObjective();
  }

  function updateStationLights() {
    graphics?.setStationLights(new Set([...completed].map(id => fieldTasks[id].site)), waypoint);
  }

  function signalPrompt() {
    if (signal.phase === 'requested') return 'Shuttle approaching. Wait for WALK.';
    if (signal.phase === 'walk' && signal.remaining <= 0) return 'Finish crossing. The shuttle is waiting.';
    if (signal.phase === 'walk' && (!signal.cleared || !completed.has('crossing'))) return 'WALK. Cross the stripes.';
    if (signal.cleared) return signal.phase === 'walk' ? 'Crossing logged. Signal still active.' : 'Crossing logged. Request WALK again.';
    return 'Request WALK at the pedestrian signal';
  }

  function refreshPrompt() {
    const site = sites[current];
    const prompt = current === 'crossing' ? signalPrompt() : site?.item ? site.name : site?.npc ? `Talk to ${site.name}` : site
      ? `Interact with ${site.name}`
      : 'Walk toward a marker to interact';
    let guidance = '';
    if (walk) {
      for (const route of mapRoutes) route.removeAttribute('points');
    } else if (waypoint && waypoint !== current) {
      if (!waypointOrigin || Math.hypot(player.x - waypointOrigin.x, player.z - waypointOrigin.z) > 0.62) {
        waypointRoute = walkingRoute(player, siteWalkTarget(sites[waypoint], player));
        waypointOrigin = { x: player.x, z: player.z };
        const path = [player, ...waypointRoute];
        graphics?.setGroundTrail(path, false);
        const points = path.map(point => `${point.x},${point.z}`).join(' ');
        for (const route of mapRoutes) route.setAttribute('points', points);
      }
      const next = waypointRoute[0] ?? siteWalkTarget(sites[waypoint], player);
      const dx = next.x - player.x;
      const dz = next.z - player.z;
      guidance = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '→ Walk east' : '← Walk west')
        : (dz > 0 ? '↓ Walk south' : '↑ Walk north');
    } else {
      for (const route of mapRoutes) route.removeAttribute('points');
      waypointOrigin = null;
      graphics?.setGroundTrail([], false);
    }
    const hasAction = Boolean(walk || canInteract());
    const signalActive = current === 'crossing' && signal.phase !== 'idle';
    const actionLabel = walk ? 'Stop walking' : prompt;
    const announcement = hasAction || signalActive ? actionLabel : guidance || prompt;
    if (hint.textContent !== announcement) hint.textContent = announcement;
    nearbyAction.hidden = !hasAction;
    walkingHint.hidden = Boolean(walk || (!guidance && !signalActive));
    if (hasAction) {
      const text = walk ? actionLabel : current === 'crossing' ? 'Request WALK' : site.name;
      if (nearbyAction.textContent !== text) nearbyAction.textContent = text;
      if (nearbyAction.getAttribute('aria-label') !== actionLabel) nearbyAction.setAttribute('aria-label', actionLabel);
    }
    const status = signalActive ? prompt : guidance;
    if (walkingHint.textContent !== status) walkingHint.textContent = status;
    updateSignalReadout(crossingCue(signal));
    const circleLabel = hasAction ? actionLabel : 'Interact';
    if (action.getAttribute('aria-label') !== circleLabel) action.setAttribute('aria-label', circleLabel);
    action.dataset.ready = String(hasAction);
    for (const button of sceneMarkers) button.dataset.nearby = String(button.dataset.site === current);
  }

  function updateSignalReadout(cue) {
    const atSignal = current === 'crossing' && !walk;
    const phase = atSignal ? cue.phase : 'idle';
    if (walkingHint.dataset.signal !== phase) walkingHint.dataset.signal = phase;
    if (phase === 'walk' && walkingHint.textContent !== cue.label) walkingHint.textContent = cue.label;
  }

  function clearInput() {
    keys.clear();
    pointers.clear();
    for (const button of buttons) button.classList.remove('is-pressed');
  }

  function startWalking(destination) {
    if (!graphics || !operational || trial || worldPaused()) return;
    const route = destination ? walkingRoute(player, destination) : [];
    if (!route.length) {
      showGameNotification('Choose an open spot on the ground.', { duration: 1700 });
      return;
    }
    if (Math.hypot(destination.x - player.x, destination.z - player.z) < 0.16) {
      stopWalking();
      return;
    }
    walk = { points: route, next: 0 };
    graphics.setWalkTarget(destination);
    view.focus({ preventScroll: true });
    paintWalkRoute();
    refreshPrompt();
    needsRender = true;
  }

  function stopWalking() {
    if (!walk) return;
    walk = null;
    waypointOrigin = null;
    graphics.setWalkTarget(null);
    paintWalkRoute();
    refreshPrompt();
    needsRender = true;
  }

  function revealFallback() {
    if (trial) leaveTrial();
    if (activeExperiment) openPanel.close();
    stopWalking();
    operational = false;
    cancelAnimationFrame(frame);
    clearInput();
    loading.hidden = true;
    fallback.hidden = false;
    view.dataset.unavailable = 'true';
    document.querySelector('#movement-controls').hidden = true;
    document.querySelector('#desktop-controls').hidden = true;
    for (const marker of sceneMarkers) marker.setAttribute('data-occluded', '');
    for (const button of pinButtons) button.disabled = true;
    for (const button of directory.querySelectorAll('[data-waypoint]')) button.disabled = true;
    nextTaskButton.disabled = true;
    walkToPin.disabled = true;
  }

  function openSite(id) {
    if (openPanel?.open) return;
    const panel = document.getElementById(`dialog-${id}`);
    if (!panel) return;

    stopWalking();
    clearInput();
    openPanel = panel;
    panel.showModal();
    if (panel === directory) directory.scrollTop = 0;
  }

  function visit(id) {
    if (!visited.has(id)) scheduleProgressSave();
    visited.add(id);
    if (waypoint === id && pinned === null) pinDestination(null);
    else updateObjective();
  }

  function interact(opener) {
    if (content.conversing) {
      content.advanceConversation();
      return;
    }
    if (!operational || trial || worldPaused()) return;
    if (walk) {
      stopWalking();
      view.focus({ preventScroll: true });
      return;
    }
    updateInteraction();
    if (canInteract()) activateSite(current, opener);
  }

  function canInteract() {
    return Boolean(current && (current !== 'crossing' || signal.phase === 'idle'));
  }

  function activateSite(id, opener = document.activeElement) {
    stopWalking();
    const site = sites[id];
    if (site.area || site.npc) {
      clearInput();
      visit(id);
      if (site.area) content.openArea(site, opener);
      else content.openConversation(markerById[id], site.npc, opener);
    } else if (site.item) {
      if (collected.has(id)) return;
      collected.add(id);
      content.collect(markerById[id], site.item);
      scheduleProgressSave();
      updateInteraction();
      needsRender = true;
    } else if (id === 'crossing' && operational) {
      requestCrossing(signal);
      refreshPrompt();
      needsRender = true;
    } else if (id === 'ring' || id === 'fleet' || id === 'merge') {
      startExperiment(id === 'merge' ? 'ramp' : id);
    } else {
      if (id === 'shuttle') {
        trialOrigin = opener;
        shuttleBest.hidden = records.shuttle === null;
        if (records.shuttle !== null) shuttleBest.textContent = `Best lap and park · ${records.shuttle.toFixed(2)} s`;
      }
      openSite(id);
    }
  }

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () => {
      if (openPanel === dialog) {
        openPanel = null;
        clearInput();
        if (activeExperiment) {
          leaveExperiment(dialog);
          view.focus({ preventScroll: true });
        }
      }
    });
  }

  for (const marker of sceneMarkers) {
    marker.addEventListener('click', () => {
      if (marker.getAttribute('aria-disabled') !== 'true') activateSite(marker.dataset.site, marker);
    });
  }
  fieldButton.addEventListener('click', () => openSite('field'));
  for (const button of pinButtons) button.addEventListener('click', () => {
    const id = button.dataset.pin;
    if (pinned === id) pinDestination(null);
    else pinDestination(fieldTasks[id].site, id);
    closeAndWalk();
  });

  nextTaskButton.addEventListener('click', () => {
    const unfinished = Object.entries(fieldTasks).filter(([id]) => !completed.has(id));
    const paths = unfinished.map(([id, task]) => {
      const route = walkingRoute(player, siteApproach(sites[task.site], player));
      const distance = route.reduce((total, point, i) => {
        const from = route[i - 1] ?? player;
        return total + Math.hypot(point.x - from.x, point.z - from.z);
      }, 0);
      return { id, site: task.site, distance: route.length ? distance : Infinity };
    });
    const closest = paths.sort((a, b) => a.distance - b.distance)[0];
    if (closest) {
      pinDestination(closest.site, closest.id);
      closeAndWalk();
    }
  });

  mapButton.addEventListener('click', () => openSite('district'));
  document.querySelector('#open-field-from-map').addEventListener('click', () => {
    directory.close();
    openPanel = null;
    openSite('field');
  });
  clearWaypoint.addEventListener('click', () => {
    pinDestination(null);
    document.querySelector('#open-field-from-map').focus();
  });
  walkToPin.addEventListener('click', () => {
    const destination = siteWalkTarget(sites[waypoint], player);
    closeAndWalk();
    startWalking(destination);
  });
  // The map closes on pointerup. Suppress the follow-up touch click so it
  // cannot activate a scene marker exposed underneath the departing map.
  districtDrawing.addEventListener('touchend', event => {
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
  districtDrawing.addEventListener('pointerdown', event => {
    // The ground rect covers the world. Only the SVG itself receives taps in the gutters.
    mapPress = event.target === districtDrawing ? null : beginTap(event);
  });
  districtDrawing.addEventListener('pointermove', event => {
    if (mapPress?.id === event.pointerId && !isTap(mapPress, event)) mapPress = null;
  });
  districtDrawing.addEventListener('pointerup', event => {
    if (mapPress?.id !== event.pointerId) return;
    const press = mapPress;
    mapPress = null;
    if (!operational || !directory.open || !isTap(press, event)) return;
    if (!districtDrawing.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
    const transform = districtDrawing.getScreenCTM();
    if (!transform) return;
    const marker = document.elementFromPoint(press.x, press.y)?.closest('[data-map-site], [data-map-building]');
    const point = new DOMPoint(press.x, press.y).matrixTransform(transform.inverse());
    // Exact dots (including people) win. Only a finger tap gets extra tolerance.
    const id = marker?.dataset.mapSite ?? marker?.dataset.mapBuilding
      ?? (event.pointerType === 'touch' ? mapBuildingNear(point.x, point.y, transform.a) : undefined);
    const destination = id ? siteWalkTarget(sites[id], player) : { x: point.x, z: point.y };
    if (!canOccupy(destination.x, destination.z)) {
      mapHint.textContent = 'Choose an open spot on the map.';
      return;
    }
    closeAndWalk();
    startWalking(destination);
  });
  for (const type of ['pointercancel', 'pointerleave']) {
    districtDrawing.addEventListener(type, event => {
      if (mapPress?.id === event.pointerId) mapPress = null;
    });
  }

  resetOpen.addEventListener('click', () => {
    resetConfirmation.hidden = false;
    document.querySelector('#cancel-reset-progress').focus();
  });
  document.querySelector('#cancel-reset-progress').addEventListener('click', () => {
    resetConfirmation.hidden = true;
    resetOpen.focus();
  });
  directory.addEventListener('close', () => {
    mapPress = null;
    resetConfirmation.hidden = true;
    mapHint.textContent = mapInstructions;
  });
  document.querySelector('#reset-progress').addEventListener('click', () => {
    const status = savedGame.write(JSON.stringify({ reset: Date.now() }));
    if (status === 'ready') {
      restarting = true;
      clearTimeout(saveTimer);
      window.location.reload();
    } else {
      resetConfirmation.hidden = true;
      showSaveStatus(status);
    }
  });
  window.addEventListener('pagehide', flushProgressSave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopWalking();
      flushProgressSave();
    }
  });
  directory.addEventListener('click', event => {
    const button = event.target.closest('[data-visit], [data-waypoint]');
    if (!button) return;
    if (button.dataset.visit) {
      directory.close();
      openPanel = null;
      activateSite(button.dataset.visit, mapButton);
    } else {
      const id = button.dataset.waypoint;
      pinDestination(waypoint === id ? null : id);
      if (waypoint) {
        directory.scrollTop = 0;
        walkToPin.focus({ preventScroll: true });
      }
    }
  });

  function paintTrial() {
    const waiting = trial.phase === 'approach' || trial.phase === 'yield' || trial.phase === 'missed-signal';
    const parking = trial.phase === 'park' || trial.phase === 'passed' || trial.phase === 'missed-bay';
    const status = waiting ? 'STOP' : parking ? 'PARK' : 'GO';
    const message = trial.phase === 'yield' ? `Hold still for green · ${Math.ceil(trial.remaining)} s`
      : waiting ? (trial.distance >= yieldStart - 0.16 && trial.speed > 0 ? 'Brake now. Stop before the stripes.' : 'Brake inside the yellow approach.')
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
    if (driving) graphics?.setGroundTrail([], false);
    else waypointOrigin = null;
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
    if (accelerating || trial.elapsed) trial.elapsed += elapsed;
    advanceShuttleTrial(trial, accelerating, braking, elapsed);
    paintTrial();
    const result = driveResults[trial.phase];
    if (!result) return;
    const passed = trial.phase === 'passed';
    driveRecord.hidden = !passed;
    if (passed) {
      markTask('shuttle');
      const newBest = records.shuttle === null || trial.elapsed < records.shuttle;
      if (newBest) records.shuttle = trial.elapsed;
      driveRecord.textContent = `Run ${trial.elapsed.toFixed(2)} s · ${newBest ? 'New best' : 'Best'} ${records.shuttle.toFixed(2)} s`;
      scheduleProgressSave();
    }
    document.querySelector('#drive-result-title').textContent = result[0];
    document.querySelector('#drive-result-detail').textContent = result[1];
    openSite('drive-result');
    needsRender = true;
  }

  document.querySelector('#start-drive').addEventListener('click', startTrial);
  document.querySelector('#retry-drive').addEventListener('click', startTrial);
  document.querySelector('#leave-drive-result').addEventListener('click', leaveTrial);
  driveExit.addEventListener('click', leaveTrial);
  driveResult.querySelector('.district-dialog-heading form').addEventListener('submit', event => {
    event.preventDefault();
    leaveTrial();
  });
  driveResult.addEventListener('cancel', event => {
    event.preventDefault();
    leaveTrial();
  });

  function drawExperiment(mode, model) {
    graphics?.setTrafficModel(mode, model);
  }

  function leaveExperiment(dialog) {
    if (!activeExperiment) return;
    activeExperiment = null;
    delete shell.dataset.experiment;
    dialog.removeAttribute('data-in-world');
    graphics.setExperiment(null);
    needsRender = true;
  }

  async function startExperiment(scenario, button) {
    if (loadingExperiment) return;
    const errorMessage = document.querySelector('#experiment-load-error');
    loadingExperiment = true;
    if (button) button.disabled = true;
    if (errorMessage) errorMessage.hidden = true;
    try {
      if (scenario === 'fleet' && !resetFleet) {
        const { connectFleet } = await import('./fleet.js');
        resetFleet = connectFleet(fleetDialog, markTask, records, scheduleProgressSave, drawExperiment);
      } else if (scenario !== 'fleet' && !trafficControls) {
        const { connectTraffic } = await import('./traffic-lab.js');
        trafficControls = connectTraffic(trafficDialog, markTask, records, scheduleProgressSave, drawExperiment);
      }
    } catch (error) {
      console.warn('The traffic experiment could not start.', error);
      if (button?.isConnected && content.popupOpen && errorMessage) errorMessage.hidden = false;
      else showGameNotification('The experiment could not load. Try the marker again.');
      return;
    } finally {
      loadingExperiment = false;
      if (button) button.disabled = false;
    }
    if (trial || openPanel?.open || content.conversing || (button ? !button.isConnected || !content.popupOpen : content.popupOpen)) return;
    lastExperiment = scenario;
    if (button) content.closePopup();
    const fleet = scenario === 'fleet';
    const dialog = fleet ? fleetDialog : trafficDialog;
    if (graphics && operational) {
      stopWalking();
      clearInput();
      openPanel = dialog;
      activeExperiment = scenario;
      shell.dataset.experiment = scenario;
      dialog.setAttribute('data-in-world', '');
      graphics.setExperiment(scenario);
      dialog.show();
      needsRender = true;
    } else openSite(fleet ? 'fleet' : 'traffic');
    if (fleet) resetFleet();
    else trafficControls.openScenario(scenario);
  }

  document.querySelector('#popup').addEventListener('click', event => {
    const button = event.target.closest('[data-experiment]');
    if (button) startExperiment(button.dataset.experiment, button);
  });
  for (const dialog of [trafficDialog, fleetDialog]) dialog.querySelector('[data-back-to-lab]').addEventListener('click', () => {
    dialog.close();
    openPanel = null;
    leaveExperiment(dialog);
    activateSite('lab');
    requestAnimationFrame(() => document.querySelector(`[data-experiment="${lastExperiment}"]`)?.focus());
  });

  content.restoreProgress(restored.exploration, restored.visited.map(id => sites[id]), restored.collected.map(id => markerById[id]));
  for (const id of completed) showCompletedTask(id);
  updateFieldCount();
  showSaveStatus(savedGame.status);
  pinDestination(restored.pin?.site ?? null, restored.pin?.task ?? null, false);
  paintMapPosition();

  try {
    const { createScene } = await import('./scene.js');
    graphics = createScene(canvas, view, reducedMotion);
    updateStationLights();
    waypointOrigin = null;
  } catch (error) {
    console.warn('The preview could not initialize WebGL.', error);
    revealFallback();
    return;
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    revealFallback();
  });
  canvas.addEventListener('pointerdown', event => {
    const press = beginTap(event);
    if (!press) return;
    groundPress = press;
    if (event.pointerType === 'touch') canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', event => {
    if (groundPress?.id !== event.pointerId) return;
    const press = groundPress;
    groundPress = null;
    if (!isTap(press, event)) return;
    if (activeExperiment === 'ring') {
      const car = graphics.pickRingCar(event.clientX, event.clientY);
      if (car !== null) trafficControls.brakeCar(car);
      return;
    }
    if (keys.size || pointers.size || trial || worldPaused()) return;
    const target = graphics.targetAt(event.clientX, event.clientY, collected);
    if (target?.site) {
      if (markerById[target.site].getAttribute('aria-disabled') !== 'true') activateSite(target.site, view);
    } else startWalking(target?.ground);
  });
  function setHoveredSite(id) {
    if (id === hoveredSite) return;
    if (hoveredSite) markerById[hoveredSite].removeAttribute('data-pointed');
    hoveredSite = id;
    if (id) markerById[id].setAttribute('data-pointed', '');
    canvas.classList.toggle('can-open-site', Boolean(id));
  }
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || groundPress || trial || worldPaused()) return;
    const id = graphics.targetAt(event.clientX, event.clientY, collected)?.site;
    setHoveredSite(id && markerById[id].getAttribute('aria-disabled') !== 'true' ? id : null);
  });
  canvas.addEventListener('pointercancel', () => { groundPress = null; });
  canvas.addEventListener('pointerleave', () => {
    groundPress = null;
    setHoveredSite(null);
  });
  function measureMarkerExclusions() {
    const origin = view.getBoundingClientRect();
    excludedRects = markerExclusions.map(element => element.getBoundingClientRect())
      .filter(rect => rect.width && rect.height)
      .map(rect => ({
        left: rect.left - origin.left, right: rect.right - origin.left,
        top: rect.top - origin.top, bottom: rect.bottom - origin.top,
      }));
    // The canvas stays full bleed. Keep projected labels away from display cutouts.
    const style = getComputedStyle(view);
    const left = parseFloat(style.getPropertyValue('--safe-left'));
    const right = parseFloat(style.getPropertyValue('--safe-right'));
    if (left) excludedRects.push({ left: 0, right: left, top: 0, bottom: origin.height });
    if (right) excludedRects.push({ left: origin.width - right, right: origin.width, top: 0, bottom: origin.height });
  }

  new ResizeObserver(() => {
    if (!operational) return;
    graphics.resize();
    measureMarkerExclusions();
    needsRender = true;
  }).observe(view);
  const markerExclusionResize = new ResizeObserver(() => {
    measureMarkerExclusions();
    needsRender = true;
  });
  for (const element of markerExclusions) markerExclusionResize.observe(element);
  const markerResize = new ResizeObserver(entries => {
    for (const { target } of entries) markerSizes.delete(target);
    needsRender = true;
  });
  for (const marker of sceneMarkers) if (marker.isConnected) markerResize.observe(marker);
  reducedMotion.addEventListener('change', () => { needsRender = true; });

  function updateInteraction() {
    const next = nearestSite(player, collected);
    if (next !== current) {
      current = next;
      refreshPrompt();
    } else if (waypoint && !walk) refreshPrompt();
  }

  function worldPaused() {
    return openPanel?.open || content.popupOpen || content.conversing;
  }

  function moveOnFoot(x, z, duration) {
    const before = { ...player };
    const moved = walk
      ? followWalkingRoute(player, walk, content.walkSpeed * duration)
      : movePlayer(player, x, z, duration, content.walkSpeed);
    if (moved && shuttleBlocksStep(signal, before, player)) {
      Object.assign(player, before);
      if (walk) {
        stopWalking();
        showGameNotification('Shuttle ahead. Walk around it.', { duration: 1600 });
      }
      return false;
    }
    if (walk && walk.next === walk.points.length) stopWalking();
    return moved;
  }

  function step(direction, duration = 0.095) {
    if (!operational || worldPaused()) return;
    if (trial) {
      drive(direction === 'up', direction === 'down', duration);
      return;
    }
    stopWalking();
    const [x, z] = vectors[direction];
    if (moveOnFoot(x, z, duration)) scheduleProgressSave();
    updateInteraction();
    lastMove = performance.now();
  }

  window.addEventListener('keydown', event => {
    if (activeExperiment && event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      openPanel.close();
      return;
    }
    if (openPanel?.open || content.popupOpen || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (content.conversing) {
      if ((key === 'e' || key === ' ') && !event.target.closest?.('#end-conversation')) {
        event.preventDefault();
        if (!event.repeat) content.advanceConversation();
      }
      return;
    }
    if (!operational) return;
    // Space is the nearby action in the district, even if a destination still has focus.
    const target = event.target;
    const worldSpace = key === ' ' && (!target.closest?.('button, a') || target.closest?.('[data-site]'));
    if (trial && key === 'escape') {
      event.preventDefault();
      leaveTrial();
    } else if (walk && key === 'escape') {
      event.preventDefault();
      stopWalking();
    } else if (keyboard[key]) {
      event.preventDefault();
      if (!event.repeat) {
        stopWalking();
        view.focus({ preventScroll: true });
        keys.add(key);
      }
    } else if (!trial && (key === 'e' || worldSpace)) {
      event.preventDefault();
      if (!event.repeat) interact(view);
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', clearInput);
  action.addEventListener('click', () => interact(action));
  nearbyAction.addEventListener('click', () => interact(nearbyAction));
  document.addEventListener('selectstart', event => {
    if (!event.target.closest?.('.district-window-body, .dialogue-text, input, textarea')) event.preventDefault();
  });
  document.addEventListener('contextmenu', event => {
    if (event.target.closest?.('#world-canvas, .movement-controls, .district-dialogue .world-action, .action-prompt, .district-map-panel svg')) {
      event.preventDefault();
    }
  });

  for (const button of buttons) {
    const direction = button.dataset.direction;
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || worldPaused()) return;
      stopWalking();
      pointers.set(event.pointerId, { direction, time: performance.now(), applied: 0 });
      button.setPointerCapture(event.pointerId);
      button.classList.add('is-pressed');
    });

    function release(event, tap = false) {
      const pointer = pointers.get(event.pointerId);
      if (tap && pointer && performance.now() - pointer.time < 105 && pointer.applied < 0.095) {
        step(direction, 0.095 - pointer.applied);
      }
      pointers.delete(event.pointerId);
      if (![...pointers.values()].some(input => input.direction === direction)) button.classList.remove('is-pressed');
    }

    button.addEventListener('pointerup', event => release(event, true));
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('click', event => {
      if (!event.detail) step(direction);
    });
  }

  function paintMarkers() {
    const maxX = view.clientWidth;
    const maxY = view.clientHeight;
    const cue = crossingCue(signal);
    if (signalLabel.textContent !== cue.label) {
      signalLabel.textContent = cue.label;
      markerSizes.delete(signalMarker);
    }
    if (signalMarker.dataset.phase !== cue.phase) {
      signalMarker.dataset.phase = cue.phase;
      signalMarker.setAttribute('aria-disabled', String(cue.phase !== 'idle'));
    }
    const signalTitle = cue.phase === 'idle' ? 'Request WALK at the pedestrian signal' : cue.label;
    if (signalMarker.getAttribute('aria-label') !== signalTitle) signalMarker.setAttribute('aria-label', signalTitle);
    updateSignalReadout(cue);

    const candidates = [];
    const pole = crossingPoles[siteApproach(sites.crossing, player) === sites.crossing ? 0 : 1];
    const signalAnchor = { labelX: pole.x, labelY: 1.84, labelZ: pole.z };
    for (const button of sceneMarkers) {
      const id = button.dataset.site;
      if (trial || activeExperiment || collected.has(id)
        || (button === signalMarker && current === 'crossing' && !walk && cue.phase !== 'idle')) continue;
      const site = sites[id];
      const distance = Math.hypot(player.x - site.x, player.z - site.z);
      if (site.item && distance > 3.7) continue;
      const point = graphics.project(button === signalMarker ? signalAnchor : site);
      const x = Math.round(point.x);
      const y = Math.round(point.y);
      if (!markerSizes.has(button)) markerSizes.set(button, { width: button.offsetWidth, height: button.offsetHeight });
      const { width, height } = markerSizes.get(button);
      const rect = { left: x - width / 2 - 4, right: x + width / 2 + 4, top: y - height - 4, bottom: y + 5 };
      if (rect.left < 0 || rect.right > maxX || rect.top < 0 || rect.bottom > maxY) continue;
      const priority = Number(id === waypoint) + Number(id === current) * 2 + Number(button === document.activeElement) * 4;
      candidates.push({ button, x, y, rect, priority, distance });
    }
    candidates.sort((a, b) => b.priority - a.priority || a.distance - b.distance);
    const visible = new Map();
    const feet = graphics.project({ labelX: player.x, labelY: 0.08, labelZ: player.z });
    const head = graphics.project({ labelX: player.x, labelY: 1.3, labelZ: player.z });
    const halfWidth = Math.max(6, (feet.y - head.y) * 0.29);
    const occupied = [...excludedRects, {
      left: feet.x - halfWidth, right: feet.x + halfWidth, top: head.y, bottom: feet.y,
    }];
    for (const candidate of candidates) {
      if (occupied.some(rect => covers(candidate.rect, rect))) continue;
      occupied.push(candidate.rect);
      visible.set(candidate.button, candidate);
    }
    for (const button of sceneMarkers) {
      const marker = visible.get(button);
      button.toggleAttribute('data-occluded', !marker);
      if (!marker) continue;
      button.style.left = `${marker.x}px`;
      button.style.top = `${marker.y}px`;
    }

    paintMapPosition();
    for (const { button, source, id, mode } of worldControls) {
      button.hidden = activeExperiment !== mode;
      if (button.hidden) continue;
      const { x, y } = graphics.projectTrafficControl(id);
      button.style.left = `${Math.round(x)}px`;
      button.style.top = `${Math.round(y)}px`;
      if (button.disabled !== source.disabled) button.disabled = source.disabled;
      const pressed = source.getAttribute('aria-pressed') ?? 'false';
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  }

  function paintMapPosition() {
    const x = player.x.toFixed(2);
    const z = player.z.toFixed(2);
    const position = `${x}:${z}`;
    if (position === mapPosition) return;
    mapPosition = position;
    for (const marker of mapPlayers) {
      marker.setAttribute('cx', x);
      marker.setAttribute('cy', z);
    }
    if (walk) paintWalkRoute();
  }

  function paintWalkRoute() {
    if (!walk) {
      for (const path of mapWalks) path.removeAttribute('points');
      graphics?.setGroundTrail([], false);
      return;
    }
    const path = [player, ...walk.points.slice(walk.next)];
    graphics.setGroundTrail(path, true);
    const points = path.map(point => `${point.x.toFixed(3)},${point.z.toFixed(3)}`).join(' ');
    for (const path of mapWalks) path.setAttribute('points', points);
  }

  function animate(now) {
    const elapsed = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    previous = now;
    if (spawnPending && !document.hidden) {
      graphics.startSpawn(player, now / 1000);
      spawnPending = false;
      needsRender = true;
    }
    const boost = speedBoostSeconds(now);
    if (boost !== shownBoost) {
      boostStatus.hidden = boost === 0;
      if (boost) boostStatus.textContent = `Boost ${boost}s`;
      if (Boolean(boost) !== Boolean(shownBoost)) measureMarkerExclusions();
      shownBoost = boost;
    }
    let moving = false;
    if (!worldPaused() && (trial || walk || keys.size || pointers.size)) {
      const pressed = new Set([...keys].map(key => keyboard[key]));
      for (const pointer of pointers.values()) {
        pressed.add(pointer.direction);
        pointer.applied += elapsed;
      }
      if (trial) {
        drive(pressed.has('up'), pressed.has('down'), elapsed);
      } else {
        const x = Number(pressed.has('right')) - Number(pressed.has('left'));
        const z = Number(pressed.has('down')) - Number(pressed.has('up'));
        moving = moveOnFoot(x, z, elapsed);
        if (moving) {
          lastMove = now;
          scheduleProgressSave();
        }
        updateInteraction();
      }
    }
    if (!trial && !worldPaused()) {
      const phase = signal.phase;
      const timeRemaining = signal.remaining;
      const wasCleared = signal.cleared;
      advanceCrosswalk(signal, player, elapsed, !reducedMotion.matches);
      if (yieldNote.hidden === signal.yieldingToPlayer) yieldNote.hidden = !signal.yieldingToPlayer;
      if (signal.cleared && !wasCleared) markTask('crossing');
      if (phase !== signal.phase || wasCleared !== signal.cleared || (timeRemaining > 0 && signal.remaining === 0)) {
        refreshPrompt();
        needsRender = true;
      }
    }
    const ambient = graphics.spawnActive || activeExperiment || (!worldPaused() && (trial || !reducedMotion.matches || signal.phase !== 'idle'));
    const interval = view.clientWidth < 760 ? 31 : 15;
    if (needsRender || (now - lastPaint >= interval && (ambient || now - lastMove < 650))) {
      const renderElapsed = lastPaint ? Math.min(0.1, (now - lastPaint) / 1000) : elapsed;
      graphics.render(player, moving, renderElapsed, now / 1000, signal, trial, collected);
      paintMarkers();
      needsRender = false;
      lastPaint = now;
    }
    frame = requestAnimationFrame(animate);
  }

  refreshPrompt();
  graphics.render(player, false, 0, performance.now() / 1000, signal, null, collected);
  paintMarkers();
  loading.hidden = true;
  frame = requestAnimationFrame(animate);
}
