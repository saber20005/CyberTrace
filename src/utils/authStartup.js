// A deadline changes startup feedback, never the authenticated identity.
export const AUTH_STARTUP_TIMEOUT_MS = 8000;

export function observeAuthStartup({
  subscribe, onUser, onProblem,
  schedule = setTimeout, cancel = clearTimeout,
  timeoutMs = AUTH_STARTUP_TIMEOUT_MS,
}) {
  let active = true;
  let ready = false;
  let timer;
  let unsubscribe;
  const stopTimer = () => {
    if (timer !== undefined) {
      cancel(timer);
      timer = undefined;
    }
  };
  const problem = (reason) => {
    if (!active || ready) return;
    stopTimer();
    onProblem(reason);
  };
  timer = schedule(() => problem("timeout"), timeoutMs);
  try {
    unsubscribe = subscribe(
      (user) => {
        if (!active) return;
        ready = true;
        stopTimer();
        onUser(user);
      },
      () => problem("error"),
    );
  } catch {
    problem("error");
  }
  return () => {
    active = false;
    stopTimer();
    unsubscribe?.();
  };
}
