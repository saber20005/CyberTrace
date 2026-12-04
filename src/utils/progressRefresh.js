import { progressKey } from "./progressScope.js";

const PROGRESS_KEYS = [
  "cybertrace_case_results",
  "cybertrace_completed_cases",
  "cybertrace_seen_cases",
  "cybertrace_xp",
];

// A saved result can arrive in this tab, through cloud synchronization, or
// from another tab. Resolve keys when an event arrives so account switches
// never leave a subscription watching the previous owner's progress.
export function subscribeProgressRefresh(target, refresh) {
  const changed = () => refresh();
  const stored = event => {
    if (event.storageArea) {
      try { if (event.storageArea !== target.localStorage) return; }
      catch { return; }
    }
    if (event.key === null || PROGRESS_KEYS.some(key => progressKey(key) === event.key)) refresh();
  };
  target.addEventListener("cybertrace-progress-changed", changed);
  target.addEventListener("cybertrace-progress-synced", changed);
  target.addEventListener("storage", stored);
  return () => {
    target.removeEventListener("cybertrace-progress-changed", changed);
    target.removeEventListener("cybertrace-progress-synced", changed);
    target.removeEventListener("storage", stored);
  };
}
