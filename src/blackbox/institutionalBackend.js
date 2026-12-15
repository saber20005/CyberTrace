import {getApps} from "firebase/app";
import {getAuth,getIdToken} from "firebase/auth";
import {auth} from "../firebase";
const siteKey=String(import.meta.env.VITE_BLACKBOX_APPCHECK_ENTERPRISE_SITE_KEY||"").trim();
export const institutionalPilotConfigured=Boolean(siteKey)&&import.meta.env.VITE_INSTITUTIONAL_PILOT_ENABLED==="true";
function requireAccounts(bb,ct){
 const app=getApps().find(a=>a.name==="cybertrace-blackbox-link");
 if(!institutionalPilotConfigured||!bb||!ct||app?.options.projectId!=="black-box-lab"||getAuth(app).currentUser?.uid!==bb||auth.currentUser?.uid!==ct)throw Error("pilot identity unavailable");
 return app;
}
async function invoke(bb,ct,data){
 const app=requireAccounts(bb,ct);
 const {initializeAppCheck,getAppCheck,ReCaptchaEnterpriseProvider}=await import("firebase/app-check");
 try{getAppCheck(app);}catch{initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(siteKey),isTokenAutoRefreshEnabled:true});}
 const {getFunctions,httpsCallable}=await import("firebase/functions");
 requireAccounts(bb,ct);
 const result=await httpsCallable(getFunctions(app,"us-central1"),"institutionalPilotAttempt",{timeout:30000})(data);
 requireAccounts(bb,ct);return result.data;
}
function validId(id){return typeof id==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(id);}
export async function readInstitutionalAttempt(bb,ct,id){
 if(!validId(id))throw Error("invalid attempt");
 return invoke(bb,ct,{action:"read",attemptId:id});
}
export async function submitInstitutionalInvestigation(bb,ct,id,report,consent){
 if(!validId(id)||typeof report!=="string"||report.trim().length<30||report.length>4000||consent!==true)throw Error("invalid pilot submission");
 requireAccounts(bb,ct);
 const cybertraceIdToken=await getIdToken(auth.currentUser,true);
 requireAccounts(bb,ct);
 return invoke(bb,ct,{action:"cybertrace",attemptId:id,report,consent:true,cybertraceIdToken});
}
