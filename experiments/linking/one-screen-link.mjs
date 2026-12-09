const endpoints = ['lab', 'para'];
const activePhases = new Set(['waiting', 'ready', 'transferring']);
const relayAttempt = -1;

export class OneScreenLink {
  #phase = 'idle';
  #view = null;
  #ready = { lab: false, para: false };
  #holdDeadline = null;
  #sendDeadline = null;
  #holdMs;
  #sendMs;
  #hooks;
  #attached = false;

  constructor(hooks, { holdMs = 30_000, sendMs = 90_000 } = {}) {
    this.#hooks = hooks;
    this.#holdMs = holdMs;
    this.#sendMs = sendMs;
  }

  get active() { return activePhases.has(this.#phase); }
  get wirePaused() { return this.#phase === 'transferring' && this.#view !== 'para'; }

  held(which) {
    if (this.#phase === 'transferring') return this.wirePaused;
    return this.active && this.#ready[which] === true;
  }

  acceptsInput(which) {
    return !this.active || (!this.held(which) && this.#view === which);
  }

  #report(reason) {
    this.#hooks.report({
      type: 'linkPhase', phase: this.#phase, ready: { ...this.#ready },
      view: this.#view, paused: this.wirePaused, readiness: 'explicit-relay',
      ...(reason ? { reason } : {}),
    });
  }

  service(now) {
    if (this.#sendDeadline !== null && now >= this.#sendDeadline) {
      this.#finish('timed-out', now, 'send-timeout');
    } else if (this.#holdDeadline !== null && now >= this.#holdDeadline) {
      this.#finish('timed-out', now, this.wirePaused ? 'hidden-timeout' : 'readiness-timeout');
    }
  }

  #finish(phase, now, reason) {
    if (this.#attached) this.#hooks.detach(relayAttempt, phase);
    this.#attached = false;
    if (this.active) {
      this.#hooks.cancelInputs();
      this.#hooks.rebaseCpu(now);
    }
    this.#ready = { lab: false, para: false };
    this.#holdDeadline = null;
    this.#sendDeadline = null;
    this.#phase = phase;
    this.#report(reason);
  }

  handle(message, now) {
    this.service(now);
    switch (message.type) {
      case 'linkView': {
        if (message.which !== null && !endpoints.includes(message.which)) return;
        if (message.which === this.#view) return;
        const wasPaused = this.wirePaused;
        this.#view = message.which;
        if (wasPaused !== this.wirePaused) {
          this.#holdDeadline = this.wirePaused ? now + this.#holdMs : null;
          this.#hooks.rebaseCpu(now);
        }
        this.#report();
        return;
      }
      case 'linkReady': {
        const { which } = message;
        if (!['idle', 'waiting', 'ready'].includes(this.#phase) ||
            which !== this.#view || !endpoints.includes(which)) return;
        if (!this.#hooks.available()) {
          this.#report('requires-two-guests-and-detached-legacy-wire');
          return;
        }
        if (this.#ready[which]) return;
        if (!this.active) this.#holdDeadline = now + this.#holdMs;
        this.#hooks.cancelInputs(which);
        this.#ready[which] = true;
        this.#phase = endpoints.every(side => this.#ready[side]) ? 'ready' : 'waiting';
        this.#hooks.rebaseCpu(now);
        this.#report();
        return;
      }
      case 'linkStart': {
        if (this.#phase !== 'ready' || this.#view !== 'para') return;
        if (!this.#hooks.attach(relayAttempt)) {
          this.#finish('canceled', now, 'wire-attach-failed');
          return;
        }
        this.#attached = true;
        this.#holdDeadline = null;
        this.#sendDeadline = now + this.#sendMs;
        this.#phase = 'transferring';
        this.#hooks.rebaseCpu(now);
        this.#hooks.queueFinalLabB();
        this.#report();
        return;
      }
      case 'linkFinish':
        // This is an explicit operator acknowledgment of visible native UI.
        // The transport does not establish the actual outcome.
        if (this.#phase === 'transferring' && this.#view === 'para') {
          this.#finish('idle', now, 'native-result-acknowledged');
        }
        return;
      case 'linkCancel':
        if (this.active) this.#finish('canceled', now);
        return;
      case 'linkReset':
        this.#view = null;
        this.#finish('idle', now);
        return;
    }
  }
}
