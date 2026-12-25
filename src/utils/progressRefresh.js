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
  const listeners = [
    ["cybertrace-progress-changed", changed],
    ["cybertrace-progress-synced", changed],
    ["storage", stored],
  ];
  for (const [event, handler] of listeners) target.addEventListener(event, handler);
  return () => {
    for (const [event, handler] of listeners) target.removeEventListener(event, handler);
  };
}
