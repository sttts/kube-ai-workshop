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

function mountTokenDemo() {
  const slide = document.getElementById('tokens');
  const demo = slide.querySelector('.token-demo');
  const controls = demo.querySelector('.demo-controls');
  const replica = demo.querySelector('select');
  const queue = demo.querySelector('.request-queue');
  const prefillGrid = demo.querySelector('.prefill-grid');
  const stream = [...demo.querySelectorAll('.stream-token')];
  const status = demo.querySelector('.demo-status');
  const ttft = demo.querySelector('[data-metric="ttft"]');
  const prefillMetric = demo.querySelector('[data-metric="prefill"]');
  const slowdown = 8;
  const queueMs = 120;
  const decodeMs = 65;

  function stages(warm) {
    const prefillMs = warm ? 180 : 690;
    prefillMetric.value = `${prefillMs} ms`;
    prefillGrid.style.setProperty('--prefill-time', `${prefillMs * slowdown}ms`);
    return [
      { duration: queueMs, text: 'Request B waits for an execution slot.' },
      { duration: prefillMs, text: warm
        ? 'Request B reuses A’s cached prefix KV at every layer. Only the new question needs prefill.'
        : 'Request B computes KV for the entire prompt, layer by layer.' },
      ...stream.map((_, index) => ({
        duration: decodeMs,
        ttft: queueMs + prefillMs,
        text: index === 0
          ? 'Token 1 arrives when prefill finishes. This marks the time to first token.'
          : `Decode step ${index} emits token ${index + 1}, 65 ms after the preceding token.`,
      })),
    ];
  }

  const setStages = mountSlidePlayer(slide, controls, stages(false), (stage, step) => {
    queue.dataset.state = step === 0 ? 'active' : 'idle';
    prefillGrid.dataset.state = step < 1 ? 'waiting' : step === 1 ? 'active' : 'done';
    prefillGrid.dataset.animated = controls.dataset.playing;
    for (const [index, token] of stream.entries()) token.hidden = step < index + 2;
    ttft.value = stage?.ttft ? `${stage.ttft} ms` : '—';
    status.value = stage?.text ?? 'Choose a replica and play Request B. The diagrams show its prefill work and each output token.';
  }, { name: 'request', pace: stage => stage.duration * slowdown });

  function selectReplica() {
    const warm = replica.value === 'warm';
    demo.dataset.warm = String(warm);
    setStages(stages(warm));
  }

  replica.addEventListener('change', selectReplica);
  for (const link of document.querySelectorAll('#cache [data-prefix-mode]')) {
    link.addEventListener('click', () => {
      replica.value = link.dataset.prefixMode;
      selectReplica();
    });
  }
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
      ? 'Both slots are free. The scheduler binds both pods.'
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
