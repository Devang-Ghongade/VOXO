export class SocketRateLimiter {
  #windows = new Map();

  consume(key, { limit, windowMs }) {
    const now = Date.now();
    let window = this.#windows.get(key);

    if (!window || window.expiresAt <= now) {
      window = { count: 0, expiresAt: now + windowMs };
      this.#windows.set(key, window);
    }

    if (window.count >= limit) return false;
    window.count += 1;

    if (this.#windows.size > 5000) {
      for (const [entryKey, entry] of this.#windows) {
        if (entry.expiresAt <= now) this.#windows.delete(entryKey);
      }
    }

    return true;
  }
}
