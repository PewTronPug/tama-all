import { Wire } from './wire.mjs';

export class ReceiverLink {
  #wire;
  #attempt;
  #report;

  constructor(report) {
    this.#report = report;
  }

  attach(attempt, lab, paradise) {
    if (this.#wire) return;
    try {
      const wire = new Wire(lab, paradise);
      wire.arm(endpoint => this.#report({
        type: 'receiver-endpoint', attempt, endpoint, state: 'ready',
      }));
      this.#wire = wire;
      this.#attempt = attempt;
    } catch {
      this.#report({ type: 'receiver-link', attempt, state: 'canceled' });
    }
  }

  close(attempt, state = 'canceled') {
    if (!this.#wire || attempt !== this.#attempt) return false;
    this.#wire.disarm();
    this.#wire = undefined;
    this.#attempt = undefined;
    this.#report({ type: 'receiver-link', attempt, state });
    return true;
  }

  tick(us) {
    if (!this.#wire) return false;
    this.#wire.tick(us);
    return true;
  }

  status() {
    return this.#wire?.status();
  }

  closeCurrent() {
    this.close(this.#attempt);
  }
}
