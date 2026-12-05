import {getApps} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {SOC_IDS,parseTrainingSession,parseTrainingResult,parseTrainingReport} from './suiteTrainingCore.js';
const siteKey=String(import.meta.env?.VITE_BLACKBOX_APPCHECK_ENTERPRISE_SITE_KEY??'').trim();
export const suiteTrainingConfigured=Boolean(siteKey)&&import.meta.env?.VITE_SUITE_TRAINING_ENABLED==='true';
function requireAccount(uid){
 const app=getApps().find(x=>x.name==='cybertrace-blackbox-link');
 if(!suiteTrainingConfigured||!uid||app?.options.projectId!=='black-box-lab'||getAuth(app).currentUser?.uid!==uid)throw Error('premium-unavailable');
 return app;
}
async function call(uid,name,data){
 const app=requireAccount(uid);
 const c=await import('firebase/app-check');
 try{c.getAppCheck(app);}catch{c.initializeAppCheck(app,{provider:new c.ReCaptchaEnterpriseProvider(siteKey),isTokenAutoRefreshEnabled:true});}
 const f=await import('firebase/functions');
 requireAccount(uid);
 const reply=await f.httpsCallable(f.getFunctions(app,'us-central1'),name,{timeout:30000})(data);
 requireAccount(uid);
 return reply.data;
}
export async function beginTraining(uid,id){
 if(!SOC_IDS.includes(id))throw Error('invalid-scenario');
 return parseTrainingSession(await call(uid,'beginSuitePremiumSoc',{scenarioId:id}),id);
}
export async function submitTraining(uid,session,responses){
 const id=session?.challenge?.id;
 parseTrainingSession(session,id);
 return parseTrainingResult(await call(uid,'submitSuitePremiumSoc',{scenarioId:id,sessionId:session.sessionId,responses}),id);
}
export async function readTrainingReport(uid){
 return parseTrainingReport(await call(uid,'getSuitePremiumReport',{}));
}
