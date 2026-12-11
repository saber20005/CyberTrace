import test from 'node:test';
import assert from 'node:assert/strict';
import {lazyStore,watchLazyStore} from '../src/blackbox/lazyStore.js';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const gate=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {resolve,promise};};
test('initialization is not invoked until needed, and concurrent callers share it',async()=>{
 let count=0;const g=gate();const load=lazyStore(()=>{count++;return g.promise;});
 assert.equal(count,0);const a=load(),b=load();assert.equal(a,b);g.resolve('store');assert.equal(await a,'store');assert.equal(count,1);
});
test('failed SDK load can be retried',async()=>{
 let count=0;const load=lazyStore(()=>{if(++count===1)throw Error('offline');return 'store';});
 await assert.rejects(load(),/offline/);assert.equal(await load(),'store');assert.equal(count,2);
});
test('canceled watcher cannot subscribe after SDK load',async()=>{
 const g=gate();let starts=0;const stop=watchLazyStore({load:()=>g.promise,checkOwner:()=>{},subscribe:()=>{starts++;},onData:()=>assert.fail(),onError:()=>assert.fail()});
 stop();g.resolve({});await tick();assert.equal(starts,0);
});
test('changed owner is rejected before registering a database listener',async()=>{
 const g=gate();let owner=true,starts=0,errors=0;const stop=watchLazyStore({load:()=>g.promise,checkOwner:()=>{if(!owner)throw Error('owner');},subscribe:()=>{starts++;},onData:()=>assert.fail(),onError:error=>{assert.match(error.message,/owner/);errors++;}});
 owner=false;g.resolve({});await tick();assert.equal(starts,0);assert.equal(errors,1);stop();
});
test('late events after cancellation or identity change do not expose data',async()=>{
 let next,owner=true,stops=0,errors=0,values=[];
 const stop=watchLazyStore({load:async()=>({}),checkOwner:()=>{if(!owner)throw Error('owner');},subscribe:(_s,cb)=>{next=cb;return ()=>{stops++;};},onData:v=>values.push(v),onError:()=>{errors++;}});
 await tick();next(1);owner=false;next(2);stop();next(3);stop();assert.deepEqual(values,[1]);assert.equal(errors,1);assert.equal(stops,1);
});
