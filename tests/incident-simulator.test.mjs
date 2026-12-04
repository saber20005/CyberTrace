import test from 'node:test';
import assert from 'node:assert/strict';
import {initialIncident,incidentCommand as run,incidentSummary} from '../src/blackbox/incidentSimulator.js';
const play=(...commands)=>commands.reduce(run,initialIncident());
test('inspection and unknown commands do not advance the incident',()=>{
 const s=initialIncident();
 for(const cmd of ['inspect alerts','inspect hosts','inspect identity','curl example.com','isolate arbitrary-host','']){const n=run(s,cmd);assert.equal(n.minute,0);assert.equal(n.history.length,0);}
 assert.deepEqual(s,initialIncident());
});
test('containment, evidence and recovery depend on concrete actions',()=>{
 const a=play('isolate ws-17','revoke analyst-17','capture ws-17','recover ws-17');
 assert.equal(a.recovered,true);assert.equal(a.exposure,1);assert.equal(incidentSummary(a).score,99);
 assert.equal(run(a,'wait').minute,a.minute);
 const premature=play('recover ws-17');assert.equal(premature.recovered,false);
 const lost=play('reboot ws-17','capture ws-17','isolate ws-17','revoke analyst-17','recover ws-17');
 assert.equal(lost.evidenceLost,true);assert.equal(lost.captured,false);assert.equal(lost.recovered,true);
 assert(incidentSummary(lost).score<incidentSummary(a).score);
});
test('unnecessary disruption and waiting affect outcomes; repeated actions bounded',()=>{
 const bad=play('isolate finance-02','wait','isolate ws-17','revoke analyst-17','capture ws-17','recover ws-17');
 assert.equal(bad.recovered,false);assert(bad.disruption>0);
 assert.equal(run(bad,'isolate finance-02').minute,bad.minute);
 const done=run(run(bad,'restore finance-02'),'recover ws-17');assert.equal(done.recovered,true);
 const timed=play(...Array(40).fill('wait'));assert.equal(timed.minute,30);assert.equal(timed.history.length,30);assert.equal(incidentSummary(timed).score,0);
 assert.equal(run(timed,'isolate ws-17').isolated,false);
});
