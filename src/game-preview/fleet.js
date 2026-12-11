const duration = 30_000;
const target = 14;
const eachLane = 5;
const lanes = ['a', 'b'];
const arrivalIntervals = {
  a: [1350, 2300, 1000, 2850],
  b: [2400, 1100, 1850, 1450],
};

export function connectFleet(dialog, onGoal, records, onRecord, drawWorld) {
  const start = dialog.querySelector('#fleet-start');
  const seconds = dialog.querySelector('#fleet-seconds');
  const sent = dialog.querySelector('#fleet-sent');
  const pairs = dialog.querySelector('#fleet-pairs');
  const feedback = dialog.querySelector('#fleet-feedback');
  const bestResult = dialog.querySelector('#fleet-best');
  const crossing = dialog.querySelector('#fleet-crossing');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const controls = Object.fromEntries(lanes.map(lane => [lane, {
    button: dialog.querySelector(`button[data-phase="${lane}"]`),
    waiting: dialog.querySelector(`[data-waiting="${lane}"]`),
    served: dialog.querySelector(`[data-served="${lane}"]`),
    queue: crossing.querySelector(`[data-queue="${lane}"]`),
  }]));

  let frame = 0;
  let deadline = 0;
  let releaseAt = 0;
  let phase = 'a';
  let vehicles = {};
  let running = false;
  let moving = [];

  function showBest() {
    bestResult.hidden = records.fleet === 0;
    if (records.fleet) bestResult.textContent = `Best balanced run · ${records.fleet} vehicles`;
  }

  function paint(now) {
    const left = Math.ceil(Math.max(0, deadline - now) / 1000);
    const total = lanes.reduce((sum, lane) => sum + vehicles[lane].served, 0);
    if (seconds.textContent !== String(left)) seconds.textContent = left;
    if (sent.textContent !== String(total)) sent.textContent = total;
    const balancedPairs = Math.min(...lanes.map(lane => vehicles[lane].served));
    if (pairs.textContent !== String(balancedPairs)) pairs.textContent = balancedPairs;

    for (const lane of lanes) {
      const state = vehicles[lane];
      const { button, waiting, queue, served } = controls[lane];
      const queued = Math.min(state.waiting, 5);
      if (waiting.textContent !== String(state.waiting)) waiting.textContent = state.waiting;
      if (served.textContent !== String(state.served)) served.textContent = state.served;
      if (queue.childElementCount !== queued) {
        queue.replaceChildren(...Array.from({ length: queued }, () => document.createElement('i')));
      }
      const green = String(lane === phase);
      if (button.getAttribute('aria-pressed') !== green) button.setAttribute('aria-pressed', green);
      const waitingLevel = String(state.waiting >= 5);
      if (button.dataset.queueHigh !== waitingLevel) button.dataset.queueHigh = waitingLevel;
    }
    if (crossing.dataset.phase !== phase) crossing.dataset.phase = phase;
    if (dialog.hasAttribute('data-in-world')) {
      moving = moving.filter(car => now - car.started < 690);
      drawWorld('fleet', { phase, waiting: { a: vehicles.a.waiting, b: vehicles.b.waiting }, moving, now });
    }
  }

  function travel(lane, now) {
    if (dialog.hasAttribute('data-in-world')) {
      moving.push({ lane, started: now });
      return;
    }
    if (reduceMotion.matches) return;
    const car = document.createElement('i');
    car.className = `fleet-moving lane-${lane}`;
    crossing.append(car);
    car.addEventListener('animationend', () => car.remove(), { once: true });
    car.addEventListener('animationcancel', () => car.remove(), { once: true });
  }

  function changePhase(lane) {
    if (!running || phase === lane) return;
    phase = lane;
    releaseAt = Math.max(releaseAt, performance.now() + 460);
    paint(performance.now());
  }

  function tick(now) {
    paint(now);
    if (now >= deadline) {
      running = false;
      const passed = lanes.reduce((sum, lane) => sum + vehicles[lane].served, 0);
      const balanced = lanes.every(lane => vehicles[lane].served >= eachLane);
      feedback.textContent = passed >= target && balanced
        ? `Goal met. ${passed} vehicles crossed, with both lanes served.`
        : `Round complete. ${passed} crossed. Aim for ${target} total, with at least ${eachLane} from each lane.`;
      if (passed >= target && balanced) {
        onGoal('fleet');
        if (passed > records.fleet) {
          records.fleet = passed;
          onRecord();
        }
        showBest();
      }
      for (const lane of lanes) controls[lane].button.disabled = true;
      start.hidden = false;
      start.textContent = 'Try again';
      start.focus();
      return;
    }

    for (const lane of lanes) {
      const state = vehicles[lane];
      while (now >= state.arrivalAt) {
        state.waiting += 1;
        const interval = arrivalIntervals[lane];
        state.arrivalAt += interval[state.interval % interval.length];
        state.interval += 1;
      }
    }

    const active = vehicles[phase];
    if (active.waiting && now >= releaseAt) {
      active.waiting -= 1;
      active.served += 1;
      releaseAt = now + 720;
      travel(phase, now);
    }
    frame = requestAnimationFrame(tick);
  }

  function reset() {
    cancelAnimationFrame(frame);
    running = false;
    phase = 'a';
    moving = [];
    const now = performance.now();
    deadline = now + duration;
    vehicles = {
      a: { waiting: 4, served: 0, arrivalAt: now + 1650, interval: 0 },
      b: { waiting: 2, served: 0, arrivalAt: now + 900, interval: 0 },
    };
    for (const lane of lanes) controls[lane].button.disabled = true;
    crossing.querySelectorAll('.fleet-moving').forEach(car => car.remove());
    start.hidden = false;
    start.textContent = 'Start 30-second round';
    feedback.textContent = 'Clear 14 vehicles in 30 seconds, with at least 5 from each lane.';
    showBest();
    paint(now);
  }

  start.addEventListener('click', () => {
    reset();
    running = true;
    const now = performance.now();
    releaseAt = now + 450;
    start.hidden = true;
    for (const lane of lanes) controls[lane].button.disabled = false;
    controls.a.button.focus();
    feedback.textContent = 'Watch both queues and switch the green light as they fill.';
    frame = requestAnimationFrame(tick);
  });

  for (const lane of lanes) controls[lane].button.addEventListener('click', () => changePhase(lane));
  window.addEventListener('keydown', event => {
    if (!dialog.open || !running || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key === 'a' || key === 'b') {
      event.preventDefault();
      changePhase(key);
    }
  });
  dialog.addEventListener('close', reset);
  reset();
  return reset;
}
