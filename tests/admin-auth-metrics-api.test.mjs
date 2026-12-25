import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAuthMetricsHandler} from '../api/admin/auth-metrics.mjs';
import {makeAdminSummaryHandler} from '../api/admin/summary.mjs';
const mock=()=>({code:0,body:null,setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
const auth={authorization:'Bearer a.b.c'};
test('rejects method, missing token, invalid token and non-admin before upstream calls',async()=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error('unexpected');};
 const handler=makeAuthMetricsHandler({env:{},fetcher,verify:async()=>({uid:'user',admin:false})});
 for(const [method,headers,code] of [['POST',auth,405],['GET',{},401],['GET',auth,403]]){
  const res=mock();await handler({method,headers},res);assert.equal(res.code,code);
 }
 const invalid=makeAuthMetricsHandler({env:{},fetcher,verify:async()=>{throw Error('invalid');}});
 const res=mock();await invalid({method:'GET',headers:auth},res);assert.equal(res.code,401);assert.equal(calls,0);
});
test('admin with no production flag gets unavailable rather than fake data',async()=>{
 const handler=makeAuthMetricsHandler({env:{VERCEL_ENV:'production'},verify:async()=>({uid:'admin',admin:true}),fetcher:async()=>{throw Error('unexpected');}});
 const res=mock();await handler({method:'GET',headers:auth},res);assert.equal(res.code,200);assert.equal(res.body.status,'data_source_not_configured');assert.equal(res.body.metrics,null);
});
test('missing WIF setup fails closed even when enabled',async()=>{
 const handler=makeAuthMetricsHandler({env:{VERCEL_ENV:'production',ADMIN_AUTH_METRICS_ENABLED:'true'},verify:async()=>({uid:'admin',admin:true})});
 const res=mock();await handler({method:'GET',headers:auth},res);assert.equal(res.code,503);assert.equal(res.body.metrics,null);
});

test('catalog and account aggregates require a current admin before and after scan, including cache reads',async()=>{
 const {Buffer}=await import('node:buffer');
 const uid='manager-fixture',authTime=2000000000;
 const token='a.'+Buffer.from(JSON.stringify({auth_time:authTime})).toString('base64url')+'.c';
 const headers={authorization:'Bearer '+token,'x-vercel-oidc-token':'fixture-only'};
 const env={VERCEL_ENV:'production',ADMIN_AUTH_METRICS_ENABLED:'true',ADMIN_METRICS_WIF_AUDIENCE:'//iam.googleapis.com/projects/123/locations/global/workloadIdentityPools/test-pool/providers/test-provider',ADMIN_METRICS_SERVICE_ACCOUNT:'readonly@cybertrace-48ab0.iam.gserviceaccount.com'};
 let role=true,disabled=false,validSince='1999999999',scans=0,removeDuringScan=false;
 const fetcher=async url=>{
  let data;
  if(url==='https://sts.googleapis.com/v1/token')data={access_token:'fixture-sts'};
  else if(url.startsWith('https://iamcredentials.googleapis.com/'))data={accessToken:'fixture-access'};
  else if(url.includes('accounts:lookup'))data={users:[{localId:uid,disabled,validSince,customAttributes:JSON.stringify({admin:role})}]};
  else if(url.includes('accounts:batchGet')){scans++;data={users:[{localId:'private-fixture-user',createdAt:'1700000000000',providerUserInfo:[]}]};if(removeDuringScan)role=false;}
  else throw Error('unexpected URL');
  return {ok:true,json:async()=>data};
 };
 const create=()=>makeAuthMetricsHandler({env,fetcher,verify:async()=>({uid,admin:true})});
 const handler=create();
 const call=async h=>{const res=mock();await h({method:'GET',headers},res);return res;};
 let result=await call(handler);assert.equal(result.code,200);assert.equal(result.body.metrics.totalAccounts,1);assert.equal(result.body.metrics.loginEventsToday,null);
 assert.equal(result.body.catalog.source,'published-case-catalog');
 assert.equal(result.body.catalog.categories.reduce((sum,row)=>sum+row.count,0),result.body.catalog.cases);
 assert(!JSON.stringify(result.body).includes('private-fixture-user'));
 assert.equal((await call(handler)).code,200);assert.equal(scans,1);
 const summary=makeAdminSummaryHandler({env,fetcher,verify:async()=>({uid,admin:true})});
 const summaryResult=await call(summary);
 assert.equal(summaryResult.code,200);
 assert.equal(summaryResult.body.metrics,null);
 assert.equal(scans,1,'legacy summary does not enumerate accounts');
 role=false;assert.equal((await call(handler)).code,403);assert.equal(scans,1);
 assert.equal((await call(summary)).code,403,'legacy summary denies a removed admin claim');
 role=true;disabled=true;assert.equal((await call(handler)).code,403);
 assert.equal((await call(summary)).code,403);
 disabled=false;validSince=String(authTime);assert.equal((await call(handler)).code,403);
 assert.equal((await call(summary)).code,403);
 const unavailable=makeAdminSummaryHandler({env:{},fetcher,verify:async()=>({uid,admin:true})});
 assert.equal((await call(unavailable)).code,503);
 validSince='1999999999';removeDuringScan=true;result=await call(create());assert.equal(result.code,403);assert.equal(Object.hasOwn(result.body,'catalog'),false);
});

test('malformed headers never reach token verifier or upstream',async()=>{
 let verifications=0;
 const handler=makeAuthMetricsHandler({env:{},verify:async()=>{verifications++;throw Error('unexpected');},
  fetcher:async()=>{throw Error('unexpected upstream');}});
 for(const authorization of [['Bearer a.b.c'],'Bearer a.b.c\n','Bearer a..c','Bearer '+ 'a'.repeat(8193)+'.b.c']){
  const res=mock();await handler({method:'GET',headers:{authorization}},res);assert.equal(res.code,401);
 }
 assert.equal(verifications,0);
});
