import test from 'node:test';
import assert from 'node:assert/strict';
import {SOC_IDS,parseTrainingSession,parseTrainingReport,parseTrainingResult} from '../src/blackbox/suiteTrainingCore.js';
const now=Date.parse('2026-12-04T12:00:00Z'),id=SOC_IDS[1];
const session={sessionId:'12345678-1234-1234-1234-123456789012',expiresAtMs:now+60000,challenge:{schemaVersion:1,id,title:'Fixture',brief:'Evidence',evidence:['a','b','c'],tasks:Array.from({length:5},(_,i)=>({id:'task-'+i,prompt:'Review '+i})),credentialEligible:false,version:1,maxScore:100}};
test('accepts bounded matching scenario only without private answers',()=>{
 assert.equal(parseTrainingSession(session,id,now),session);
 for(const v of [{...session,expiresAtMs:now},{...session,challenge:{...session.challenge,id:SOC_IDS[0]}},{...session,challenge:{...session.challenge,answers:{}}}])assert.throws(()=>parseTrainingSession(v,id,now));
 const result={scenarioId:id,score:60,bestScore:80,maxScore:100,verifiedKnowledge:true,credentialEligible:false};
 assert.equal(parseTrainingResult(result,id),result);assert.throws(()=>parseTrainingResult({...result,credentialEligible:true},id));
});
test('report distinguishes unavailable and unattempted from assessed zero and validates averages',()=>{
 const scenarios=[{id:SOC_IDS[0],status:'unavailable',bestScore:null},{id,title:'Fixture',version:1,status:'assessed',bestScore:0,updatedAtMs:now},{id:SOC_IDS[2],title:'Other',version:1,status:'not-attempted',bestScore:null}];
 const report={schemaVersion:1,asOf:new Date(now).toISOString(),scenarios,availableScenarios:2,assessedScenarios:1,averageBestScore:0,credentialEligible:false,scoreKind:'verified-knowledge-only'};
 assert.equal(parseTrainingReport(report),report);
 assert.throws(()=>parseTrainingReport({...report,averageBestScore:100}));
 assert.throws(()=>parseTrainingReport({...report,scenarios:[...scenarios.slice(0,2),{...scenarios[2],bestScore:0}]}));
});
