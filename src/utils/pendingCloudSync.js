import { doc, runTransaction } from "firebase/firestore";
import { auth } from "../firebase.js";
import { db } from "./firestoreClient.js";
import { progressKey } from "./progressScope.js";
import { cloudSyncEnabled } from "./cloudSyncPreferences.js";
import { getCaseResults } from "./caseProgress.js";
import { pendingAttemptKey, readPendingEnvelope } from "./pendingInvestigation.js";
import { planPendingSync } from "./pendingCloudModel.js";
const stamp = result => result ? result.attempts+":"+new Date(result.lastCompletedAt).toISOString() : null;
export async function syncPendingAttempt(uid,caseData,attempt,isCurrent) {
  if (!uid || auth.currentUser?.uid!==uid || !cloudSyncEnabled(uid) ||
      import.meta.env.VITE_SOC_CLOUD_SYNC!=="true") throw Error("pending-sync-not-enabled");
  const key=pendingAttemptKey(caseData.id), baseKey=progressKey("cybertrace_pending_sync_base:"+caseData.id);
  const baseline=stamp(getCaseResults()[caseData.id]);
  const owner=()=>auth.currentUser?.uid===uid && pendingAttemptKey(caseData.id)===key && isCurrent() && stamp(getCaseResults()[caseData.id])===baseline;
  if (!owner()) throw Error("scope-changed");
  const raw=localStorage.getItem(key), rawBase=localStorage.getItem(baseKey);
  const local=raw?readPendingEnvelope(JSON.parse(raw),caseData,baseline):null;
  if (raw&&!local || local&&JSON.stringify(local.attempt)!==JSON.stringify(attempt) || !local&&attempt.step!==0)
    return {action:"conflict"};
  const reference=doc(db,"cybertraceUsers",uid,"pendingAttempts",caseData.id);
  const progress=doc(db,"cybertraceUsers",uid,"state","progress");
  const plan=await runTransaction(db,async tx=>{
    if(!owner()) throw Error("scope-changed");
    const [cloud,previous]=await Promise.all([tx.get(progress),tx.get(reference)]);
    if(!owner()) throw Error("scope-changed");
    const cloudResult=cloud.exists()?cloud.data()?.results?.[caseData.id]:null;
    if(stamp(cloudResult)!==baseline) return {action:"progress-first"};
    const next=planPendingSync(local,previous.exists()?previous.data():null,rawBase?JSON.parse(rawBase):null,caseData,baseline);
    if(next.action==="upload") tx.set(reference,next.document);
    return next;
  });
  if(!owner()) throw Error("scope-changed");
  if(!plan.document) return plan;
  if(localStorage.getItem(key)!==raw||localStorage.getItem(baseKey)!==rawBase) return {action:"conflict"};
  if(plan.action==="download"&&local) localStorage.setItem(progressKey("cybertrace_pending_recovery:"+caseData.id),raw);
  if(plan.document.pending) localStorage.setItem(key,JSON.stringify(plan.document.pending));
  localStorage.setItem(baseKey,JSON.stringify(plan.document));
  return plan;
}
