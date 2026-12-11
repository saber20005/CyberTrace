// No Firebase imports here. Cancel stale asynchronous startup on owner change or unmount.
export function deferCloudSync({load, isCurrent, start, onError}) {
  let active = true, pending = null, running = null;
  const current = () => active && isCurrent();
  function ensure() {
    if (!current()) return Promise.resolve(null);
    if (running) return Promise.resolve(running);
    if (!pending) {
      pending = Promise.resolve().then(load).then(module => {
        if (!current()) return null;
        running = start(module);
        return running;
      }).catch(() => {
        if (current()) onError();
        return null;
      }).finally(() => { pending = null; });
    }
    return pending;
  }
  void ensure();
  return {
    async syncNow() {
      const sync = await ensure();
      if (!current() || !sync?.syncNow) return false;
      return sync.syncNow();
    },
    stop() {
      active = false;
      running?.();
      running = null;
    },
  };
}
