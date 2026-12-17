const reducedSlideMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function slideButton(text, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.dataset.action = action;
  return button;
}

function mountSlidePlayer(slide, controls, sequence, render, { name, resetLabel = 'Reset', pace = 2550 } = {}) {
  const reset = slideButton(resetLabel, 'reset');
  const back = slideButton('‹', 'previous-step');
  const play = slideButton(`Play ${name}`, 'play');
  const next = slideButton('›', 'next-step');
  back.setAttribute('aria-label', 'Previous step');
  next.setAttribute('aria-label', 'Next step');
  controls.append(reset, back, play, next);
  let step = -1;
  let timer;
  let deadline;
  let remaining;

  function updateControls() {
    const playing = timer !== undefined;
    reset.disabled = step < 0;
    back.disabled = step <= 0;
    next.disabled = step >= sequence.length - 1;
    play.textContent = playing ? 'Pause' : step >= sequence.length - 1 ? 'Replay' : `Play ${name}`;
    play.setAttribute('aria-pressed', String(playing));
    controls.dataset.playing = String(playing);
  }

  function show() {
    updateControls();
    render(sequence[step], step, sequence.length);
  }

  function pause() {
    if (timer === undefined) return;
    clearTimeout(timer);
    remaining = Math.max(0, deadline - performance.now());
    timer = undefined;
    updateControls();
  }

  function place(target) {
    pause();
    remaining = undefined;
    step = Math.max(-1, Math.min(target, sequence.length - 1));
    show();
  }

  function schedule(delay) {
    deadline = performance.now() + delay;
    timer = setTimeout(advance, delay);
  }

  function advance() {
    step++;
    timer = undefined;
    remaining = undefined;
    if (step < sequence.length - 1) schedule(typeof pace === 'function' ? pace(sequence[step]) : pace);
    show();
  }

  reset.addEventListener('click', () => place(-1));
  back.addEventListener('click', () => place(step - 1));
  next.addEventListener('click', () => place(step + 1));
  play.addEventListener('click', () => {
    if (timer !== undefined) {
      pause();
      return;
    }
    if (remaining !== undefined) {
      schedule(remaining);
      updateControls();
      return;
    }
    if (step === sequence.length - 1) step = -1;
    advance();
  });
  slide.addEventListener('slidepause', pause);
  show();

  return (newSequence, firstStep = -1) => {
    sequence = newSequence;
    place(firstStep);
  };
}

const inferenceTiming = { queue: 120, coldPrefill: 690, warmPrefill: 180, decode: 65 };

function mountTokenDemo() {
  const slide = document.getElementById('tokens');
  const controls = slide.querySelector('.demo-controls');
  const prefillGrid = slide.querySelector('.prefill-grid');
  const decodeGrid = slide.querySelector('.decode-grid');
  const decodeColumns = [...decodeGrid.querySelectorAll('.kv-column')];
  const queueBar = slide.querySelector('[data-phase="queue"]');
  const prefillBar = slide.querySelector('[data-phase="prefill"]');
  const stream = [...slide.querySelectorAll('.stream-token')];
  const ttft = slide.querySelector('[data-metric="ttft"]');
  const status = slide.querySelector('.demo-status');
  const { queue, coldPrefill, decode } = inferenceTiming;
  const slowdown = 8;
  const stages = [
    { duration: queue, text: 'The request arrives and waits for an execution slot.' },
    { duration: coldPrefill, text: 'Prefill builds KV for the prompt, layer by layer.' },
    ...stream.map((_, index) => ({
      duration: decode,
      text: index === 0
        ? 'Token 1 is sampled at the end of prefill. The elapsed time is the engine TTFT in this example.'
        : `Decode step ${index} uses token ${index}, updates KV and emits token ${index + 1}.`,
    })),
  ];
  prefillGrid.style.setProperty('--layer-time', `${coldPrefill * slowdown}ms`);
  decodeGrid.style.setProperty('--layer-time', `${decode * slowdown}ms`);

  mountSlidePlayer(slide, controls, stages, (stage, step) => {
    queueBar.dataset.active = String(step === 0);
    prefillBar.dataset.active = String(step === 1);
    prefillGrid.dataset.state = step < 1 ? 'waiting' : step === 1 ? 'active' : 'done';
    prefillGrid.dataset.animated = controls.dataset.playing;
    decodeGrid.dataset.animated = controls.dataset.playing;
    for (const [index, column] of decodeColumns.entries()) {
      column.dataset.state = step < index + 2 ? 'waiting' : step === index + 2 ? 'active' : 'done';
    }
    for (const [index, token] of stream.entries()) {
      token.hidden = step < index + 2;
      token.dataset.current = String(step === index + 2);
    }
    ttft.value = step >= 2 ? `· ${queue + coldPrefill} ms` : '· —';
    status.value = stage?.text ?? 'Play one request on a cold model replica.';
  }, { name: 'request', pace: stage => stage.duration * slowdown });
}

