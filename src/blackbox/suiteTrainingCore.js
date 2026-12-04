export const SOC_IDS=Object.freeze(['PRO-SOC-001','PRO-SOC-002','PRO-SOC-003']);
const score=x=>Number.isInteger(x)&&x>=0&&x<=100&&x%20===0;
const fail=()=>{throw Error('invalid-premium-response');};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const version=x=>Number.isSafeInteger(x)&&x>=1&&x<=1000000;
export function parseTrainingSession(v,id,now=Date.now()){
 if(!SOC_IDS.includes(id)||!exact(v,['sessionId','expiresAtMs','challenge'])||typeof v.sessionId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v.sessionId)||!Number.isSafeInteger(v.expiresAtMs)||v.expiresAtMs<=now||v.expiresAtMs>now+21*60000)fail();
 const c=v.challenge;
 if(!exact(c,['schemaVersion','id','title','brief','evidence','tasks','credentialEligible','version','maxScore'])||c.schemaVersion!==1||c.id!==id||c.credentialEligible!==false||c.maxScore!==100||!version(c.version)||!str(c.title,120)||!str(c.brief,4000)||!Array.isArray(c.evidence)||c.evidence.length<3||c.evidence.length>20||!c.evidence.every(x=>str(x,1200))||!Array.isArray(c.tasks)||c.tasks.length!==5||!c.tasks.every(x=>exact(x,['id','prompt'])&&str(x.id,40)&&/^[a-z0-9-]+$/.test(x.id)&&str(x.prompt,600))||new Set(c.tasks.map(t=>t.id)).size!==5)fail();
 return v;
}
export function parseTrainingResult(v,id){
 if(!exact(v,['scenarioId','score','bestScore','maxScore','verifiedKnowledge','credentialEligible'])||v.scenarioId!==id||!score(v.score)||!score(v.bestScore)||v.bestScore<v.score||v.maxScore!==100||v.verifiedKnowledge!==true||v.credentialEligible!==false)fail();
 return v;
}
export function parseTrainingReport(v){
 if(!exact(v,['schemaVersion','asOf','scenarios','availableScenarios','assessedScenarios','averageBestScore','credentialEligible','scoreKind'])||v.schemaVersion!==1||typeof v.asOf!=='string'||!Number.isFinite(Date.parse(v.asOf))||v.credentialEligible!==false||v.scoreKind!=='verified-knowledge-only'||!Array.isArray(v.scenarios)||v.scenarios.length!==SOC_IDS.length)fail();
 for(const [i,row] of v.scenarios.entries()){
  if(!row||row.id!==SOC_IDS[i])fail();
  if(row.status==='unavailable'){if(!exact(row,['id','status','bestScore'])||row.bestScore!==null)fail();continue;}
  if(!str(row.title,120)||!version(row.version))fail();
  if(row.status==='assessed'){if(!exact(row,['id','title','version','status','bestScore','updatedAtMs'])||!score(row.bestScore)||!Number.isSafeInteger(row.updatedAtMs)||row.updatedAtMs<0||row.updatedAtMs>Date.parse(v.asOf))fail();}
  else if(!['not-attempted','version-changed'].includes(row.status)||!exact(row,['id','title','version','status','bestScore'])||row.bestScore!==null)fail();
 }
 const assessed=v.scenarios.filter(x=>x.status==='assessed');
 if(v.availableScenarios!==v.scenarios.filter(x=>x.status!=='unavailable').length||v.assessedScenarios!==assessed.length||v.averageBestScore!==(assessed.length?Math.round(assessed.reduce((n,x)=>n+x.bestScore,0)/assessed.length):null))fail();
 return v;
}
