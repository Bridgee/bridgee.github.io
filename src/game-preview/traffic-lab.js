import {
  advanceRamp, advanceRing, brakeOnRing, makeRamp, makeRing, rampGap, rampGoal,
  releaseRamp, ringQueues, toggleGapRequest,
} from './traffic-models.js';
import { makeTrafficStage } from './traffic-stage.js';

const fixedStep = 1 / 40;

export function connectTraffic(dialog) {
  const node = selector => dialog.querySelector(selector);
  const canvas = node('#traffic-canvas');
  const fallback = node('#traffic-visual-fallback');
  const headline = node('#traffic-title');
  const description = node('#traffic-description');
  const ringPanel = node('[data-scenario="ring"]');
  const rampPanel = node('[data-scenario="ramp"]');
  const readout = node('#traffic-status');
  const pause = node('#traffic-pause');
  const reset = node('#traffic-reset');
  const brake = node('#traffic-brake');
  const smoothing = node('#traffic-smoothing');
  const release = node('#traffic-release');
  const request = node('#traffic-request');
  const ringSpeed = node('#ring-mean');
  const ringSlow = node('#ring-slow');
  const ringReach = node('#ring-reach');
  const rampMerged = node('#ramp-merged');
  const rampWait = node('#ramp-wait');
  const rampWindow = node('#ramp-gap');

  let stage;
  let mode = 'ring';
  let model = makeRing();
  let paused = false;
  let frame = 0;
  let previous = null;
  let remainder = 0;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function setText(element, value) {
    const label = String(value);
    if (element.textContent !== label) element.textContent = label;
  }

  function setPressed(button, pressed) {
    const value = String(pressed);
    if (button.getAttribute('aria-pressed') !== value) button.setAttribute('aria-pressed', value);
  }

  function redraw() {
    stage?.paint(mode, model);
  }

  function updateReadouts() {
    if (mode === 'ring') {
      const queues = ringQueues(model);
      setText(ringSpeed, queues.meanSpeed.toFixed(1));
      setText(ringSlow, queues.slow);
      setText(ringReach, queues.reached);
      brake.disabled = model.triggered;
      setPressed(smoothing, model.smooth);
    } else {
      const pending = model.requestUntil > model.elapsed;
      const gap = rampGap(model);
      setText(rampMerged, model.merged);
      setText(rampWait, model.waiting.toFixed(1));
      setText(rampWindow, gap.open ? 'Open' : 'Occupied');
      rampWindow.dataset.open = String(gap.open);
      release.disabled = Boolean(model.ramp || model.launched >= rampGoal);
      request.disabled = model.merged >= rampGoal;
      setPressed(request, pending);
    }
    setText(pause, paused ? 'Resume' : 'Pause');
  }

  function step() {
    if (mode === 'ring') {
      advanceRing(model, fixedStep);
      return;
    }

    const before = model.merged;
    const waiting = Boolean(model.ramp && model.ramp.progress >= 1);
    const wasYielding = model.yielding !== null;
    advanceRamp(model, fixedStep);
    if (model.merged > before) {
      setText(readout, model.merged === rampGoal
        ? 'All three vehicles merged. Reset to try the same traffic without requesting a gap.'
        : `Vehicle ${model.merged} merged. Release the next ramp vehicle when ready.`);
    } else if (!waiting && model.ramp?.progress >= 1) {
      setText(readout, 'The ramp vehicle is waiting at the merge point for an open gap.');
    } else if (!wasYielding && model.yielding !== null) {
      setText(readout, 'A mainline vehicle is slowing to open a gap.');
    }
  }

  function loop(now) {
    if (!dialog.open) return;
    const dt = previous === null ? 0 : Math.min(0.1, (now - previous) / 1000);
    previous = now;
    if (!paused) {
      remainder += dt;
      while (remainder >= fixedStep) {
        step();
        remainder -= fixedStep;
      }
      redraw();
      updateReadouts();
    }
    frame = requestAnimationFrame(loop);
  }

  function restart(smooth = false) {
    model = mode === 'ring' ? makeRing(smooth) : makeRamp();
    previous = null;
    remainder = 0;
    setText(readout, mode === 'ring'
      ? (smooth ? 'Smoother following is on. Brake one car to repeat the same disturbance.' : 'Brake one car, then follow the orange cluster upstream.')
      : 'Release a ramp vehicle to approach the merge. Request a gap to ask a mainline vehicle to yield.');
    redraw();
    updateReadouts();
  }

  function setPaused(value) {
    paused = value;
    previous = null;
    updateReadouts();
  }

  function applyBrake() {
    if (mode !== 'ring' || model.triggered) return;
    brakeOnRing(model);
    setPaused(false);
    setText(readout, 'Brake applied. Cars move clockwise, and the leading edge of the slowdown spreads upstream.');
  }

  function launch() {
    if (mode !== 'ramp' || !releaseRamp(model)) return;
    setPaused(false);
    setText(readout, 'Vehicle released. The ramp car checks for clearance at the merge point.');
  }

  function askForGap() {
    if (mode !== 'ramp' || model.merged >= rampGoal) return;
    toggleGapRequest(model);
    setPaused(false);
    setText(readout, model.requestUntil > model.elapsed ? 'Gap requested from the next approaching mainline vehicle.' : 'Gap request canceled.');
  }

  brake.addEventListener('click', applyBrake);
  release.addEventListener('click', launch);
  request.addEventListener('click', askForGap);
  smoothing.addEventListener('click', () => restart(!model.smooth));
  pause.addEventListener('click', () => setPaused(!paused));
  reset.addEventListener('click', () => restart(mode === 'ring' && model.smooth));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const key = event.key.toLowerCase();
    if (mode === 'ring' && key === 'b') applyBrake();
    else if (mode === 'ramp' && key === 'r') launch();
    else if (mode === 'ramp' && key === 'g') askForGap();
    else return;
    event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    previous = null;
  });

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stage = null;
    canvas.hidden = true;
    fallback.hidden = false;
  });
  new ResizeObserver(() => {
    if (!dialog.open || !stage) return;
    stage.resize(mode);
    redraw();
  }).observe(canvas);

  return function openScenario(scenario) {
    cancelAnimationFrame(frame);
    mode = scenario;
    const isRing = mode === 'ring';
    dialog.dataset.mode = mode;
    ringPanel.hidden = !isRing;
    rampPanel.hidden = isRing;
    setText(headline, isRing ? 'Ring-road shock wave' : 'Cooperative ramp merge');
    setText(description, isRing
      ? 'Compare how far the same braking disturbance travels with two following rules.'
      : 'Merge three ramp vehicles. Compare their waiting time with and without mainline cooperation.');

    if (!stage && fallback.hidden) {
      try {
        stage = makeTrafficStage(canvas);
      } catch (error) {
        console.warn('The traffic visualization could not initialize.', error);
        canvas.hidden = true;
        fallback.hidden = false;
      }
    }
    stage?.resize(mode);
    paused = reducedMotion.matches;
    restart();
    frame = requestAnimationFrame(loop);
  };
}
