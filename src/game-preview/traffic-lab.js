import {
  advanceRamp, advanceRing, assistRing, brakeOnRing, makeRamp, makeRing, rampGap, rampGoal,
  releaseRamp, ringQueues, toggleGapRequest,
} from './traffic-models.js';
import { makeTrafficStage } from './traffic-stage.js';

const fixedStep = 1 / 40;
const comparisonSeconds = 12;

export function connectTraffic(dialog, onGoal, records, onRecord) {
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
  const assist = node('#traffic-assist');
  const smoothing = node('#traffic-smoothing');
  const release = node('#traffic-release');
  const request = node('#traffic-request');
  const ringSpeed = node('#ring-mean');
  const ringSlow = node('#ring-slow');
  const ringReach = node('#ring-reach');
  const comparison = node('#ring-comparison');
  const rampMerged = node('#ramp-merged');
  const rampRolling = node('#ramp-rolling');
  const rampWait = node('#ramp-wait');
  const rampWindow = node('#ramp-gap');
  const rampBest = node('#ramp-best');

  let stage;
  let mode = 'ring';
  let model = makeRing();
  let paused = false;
  let frame = 0;
  let previous = null;
  let remainder = 0;
  let ringLogged = false;
  let ringRun;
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

  function showComparison(car, smooth, count) {
    const other = records.ring[`${car}:${!smooth}`];
    const result = smooth ? 'Smoother' : 'Standard';
    const alternate = smooth ? 'standard' : 'smoother';
    setText(comparison, other === undefined
      ? `${result}: ${count} vehicles reached in 12 s. Try ${alternate} following from car ${car + 1}.`
      : `${result}: ${count} vehicles reached. ${alternate[0].toUpperCase()}${alternate.slice(1)}: ${other}. Same car and 12 s window.`);
  }

  function showBestMerge() {
    rampBest.hidden = !records.ramp;
    if (records.ramp) setText(rampBest, `Best run · ${records.ramp.rolling} rolling · ${records.ramp.wait.toFixed(1)} s total wait`);
  }

  function updateComparison() {
    if (!ringRun || ringRun.assisted) return;
    const remaining = Math.max(0, Math.ceil(comparisonSeconds - (model.elapsed - ringRun.started)));
    if (remaining > 0) {
      setText(comparison, `Car ${ringRun.car + 1} · ${remaining} s left in comparison round`);
      return;
    }
    const count = model.reached.size;
    const key = `${ringRun.car}:${model.smooth}`;
    if (records.ring[key] !== count) {
      records.ring[key] = count;
      onRecord();
    }
    showComparison(ringRun.car, model.smooth, count);
    ringRun = null;
  }

  function updateReadouts() {
    if (mode === 'ring') {
      const queues = ringQueues(model);
      setText(ringSpeed, queues.meanSpeed.toFixed(1));
      setText(ringSlow, queues.slow);
      setText(ringReach, queues.reached);
      brake.disabled = model.triggered;
      assist.disabled = !model.triggered || model.assistUntil > 0;
      assist.dataset.active = String(model.elapsed < model.assistUntil);
      setPressed(smoothing, model.smooth);
    } else {
      const pending = model.requestUntil > model.elapsed;
      const gap = rampGap(model);
      setText(rampMerged, model.merged);
      setText(rampRolling, `${model.rollingMerges} rolling`);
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
      updateComparison();
      if (!ringLogged && model.reached.size >= 4) {
        ringLogged = true;
        onGoal('ring');
      }
      return;
    }

    const before = model.merged;
    const rollingBefore = model.rollingMerges;
    const waiting = Boolean(model.ramp && model.ramp.progress >= 1);
    const wasYielding = model.yielding !== null;
    advanceRamp(model, fixedStep);
    if (model.merged > before) {
      if (model.merged === rampGoal) {
        onGoal('ramp');
        if (!records.ramp || model.rollingMerges > records.ramp.rolling
          || (model.rollingMerges === records.ramp.rolling && model.waiting < records.ramp.wait)) {
          records.ramp = { rolling: model.rollingMerges, wait: model.waiting };
          showBestMerge();
          onRecord();
        }
        setText(readout, `All three vehicles merged. ${model.rollingMerges} merged without stopping. Reset for another run.`);
      } else {
        const result = model.rollingMerges > rollingBefore ? 'Rolling merge' : 'Merged after waiting';
        setText(readout, `${result}. Release the next ramp vehicle when ready.`);
      }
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
    ringLogged = false;
    ringRun = null;
    if (mode === 'ring') {
      const previousResult = Object.entries(records.ring).findLast(([key]) => key.endsWith(`:${smooth}`));
      if (previousResult) showComparison(Number.parseInt(previousResult[0], 10), smooth, previousResult[1]);
      else setText(comparison, 'A 12-second run records how far the slowdown travels. Compare both settings from the same car.');
    } else showBestMerge();
    setText(readout, mode === 'ring'
      ? (smooth ? 'Smoother following is on. Brake a car to start a new trial.' : 'Tap a car or use B, then follow the orange cluster upstream.')
      : 'Release a ramp vehicle to approach the merge. Request a gap to ask a mainline vehicle to yield.');
    redraw();
    updateReadouts();
  }

  function setPaused(value) {
    paused = value;
    previous = null;
    updateReadouts();
  }

  function applyBrake(id = 0) {
    if (mode !== 'ring' || !brakeOnRing(model, id)) return;
    setPaused(false);
    ringRun = { car: id, started: model.elapsed, assisted: false };
    updateComparison();
    setText(readout, `Car ${id + 1} braked. Watch for cars slowing upstream, then try Speed assist.`);
  }

  function pulseAssist() {
    if (mode !== 'ring' || !assistRing(model)) return;
    setPaused(false);
    if (ringRun) {
      ringRun.assisted = true;
      setText(comparison, 'Speed assist changed this run. Reset for a standard vs. smoother comparison.');
    }
    setText(readout, 'Speed assist is on for four seconds. Watch how the orange cluster changes.');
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

  brake.addEventListener('click', () => applyBrake());
  assist.addEventListener('click', pulseAssist);
  canvas.addEventListener('click', event => {
    if (mode !== 'ring' || model.triggered) return;
    const id = stage?.pickRingCar(model.cars, event.clientX, event.clientY);
    if (id != null) applyBrake(id);
  });
  release.addEventListener('click', launch);
  request.addEventListener('click', askForGap);
  smoothing.addEventListener('click', () => restart(!model.smooth));
  pause.addEventListener('click', () => setPaused(!paused));
  reset.addEventListener('click', () => restart(mode === 'ring' && model.smooth));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const key = event.key.toLowerCase();
    if (mode === 'ring' && key === 'b') applyBrake();
    else if (mode === 'ring' && key === 'c') pulseAssist();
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
