import test from 'node:test';
import assert from 'node:assert/strict';
import { observeAuthStartup, AUTH_STARTUP_TIMEOUT_MS } from '../src/utils/authStartup.js';

function fixture() {
  let next, error, timer, canceled = false, unsubscribed = false;
  const users = [], problems = [];
  const stop = observeAuthStartup({
    subscribe: (n, e) => { next = n; error = e; return () => { unsubscribed = true; }; },
    onUser: user => users.push(user),
    onProblem: reason => problems.push(reason),
    schedule: (fn, delay) => { assert.equal(delay, AUTH_STARTUP_TIMEOUT_MS); timer = fn; return 1; },
    cancel: id => { assert.equal(id, 1); canceled = true; },
  });
  return { next, error, timeout: () => timer(), stop, users, problems,
    canceled: () => canceled, unsubscribed: () => unsubscribed };
}
test('slow Auth provides recovery without pretending a user is a guest', () => {
  const f = fixture();
  f.timeout();
  assert.deepEqual(f.problems, ['timeout']);
  assert.deepEqual(f.users, []);
  const user = { uid: 'synthetic-user' };
  f.next(user);
  assert.deepEqual(f.users, [user]);
  f.stop();
});
test('normal guest or authenticated resolution clears startup deadline', () => {
  const f = fixture();
  f.next(null);
  assert.equal(f.canceled(), true);
  f.timeout(); // even a stale queued timer cannot change the ready state
  f.error(new Error('late'));
  f.next({ uid: 'synthetic-user' });
  assert.deepEqual(f.users, [null, { uid: 'synthetic-user' }]);
  assert.deepEqual(f.problems, []);
  f.stop();
});
test('observer failure reports recovery but does not unlock the application', () => {
  const f = fixture();
  f.error(new Error('offline'));
  assert.deepEqual(f.problems, ['error']);
  assert.deepEqual(f.users, []);
  assert.equal(f.canceled(), true);
  f.stop();
});
test('cleanup cancels the timer and ignores stale callbacks (StrictMode/unmount)', () => {
  const f = fixture();
  f.stop();
  assert.equal(f.canceled(), true);
  assert.equal(f.unsubscribed(), true);
  f.timeout();
  f.next({ uid: 'stale' });
  f.error(new Error('stale'));
  assert.deepEqual(f.users, []);
  assert.deepEqual(f.problems, []);
});
test('synchronous registration failure remains fail-closed', () => {
  const problems = [], users = [];
  const stop = observeAuthStartup({
    subscribe() { throw new Error('unavailable'); },
    onUser: user => users.push(user),
    onProblem: reason => problems.push(reason),
  });
  assert.deepEqual(problems, ['error']);
  assert.deepEqual(users, []);
  stop();
});