function mountBatchingDemo() {
  const slide = document.getElementById('continuous-batching');
  const controls = slide.querySelector('.demo-controls');
  const cells = slide.querySelectorAll('[data-iteration]');
  const status = slide.querySelector('.demo-status');
  const iterations = [
    'A and B each emit token 2. C arrives during this iteration.',
    'A and B each emit token 3. B finishes. The same iteration prefills C and samples its first token.',
    'B leaves the batch. A emits token 4 while C starts decoding and emits token 2.',
    'A and C keep decoding. The scheduler can add more requests as capacity frees up.',
  ];

  mountSlidePlayer(slide, controls, iterations, (description, step, total) => {
    for (const cell of cells) cell.dataset.active = String(Number(cell.dataset.iteration) === step + 1);
    status.value = description ? `${step + 1}/${total} · ${description}` : 'Step through one engine’s evolving batch.';
  }, { name: 'the batch' });
}

function mountDisaggregationDemo() {
  const slide = document.getElementById('pd-disaggregation');
  const controls = slide.querySelector('.demo-controls');
  const roles = slide.querySelector('.pd-roles');
  const prefillGrid = slide.querySelector('.prefill-grid');
  const sizes = [...controls.querySelectorAll('[data-size]')];
  const decodeStep = slide.querySelector('[data-decode-step]');
  const batchCount = slide.querySelector('[data-batch-count]');
  const kvScale = slide.querySelector('[data-kv-scale]');
  const status = slide.querySelector('.demo-status');
  const print = window.matchMedia('print');
  const prefill = { phase: 'prefill', duration: 2300, text: 'Prefill builds A’s prompt KV from the bottom model layer up and samples its first output token.' };
  const decodeSteps = [
    { tick: 1, text: 'A joins the batch. Each request appends KV for its input and emits one token.' },
    { tick: 2, text: 'Each request emits one more token.' },
    { tick: 3, text: 'Each request extends its history by one more token.' },
    { tick: 4, text: 'Each active request emits its next token.' },
  ].map(step => ({ ...step, phase: 'decode', duration: 840 }));
  const stages = [
    { phase: 'idle', duration: 600, text: 'The demo starts with both sides dark.' },
    prefill,
    { phase: 'handoff', duration: 1850, text: 'The connector copies A’s prompt KV to Decode. A is ready to join the batch.' },
    ...decodeSteps.flatMap(step => [
      { phase: 'compute', tick: step.tick, duration: 590, text: 'Attention reads each active request’s history and computes its next token.' },
      step,
    ]),
    { phase: 'decode', tick: 4, text: 'Replay to follow the same requests from an empty view.' },
  ];
  const requestsBySlot = [
    [{ name: 'A', joins: 1, firstToken: 2 }],
    [{ name: 'B', joins: 1, firstToken: 5 }, { name: 'E', joins: 3, firstToken: 2 }],
    [{ name: 'C', joins: 1, firstToken: 8 }],
    [{ name: 'D', joins: 1, firstToken: 3 }],
  ];
  let size = 4;
  let currentStage;

  for (const group of roles.querySelectorAll('.pd-marks')) {
    for (const _ of decodeSteps) group.append(document.createElement('span'));
  }
  const memoryLinks = roles.querySelector('.pd-memory-link').children;
  const histories = [...roles.querySelectorAll('.pd-history')];
  const slots = [...roles.querySelectorAll('.pd-input')].map((card, index) => {
    const history = histories[index];
    return {
      card,
      heading: card.querySelector('b'),
      work: card.querySelector('small'),
      tokens: card.querySelector('.pd-marks').children,
      history,
      historyHeading: history.querySelector('strong'),
      blocks: history.querySelector('.pd-marks').children,
      memoryLink: memoryLinks[index],
      requests: requestsBySlot[index],
    };
  });

  function render(stage, batchSize, animated) {
    const tick = stage?.tick ?? 0;
    const computing = stage?.phase === 'compute';
    roles.dataset.batchSize = batchSize;
    roles.dataset.phase = stage?.phase ?? 'idle';
    roles.dataset.animated = animated;
    const hasPromptKV = stage?.phase === 'handoff' || tick > 0;
    prefillGrid.dataset.state = stage === prefill ? 'active' : hasPromptKV ? 'done' : 'waiting';
    prefillGrid.dataset.animated = animated;
    decodeStep.value = tick ? `Decode step ${tick} · ${computing ? 'compute' : 'emit'}` : 'Decode step · —';
    batchCount.value = tick ? `${batchSize} active ${batchSize === 1 ? 'request' : 'requests'}` : '0 active requests';
    kvScale.value = tick ? `${batchSize}× KV` : '—';

    for (const [index, slot] of slots.entries()) {
      const request = slot.requests.findLast(candidate => candidate.joins <= tick) ?? slot.requests[0];
      const active = tick > 0 && index < batchSize;
      const output = request.firstToken + tick - request.joins;
      const emitted = active ? tick - request.joins + Number(!computing) : 0;
      slot.heading.textContent = `Request ${request.name}`;
      slot.historyHeading.textContent = `${request.name}’s KV`;
      slot.work.textContent = active ? `#${output - 1} → ${computing ? '…' : `#${output}`}` : 'Waiting';
      slot.card.dataset.active = slot.history.dataset.active = slot.memoryLink.dataset.active = String(active);
      for (const [offset, token] of Array.from(slot.tokens).entries()) {
        const state = offset >= emitted ? 'empty' : !computing && offset === emitted - 1 ? 'current' : 'past';
        const block = slot.blocks[offset];
        token.dataset.state = block.dataset.state = state;
        token.textContent = state === 'empty' ? '·' : `#${request.firstToken + offset}`;
        block.textContent = state === 'empty' ? '·' : '+1';
      }
    }
  }

  const setStages = mountSlidePlayer(slide, controls, stages, stage => {
    currentStage = stage;
    render(stage, size, controls.dataset.playing);
    let detail = stage?.text ?? 'Play the KV handoff and watch one new token per scheduled request at every decode step.';
    if (size === 4 && stage?.tick === 2 && stage.phase === 'decode') detail += ' B finishes and frees a slot.';
    if (size === 4 && stage?.tick === 3 && stage.phase === 'compute') detail = 'Already-prefilled E replaces B. A, C and D keep decoding in the same step.';
    status.value = detail;
  }, { name: 'KV flow', pace: stage => stage.duration });

  for (const button of sizes) {
    button.addEventListener('click', () => {
      size = Number(button.dataset.size);
      for (const option of sizes) option.setAttribute('aria-pressed', String(option === button));
      setStages(stages);
    });
  }

  // Keep the PDF on a representative four-request iteration.
  print.addEventListener('change', () => render(print.matches ? decodeSteps[1] : currentStage, print.matches ? 4 : size, 'false'));
}

