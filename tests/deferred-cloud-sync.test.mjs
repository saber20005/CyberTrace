import test from 'node:test';
import assert from 'node:assert/strict';
import { deferCloudSync } from '../src/utils/deferredCloudSync.js';
const gate = () => { let resolve; const promise = new Promise(r => { resolve=r; }); return {resolve,promise}; };
test('pending import cannot start a listener for a departed owner', async () => {
  const g=gate(); let starts=0, owner=true;
  const d=deferCloudSync({load:()=>g.promise,isCurrent:()=>owner,start:()=>{starts++;},onError:()=>assert.fail('unexpected error')});
  const retry=d.syncNow(); owner=false; d.stop(); g.resolve({});
  assert.equal(await retry,false); assert.equal(starts,0);
});
test('concurrent startup and manual sync share one load and cleanup', async () => {
  const g=gate(); let loads=0,starts=0,stops=0,reads=0;
  const d=deferCloudSync({load:()=>{loads++;return g.promise;},isCurrent:()=>true,start:()=>{starts++; const stop=()=>{stops++;}; stop.syncNow=async()=>{reads++;return true;}; return stop;},onError:()=>assert.fail('unexpected error')});
  const retry=d.syncNow(); g.resolve({});
  assert.equal(await retry,true); assert.equal(loads,1); assert.equal(starts,1); assert.equal(reads,1);
  d.stop(); assert.equal(stops,1); assert.equal(await d.syncNow(),false);
});
test('failed import reports failure and allows retry without a stale listener', async () => {
  let loads=0, errors=0;
  const d=deferCloudSync({load:async()=>{if(++loads===1)throw Error('offline');return {};},isCurrent:()=>true,start:()=>Object.assign(()=>{}, {syncNow:async()=>true}),onError:()=>{errors++;}});
  assert.equal(await d.syncNow(),false); assert.equal(errors,1);
  assert.equal(await d.syncNow(),true); assert.equal(loads,2); d.stop();
});
