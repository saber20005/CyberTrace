import { doc, runTransaction } from "firebase/firestore";
import { auth } from "../firebase.js";
import { db } from "./firestoreClient.js";
import { progressKey } from "./progressScope.js";
import { cloudSyncEnabled } from "./cloudSyncPreferences.js";
import { planSocSync, knownSocShift, sameSocSession, readSocDocument } from "./socCloudModel.js";
import { socSessionKey, normalizeSocSession } from "./socShiftSession.js";

// Explicit sync for the current signed-in account only. No guest migration,
// XP writes, or overwrite of an independently edited attempt.
export async function syncSocSession(uid,shiftId,session,isCurrent, resolution = null) {
  if (!knownSocShift(shiftId) || !uid || auth.currentUser?.uid !== uid ||
      !cloudSyncEnabled(uid) || import.meta.env.VITE_SOC_CLOUD_SYNC !== "true")
    throw Error("soc-sync-not-enabled");
  const key=socSessionKey(shiftId);
  const baseKey=progressKey("cybertrace_soc_sync_base:"+shiftId);
  const owner=()=>auth.currentUser?.uid===uid && socSessionKey(shiftId)===key && isCurrent();
  const originalLocal=localStorage.getItem(key);
  if (originalLocal && !sameSocSession(normalizeSocSession(JSON.parse(originalLocal),shiftId),session)) return {action:"conflict"};
  const stored=localStorage.getItem(baseKey);
  const base=stored?JSON.parse(stored):null;
  if (!owner()) throw Error("soc-scope-changed");
  const reference=doc(db,"cybertraceUsers",uid,"socSessions",shiftId);
  const plan=await runTransaction(db,async tx=>{
    if (!owner()) throw Error("soc-scope-changed");
    const snap=await tx.get(reference);
    if (!owner()) throw Error("soc-scope-changed");
    const remote=snap.exists()?readSocDocument(snap.data(),shiftId):null;
    if (resolution && (!remote || remote.revision!==resolution.revision || !sameSocSession(remote.session,resolution.session))) return {action:"conflict",remote};
    const next=resolution?.choice==="cloud" ? {action:"download",document:remote} : resolution?.choice==="local" ? {action:"upload",document:{schemaVersion:1,revision:remote.revision+1,session}} : planSocSync(session,remote,base,shiftId);
    if (next.action==="conflict") return {...next,remote};
    if (next.action==="upload") {
      if (remote && (resolution?.choice==="local" || remote.session.correlationId !== null)) {
        // Preserve completed attempts and explicitly superseded conflict copies.
        tx.set(doc(db,"cybertraceUsers",uid,"socArchives",shiftId+"-"+remote.revision),remote);
      }
      tx.set(reference,next.document);
    }
    return next;
  });
  if (!owner()) throw Error("soc-scope-changed");
  if (plan.action==="conflict" || plan.action==="empty") return plan;
  // A second tab may have edited this owner while the transaction ran.
  if (localStorage.getItem(key)!==originalLocal || localStorage.getItem(baseKey)!==stored)
    return {action:"conflict"};
  // The transaction has confirmed the snapshot. Write only to the captured
  // owner key; on failure the local attempt stays usable and can be retried.
  if (plan.action==="download" && !sameSocSession(session,plan.document.session)) {
    // Preserve the replaced local attempt before any overwrite; never silently discard it.
    localStorage.setItem(progressKey("cybertrace_soc_recovery:"+shiftId),JSON.stringify(session));
  }
  localStorage.setItem(key,JSON.stringify(plan.document.session));
  localStorage.setItem(baseKey,JSON.stringify(plan.document));
  return plan;
}