function mountPrefixDemo() {
  const slide = document.getElementById('cache');
  const controls = slide.querySelector('.demo-controls');
  const equal = slide.querySelector('[data-load="equal"]');
  const busy = slide.querySelector('[data-load="busy"]');
  const warm = slide.querySelector('[data-route="warm"]');
  const cold = slide.querySelector('[data-route="cold"]');
  const warmTokens = [...warm.querySelectorAll('.stream-token')];
  const coldTokens = [...cold.querySelectorAll('.stream-token')];
  const warmQueueLabel = warm.querySelector('[data-metric="queue"]');
  const warmTtftLabel = slide.querySelector('[data-ttft="warm"]');
  const coldTtftLabel = slide.querySelector('[data-ttft="cold"]');
  const status = slide.querySelector('.demo-status');
  const { queue, warmPrefill, coldPrefill, decode } = inferenceTiming;
  const coldTtft = queue + coldPrefill;
  const extraQueue = 600;
  const slowdown = 2;
  let warmTtft = queue + warmPrefill;

  function stages() {
    const arrivals = [0, ...warmTokens.map((_, index) => warmTtft + index * decode),
      ...coldTokens.map((_, index) => coldTtft + index * decode)];
    const times = [...new Set(arrivals)].sort((a, b) => a - b);
    return times.map((elapsed, index) => ({ elapsed, duration: times[index + 1] - elapsed }));
  }

  const setStages = mountSlidePlayer(slide, controls, stages(), stage => {
    const elapsed = stage?.elapsed ?? -1;
    for (const [tokens, firstTokenAt] of [[warmTokens, warmTtft], [coldTokens, coldTtft]]) {
      for (const [index, token] of tokens.entries()) {
        const arrival = firstTokenAt + index * decode;
        token.hidden = elapsed < arrival;
        token.dataset.current = String(elapsed === arrival);
      }
    }
    const winner = warmTtft < coldTtft ? 'Pod A' : 'Pod B';
    warmTtftLabel.value = elapsed < warmTtft ? '—' : `${warmTtft} ms`;
    coldTtftLabel.value = elapsed < coldTtft ? '—' : `${coldTtft} ms`;
    status.value = elapsed < Math.min(warmTtft, coldTtft)
      ? 'Which pod emits token 1 first? Try adding 600 ms to Pod A’s queue.'
      : `${winner} emits token 1 first. Both runs emit subsequent tokens every ${decode} ms in this example.`;
  }, { name: 'both routes', pace: stage => stage.duration * slowdown });

  function setLoad(busyPodA) {
    const warmQueue = queue + (busyPodA ? extraQueue : 0);
    warmTtft = warmQueue + warmPrefill;
    warm.style.setProperty('--queue-ms', warmQueue);
    warmQueueLabel.textContent = warmQueue;
    equal.setAttribute('aria-pressed', String(!busyPodA));
    busy.setAttribute('aria-pressed', String(busyPodA));
    setStages(stages());
  }

  equal.addEventListener('click', () => setLoad(false));
  busy.addEventListener('click', () => setLoad(true));
}

