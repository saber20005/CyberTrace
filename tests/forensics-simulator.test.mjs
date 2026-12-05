import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHash} from 'node:crypto';
import {ARTIFACTS,sha256,createCase,acquire,verify,discard,appendTimeline,removeTimeline,assessCase} from '../src/blackbox/forensicsSimulator.js';
const subtle=webcrypto.subtle;
test('SHA-256 matches independent implementation and altered acquisition cannot be trusted',async()=>{
 assert.equal(await sha256(ARTIFACTS[0].content,subtle),createHash('sha256').update(ARTIFACTS[0].content).digest('hex'));
 let s=await acquire(createCase(),'F01','altered',subtle);
 assert.notEqual(s.copies.F01.originalHash,s.copies.F01.copyHash);
 s=await verify(s,'F01',subtle);assert.equal(s.copies.F01.verified,false);assert.throws(()=>appendTimeline(s,'F01'));
 s=discard(s,'F01');s=await acquire(s,'F01','read-only',subtle);
 assert.throws(()=>appendTimeline(s,'F01'));s=await verify(s,'F01',subtle);assert.equal(s.copies.F01.verified,true);
 s=appendTimeline(s,'F01');assert.equal(assessCase(s).mismatches,1);assert.throws(()=>appendTimeline(s,'F01'));
});
test('ordered verified evidence earns full score, false evidence and wrong order do not',async()=>{
 let s=createCase();
 for(const id of ['F06','F01','F02','F04','F05','F03']){
  s=await acquire(s,id,'read-only',subtle);s=await verify(s,id,subtle);
 }
 for(const id of ['F06','F01','F02','F04','F05'])s=appendTimeline(s,id);
 assert.equal(assessCase(s).ordered,false);assert.equal(assessCase(s).score,80);
 s=appendTimeline(removeTimeline(s,'F06'),'F06');assert.equal(assessCase(s).score,100);assert.equal(assessCase(s).complete,true);
 s=appendTimeline(s,'F03');assert.equal(assessCase(s).complete,false);
 s=discard(s,'F01');assert(!s.timeline.includes('F01'));assert.throws(()=>appendTimeline(s,'F01'));
});
