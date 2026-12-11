// Share one lazy database initialization; failed initialization may be retried.
export function lazyStore(load) {
  let pending;
  return () => {
    if (!pending) pending = Promise.resolve().then(load).catch(error => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}

// Keep the synchronous unsubscribe contract while the SDK is loading.
export function watchLazyStore({load, checkOwner, subscribe, onData, onError}) {
  let active = true, stop;
  const failed = error => { if (active) onError(error); };
  const deliver = data => {
    if (!active) return;
    try { checkOwner(); onData(data); } catch (error) { failed(error); }
  };
  checkOwner();
  void load().then(store => {
    if (!active) return;
    checkOwner();
    const unsubscribe = subscribe(store, deliver, failed);
    if (active) stop = unsubscribe;
    else unsubscribe?.();
  }).catch(failed);
  return () => {
    active = false;
    stop?.();
    stop = undefined;
  };
}