function mountGangDemo() {
  const demo = document.querySelector('.gang-demo');
  const independent = demo.querySelector('[data-policy="independent"]');
  const gang = demo.querySelector('[data-policy="gang"]');
  const release = demo.querySelector('[data-action="release-slot"]');
  const reset = demo.querySelector('[data-action="reset-placement"]');
  const blocker = demo.querySelector('.slot-blocker');
  const pods = [...demo.querySelectorAll('.sim-pod')];
  const count = demo.querySelector('.bound-count');
  const status = demo.querySelector('.demo-status');
  let useGang = false;
  let blocked = true;

  function place() {
    const bound = !blocked ? 2 : useGang ? 0 : 1;
    for (const [index, pod] of pods.entries()) {
      const location = index >= bound ? 'queue' : index === 0 ? 'worker-a' : 'worker-b';
      pod.dataset.location = location;
      pod.querySelector('small').textContent = location === 'queue' ? 'Pending' : `Bound to ${index === 0 ? 'Worker A' : 'Worker B'}`;
    }
    blocker.classList.toggle('released', !blocked);
    blocker.setAttribute('aria-hidden', String(!blocked));
    independent.setAttribute('aria-pressed', String(!useGang));
    gang.setAttribute('aria-pressed', String(useGang));
    release.disabled = !blocked;
    count.value = `${bound} / 2 bound`;
    status.value = !blocked
      ? 'Both pods now have a node assignment. Check readiness separately.'
      : useGang
        ? 'One slot is free. The group waits until the scheduler can place both members.'
        : 'The scheduler binds Pod A independently. Pod B waits for the occupied slot.';
  }

  independent.addEventListener('click', () => { useGang = false; place(); });
  gang.addEventListener('click', () => { useGang = true; place(); });
  release.addEventListener('click', () => { blocked = false; place(); });
  reset.addEventListener('click', () => { blocked = true; place(); });
  place();
}

function mountKedaCalculator() {
  const slide = document.getElementById('scaling');
  const queueDepth = slide.querySelector('#keda-queue-depth');
  const pendingRequests = slide.querySelector('[data-keda-pending]');
  const desiredGroups = slide.querySelector('[data-keda-groups]');
  const desiredPods = slide.querySelector('[data-keda-pods]');

  queueDepth.addEventListener('input', () => {
    const pending = queueDepth.valueAsNumber;
    const groups = Math.min(4, Math.max(1, Math.ceil(pending / 8)));
    pendingRequests.value = pending;
    desiredGroups.value = `${groups} ${groups === 1 ? 'group' : 'groups'}`;
    desiredPods.value = groups * 2;
  });
}

function mountRollout(slideId, stages) {
  const slide = document.getElementById(slideId);
  const rows = [...slide.querySelectorAll('[data-rollout-stage]')];
  const status = slide.querySelector('.demo-status');

  mountSlidePlayer(slide, slide.querySelector('.demo-controls'), stages, (message, step, total) => {
    for (const [index, row] of rows.entries()) row.dataset.active = String(index === step);
    status.value = message ? `${step + 1}/${total} · ${message}` : 'Step through the change from revision A to B.';
  }, { name: 'the rollout' });
}

function mountLwsRollout() {
  mountRollout('lws-rollout', [
    'Both groups serve on revision A.',
    'Replace one A group. One A group remains Ready while the first B group starts.',
    'Both Pods in the first B group are Ready. The rollout can replace the second A group.',
    'The first B group serves while the second B group starts.',
    'Both groups serve on revision B.',
  ]);
}

function mountDisaggRollout() {
  mountRollout('disaggset-coherent-updates', [
    'Revision A serves with two Prefill and four Decode groups.',
    'Extra capacity starts half of each role in B. Decode starts faster, but B still has no Ready Prefill.',
    'Both B roles are Ready for this batch. The controller can plan the next step.',
    'Retire one Prefill and two Decode groups in A. Half of each role remains on each revision.',
    'Start the rest of B, wait for the full batch to be Ready, then retire the remaining groups in A.',
  ]);
}
