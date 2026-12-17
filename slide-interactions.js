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

  function show() {
    reset.disabled = step < 0;
    back.disabled = step <= 0;
    next.disabled = step >= sequence.length - 1;
    play.textContent = timer !== undefined ? 'Pause' : step >= sequence.length - 1 ? 'Replay' : `Play ${name}`;
    play.setAttribute('aria-pressed', String(timer !== undefined));
    render(sequence[step], step, sequence.length);
  }

  function pause() {
    clearTimeout(timer);
    if (timer !== undefined) {
      timer = undefined;
      play.textContent = step >= sequence.length - 1 ? 'Replay' : `Play ${name}`;
      play.setAttribute('aria-pressed', 'false');
    }
  }

  function place(target) {
    pause();
    step = Math.max(-1, Math.min(target, sequence.length - 1));
    show();
  }

  function advance() {
    step++;
    timer = step < sequence.length - 1
      ? setTimeout(advance, typeof pace === 'function' ? pace(sequence[step]) : pace)
      : undefined;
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
  const format = demo.querySelector('select');
  const track = [...demo.querySelectorAll('.token-phase')];
  const stream = [...demo.querySelectorAll('.stream-token')];
  const status = demo.querySelector('.demo-status');
  const ttft = demo.querySelector('[data-metric="ttft"]');

  function stages(warm) {
    const prefill = warm ? 180 : 690;
    return [
      { phase: 0, tokens: 0, duration: 120, text: 'The request waits for an execution slot.' },
      { phase: 1, tokens: 0, duration: prefill, text: warm
        ? 'Prefill reuses matching prefix KV blocks and processes the remaining prompt tokens.'
        : 'Prefill processes the prompt and writes its attention KV blocks.' },
      { phase: 2, tokens: 1, duration: 65, ttft: 120 + prefill + 65, text: 'The first token arrives. TTFT includes queueing and prefill.' },
      { phase: 3, tokens: 2, duration: 65, ttft: 120 + prefill + 65, text: 'Decode appends one token and extends its KV state.' },
      { phase: 3, tokens: 3, duration: 65, ttft: 120 + prefill + 65, text: 'The stream advances by another token. The example inter-token gap is 65 ms.' },
      { phase: 3, tokens: 4, duration: 65, ttft: 120 + prefill + 65, text: 'The example completes. Prefix caching changes prefill work in this replay.' },
    ];
  }

  const setStages = mountSlidePlayer(slide, controls, stages(false), stage => {
    for (const [index, cell] of track.entries()) {
      cell.dataset.state = !stage || index > stage.phase ? 'waiting' : index < stage.phase ? 'done' : 'active';
      if (stage?.phase === index) cell.style.setProperty('--phase-time', `${Math.max(550, stage.duration * 2.4)}ms`);
    }
    for (const [index, token] of stream.entries()) token.hidden = index >= (stage?.tokens ?? 0);
    ttft.value = stage?.ttft ? `${stage.ttft} ms` : '—';
    status.value = stage?.text ?? 'Illustrative timings. Choose a prefix state and replay the request.';
  }, { name: 'request', pace: stage => Math.max(850, stage.duration * 2.4) });

  format.addEventListener('change', () => setStages(stages(format.value === 'warm')));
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
