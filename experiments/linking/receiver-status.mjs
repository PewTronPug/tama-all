const labels = {
  idle: 'Ready to link.',
  waiting: 'Waiting for My Lab…',
  connected: 'Local cable connected to My Lab.',
  canceled: 'Connection canceled.',
  'timed-out': 'Connection timed out.',
};

export function mountReceiverStatus({
  start, close, status, send, peerName = () => 'My Lab',
  timeoutMs = 30_000, schedule = setTimeout, cancel = clearTimeout,
}) {
  let state = 'idle';
  let attempt = 0;
  let ready = false;
  let timer;
  const endpoints = new Set();
  const active = () => state === 'waiting' || state === 'connected';

  function render() {
    status.textContent = labels[state].replace('My Lab', peerName());
    status.dataset.state = state;
    start.disabled = !ready || active();
    close.disabled = !active();
  }

  function clearAttempt() {
    cancel(timer);
    timer = undefined;
    endpoints.clear();
    attempt++;
  }

  function end(reason, relay) {
    const closingAttempt = attempt;
    clearAttempt();
    state = reason;
    render();
    if (relay) send({ type: 'detach', attempt: closingAttempt, reason });
  }

  start.onclick = () => {
    if (start.disabled) return;
    clearAttempt();
    const openingAttempt = attempt;
    state = 'waiting';
    render();
    timer = schedule(() => {
      if (attempt === openingAttempt && state === 'waiting') end('timed-out', true);
    }, timeoutMs);
    send({ type: 'attach', attempt: openingAttempt });
  };

  close.onclick = () => {
    if (active()) end('canceled', true);
  };

  render();
  return {
    setReady(value) {
      ready = value;
      render();
    },
    reset() {
      clearAttempt();
      ready = false;
      state = 'idle';
      render();
    },
    observe(message) {
      if (message.attempt !== attempt || !active()) return;
      if (message.type === 'receiver-link' &&
          (message.state === 'canceled' || message.state === 'timed-out')) {
        end(message.state, false);
        return;
      }
      if (message.type !== 'receiver-endpoint' ||
          (message.endpoint !== 'lab' && message.endpoint !== 'para')) return;
      if (message.state === 'closed') {
        end('canceled', true);
        return;
      }
      if (state !== 'waiting' || message.state !== 'ready') return;
      endpoints.add(message.endpoint);
      if (endpoints.size === 2) {
        cancel(timer);
        timer = undefined;
        state = 'connected';
        render();
      }
    },
  };
}
