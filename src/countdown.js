export function createCountdown({ timer, label, fill, alert, onExpire }) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let deadline;
  let timeout;
  let animation;
  let warned;

  function tick() {
    clearTimeout(timeout);
    const remaining = Math.max(0, deadline - performance.now());
    const seconds = Math.ceil(remaining / 1000);
    label.textContent = seconds + 's';
    timer.classList.toggle('is-low', seconds <= 5);
    if (!warned && seconds > 0 && seconds <= 5) {
      warned = true;
      alert.textContent = seconds + (seconds === 1 ? ' second remaining.' : ' seconds remaining.');
    }
    if (remaining === 0) {
      onExpire();
      return;
    }
    timeout = window.setTimeout(tick, remaining % 1000 || 1000);
  }

  function clear() {
    clearTimeout(timeout);
    animation?.cancel();
    animation = undefined;
    deadline = undefined;
    alert.textContent = '';
    delete timer.dataset.running;
    timer.classList.remove('is-low');
  }

  function start(endsAt, duration) {
    deadline = endsAt;
    warned = false;
    timer.dataset.running = 'true';
    if (!reduceMotion.matches) {
      animation = fill.animate(
        [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
        { duration, easing: 'linear', fill: 'forwards' }
      );
    }
    tick();
  }

  function stop(timedOut) {
    clearTimeout(timeout);
    deadline = undefined;
    alert.textContent = '';
    delete timer.dataset.running;
    animation?.pause();
    if (timedOut) {
      label.textContent = '0s';
      animation?.finish();
      timer.classList.add('is-low');
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && deadline !== undefined) tick();
  });

  return { start, stop, clear };
}
