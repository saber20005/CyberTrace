import test,{beforeEach,after} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {auth,fixture,reset,snapshot} from './fixtures/cloud-sync-sdk.mjs';
register(new URL('./fixtures/cloud-sync-loader.mjs',import.meta.url));
const scope=await import('../src/utils/progressScope.js');
const cloud=await import('../src/utils/cloudProgress.js');
const originalStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
const originalWindow=globalThis.window;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve;return{promise:new Promise(done=>{resolve=done}),resolve:()=>resolve()};};
const row=(score,attempts=1)=>({attempts,lastScore:score,bestScore:score,lastCompletedAt:'2026-11-30T00:00:00.000Z'});
const progress=(score=30,xp=score)=>({schemaVersion:1,results:{'INC-0417':row(score)},completed:['INC-0417'],xp});
function owner(uid,value){auth.currentUser=uid?{uid}:null;scope.setProgressOwner(uid);if(value){localStorage.setItem(scope.progressKey('cybertrace_xp'),String(value.xp));localStorage.setItem(scope.progressKey('cybertrace_case_results'),JSON.stringify(value.results));localStorage.setItem(scope.progressKey('cybertrace_completed_cases'),JSON.stringify(value.completed));}}
function start(){localStorage.setItem('cybertrace_cloud_sync_opt_in:A','yes');return cloud.startCloudSync('A',()=>{});}
beforeEach(()=>{reset();const saved=new Map();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,String(value))}});globalThis.window=new EventTarget();});
after(()=>{scope.setProgressOwner(null);if(originalStorage)Object.defineProperty(globalThis,'localStorage',originalStorage);else delete globalThis.localStorage;if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;});
test('a stopped transaction cannot read the next owner or stage a write after tx.get resumes',async()=>{
 owner('A',progress(30));const gate=deferred();fixture.txGate=gate.promise;
 const stop=start();fixture.subscriptions[0].next(snapshot(null));await tick();
 assert.equal(fixture.transactionReads.length,1);owner('B',progress(70));stop();gate.resolve();await tick();
 assert.deepEqual(fixture.attempts,[]);
 assert.deepEqual(fixture.commits,[]);
});
test('manual read from a stopped owner does not import A data into B or publish',async()=>{
 owner('A',progress(30));fixture.documents.set('cybertraceUsers/A/state/progress',progress(70));const gate=deferred();fixture.readGate=gate.promise;
 const stop=start();const read=stop.syncNow();await tick();owner('B',progress(10));stop();gate.resolve();assert.equal(await read,false);
 assert.equal(localStorage.getItem(scope.progressKey('cybertrace_xp')),'10');assert.equal(fixture.attempts.length,0);
});
test('offline retry and cached/server echoes preserve best score and XP without duplicate writes',async()=>{
 owner('A',progress(70,140));fixture.documents.set('cybertraceUsers/A/state/progress',progress(30,40));const stop=start();
 fixture.offline=true;assert.equal(await stop.syncNow(),false);assert.equal(fixture.commits.length,0);
 fixture.offline=false;assert.equal(await stop.syncNow(),true);assert.equal(fixture.commits.length,1);
 fixture.subscriptions[0].next(snapshot(fixture.commits[0].value));fixture.subscriptions[0].next(snapshot(progress(10,10),true));
 fixture.subscriptions[0].next(snapshot(fixture.commits[0].value));await tick();assert.equal(fixture.commits.length,1);
 assert.equal(localStorage.getItem(scope.progressKey('cybertrace_xp')),'140');
 assert.equal(JSON.parse(localStorage.getItem(scope.progressKey('cybertrace_case_results')))['INC-0417'].bestScore,70);stop();
});
test('a persisted cloud merge advances an older quota fallback for the same owner',async()=>{
 const xp=await import('../src/utils/xp.js');
 owner('A',progress(70,140));
 const save=localStorage.setItem;
 localStorage.setItem=(key,value)=>{if(key===scope.progressKey('cybertrace_xp'))throw new Error('Quota');save(key,value);};
 assert.equal(xp.addXP(70).newXP,210);
 localStorage.setItem=save;
 fixture.documents.set('cybertraceUsers/A/state/progress',progress(70,400));
 const stop=start();
 try {
  assert.equal(await stop.syncNow(),true);
  assert.equal(localStorage.getItem(scope.progressKey('cybertrace_xp')),'400');
  assert.equal(xp.getXP(),400,'a saved cloud balance must supersede the older unsaved fallback');
  assert.equal(xp.addXP(70).newXP,470,'the next award starts from the merged balance');
 } finally {stop();}
});
