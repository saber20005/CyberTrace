import { doc, runTransaction } from "firebase/firestore";
import { auth } from "../firebase.js";
import { db } from "./firestoreClient.js";
import { progressKey } from "./progressScope.js";
import { cloudSyncEnabled } from "./cloudSyncPreferences.js";
import { notebookKey, normalizeWorkspaceNotebook } from "./workspaceNotes.js";
import { planNotebookSync, knownNotebook } from "./notebookCloudModel.js";

// Account-only private notes, never training grades or shared skill receipts.
export async function syncNotebook(uid,caseId,notebook,isCurrent) {
  if (!knownNotebook(caseId) || !uid || auth.currentUser?.uid!==uid ||
      !cloudSyncEnabled(uid) || import.meta.env.VITE_SOC_CLOUD_SYNC!=="true") throw Error("notebook-sync-not-enabled");
  const key=notebookKey(caseId), baseKey=progressKey("cybertrace_notebook_sync_base:"+caseId);
  const owner=()=>auth.currentUser?.uid===uid && notebookKey(caseId)===key && isCurrent();
  if (!owner()) throw Error("scope-changed");
  const original=localStorage.getItem(key), rawBase=localStorage.getItem(baseKey);
  if (original && JSON.stringify(normalizeWorkspaceNotebook(JSON.parse(original),caseId))!==JSON.stringify(notebook))
    return {action:"conflict"};
  const base=rawBase?JSON.parse(rawBase):null;
  const ref=doc(db,"cybertraceUsers",uid,"notebooks",caseId);
  const plan=await runTransaction(db,async tx=>{
    if(!owner()) throw Error("scope-changed");
    const snap=await tx.get(ref);
    if(!owner()) throw Error("scope-changed");
    const next=planNotebookSync(notebook,snap.exists()?snap.data():null,base,caseId);
    if(next.action==="upload") tx.set(ref,next.document);
    return next;
  });
  if(!owner()) throw Error("scope-changed");
  if(plan.action==="empty" || plan.action==="conflict") return plan;
  if(localStorage.getItem(key)!==original || localStorage.getItem(baseKey)!==rawBase) return {action:"conflict"};
  if(plan.action==="download") localStorage.setItem(progressKey("cybertrace_notebook_recovery:"+caseId),JSON.stringify(notebook));
  localStorage.setItem(key,JSON.stringify(plan.document.notebook));
  localStorage.setItem(baseKey,JSON.stringify(plan.document));
  return plan;
}
