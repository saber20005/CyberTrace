import test from "node:test";
import assert from "node:assert/strict";
import { subscribeProgressRefresh } from "../src/utils/progressRefresh.js";
import { setProgressOwner, progressKey } from "../src/utils/progressScope.js";

function fixture() {
  const target = new EventTarget();
  target.localStorage = {};
  let refreshes = 0;
  const stop = subscribeProgressRefresh(target, () => refreshes++);
  const stored = (key, storageArea = target.localStorage) => target.dispatchEvent(Object.assign(new Event("storage"), { key, storageArea }));
  return { target, stop, stored, count: () => refreshes };
}

test("refreshes both local result saves and cloud sync, then removes every listener", () => {
  const state = fixture();
  setProgressOwner(null);
  state.target.dispatchEvent(new Event("cybertrace-progress-changed"));
  state.target.dispatchEvent(new Event("cybertrace-progress-synced"));
  state.stored(progressKey("cybertrace_case_results"));
  assert.equal(state.count(), 3);
  state.stop();
  state.target.dispatchEvent(new Event("cybertrace-progress-changed"));
  state.target.dispatchEvent(new Event("cybertrace-progress-synced"));
  state.stored(progressKey("cybertrace_case_results"));
  assert.equal(state.count(), 3);
});

test("cross-tab progress follows the current owner and ignores notes, other users and session storage", () => {
  const state = fixture();
  setProgressOwner("learner-a");
  const previousOwnerKey = progressKey("cybertrace_case_results");
  for (const key of ["cybertrace_case_results", "cybertrace_completed_cases", "cybertrace_seen_cases", "cybertrace_xp"]) state.stored(progressKey(key));
  assert.equal(state.count(), 4);
  state.stored("cybertrace_case_results:v2:learner-b");
  state.stored("cybertrace_case_results:v2:guest");
  state.stored("cybertrace_case_results");
  state.stored(progressKey("cybertrace_notebook"));
  state.stored(progressKey("cybertrace_case_results"), {});
  state.stored(undefined);
  assert.equal(state.count(), 4);
  setProgressOwner("learner-b");
  state.stored(previousOwnerKey);
  assert.equal(state.count(), 4, "a late event for the previous account does not refresh the current account");
  state.stored(progressKey("cybertrace_case_results"));
  assert.equal(state.count(), 5);
  state.stored(null);
  assert.equal(state.count(), 6, "localStorage.clear affects current progress too");
  state.stop();
  setProgressOwner(null);
});
