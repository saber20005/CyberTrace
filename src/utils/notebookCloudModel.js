import { getWorkspaceCase } from "../data/investigationWorkspace.js";
import { normalizeWorkspaceNotebook } from "./workspaceNotes.js";

export const knownNotebook = id => Boolean(getWorkspaceCase(id));
const equal = (a,b) => JSON.stringify(a)===JSON.stringify(b);
export function readNotebookDocument(raw,caseId) {
  if (!knownNotebook(caseId) || !raw || raw.schemaVersion!==1 ||
      !Number.isSafeInteger(raw.revision) || raw.revision<1 || raw.revision>1000000 ||
      !raw.notebook || typeof raw.notebook!=="object") throw Error("invalid-notebook-document");
  const n=normalizeWorkspaceNotebook(raw.notebook,caseId);
  if (!equal(n,{hypothesis:raw.notebook.hypothesis,notes:raw.notebook.notes,pinned:raw.notebook.pinned}))
    throw Error("invalid-notebook-data");
  return {schemaVersion:1,revision:raw.revision,notebook:n};
}
export function planNotebookSync(input,remoteRaw,baseRaw,caseId) {
  if (!knownNotebook(caseId)) throw Error("unknown-notebook");
  const notebook=normalizeWorkspaceNotebook(input,caseId);
  const remote=remoteRaw==null?null:readNotebookDocument(remoteRaw,caseId);
  const base=baseRaw==null?null:readNotebookDocument(baseRaw,caseId);
  const empty=equal(notebook,normalizeWorkspaceNotebook(null,caseId));
  const upload=revision=>({action:"upload",document:{schemaVersion:1,revision,notebook}});
  if (!remote) return base?{action:"conflict"}:empty?{action:"empty"}:upload(1);
  if (equal(notebook,remote.notebook)) return {action:"unchanged",document:remote};
  if (base && base.revision<=remote.revision) {
    if (equal(notebook,base.notebook)) return {action:"download",document:remote};
    if (base.revision===remote.revision && equal(base.notebook,remote.notebook)) return upload(remote.revision+1);
  }
  if (!base && empty) return {action:"download",document:remote};
  return {action:"conflict"};
}
