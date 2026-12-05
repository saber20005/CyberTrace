import test from 'node:test';
import assert from 'node:assert/strict';
import {EVENTS,searchEvents,eventHistogram,assessCorrelation} from '../src/blackbox/siemSimulator.js';
test('exact field filters and text terms operate on only synthetic logs',()=>{
 assert.equal(searchEvents('').length,12);
 assert.deepEqual(searchEvents('SOURCE=AUTH severity=high').map(x=>x.id),['E03']);
 assert.deepEqual(searchEvents('host=ws-17 sync-check.example').map(x=>x.id),['E06','E07']);
 assert.deepEqual(searchEvents('host=unknown'),[]);
 for(const q of ['unknown=value','source=','host=a=b','x '.repeat(100),'a b c d e f g h i'])assert.throws(()=>searchEvents(q));
 assert.equal(eventHistogram(EVENTS).reduce((sum,[,n])=>sum+n,0),12);
});
test('correlation requires complete related evidence without backup noise',()=>{
 const ids=['E02','E03','E04','E06','E07','E09'];
 assert.deepEqual(assessCorrelation(ids),{found:6,total:6,noise:0,score:100,complete:true});
 assert.equal(assessCorrelation([...ids,'E05']).score,90);
 assert.equal(assessCorrelation(['E05']).score,0);
 assert.equal(assessCorrelation([]).complete,false);
 assert.throws(()=>assessCorrelation(['E02','E02']));assert.throws(()=>assessCorrelation(['E99']));
});
