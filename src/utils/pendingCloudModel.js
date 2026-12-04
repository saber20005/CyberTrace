import { readPendingEnvelope } from "./pendingInvestigation.js";
const same = (a,b) => JSON.stringify(a?.attempt??null)===JSON.stringify(b?.attempt??null);
export function planPendingSync(local,remote,base,caseData,stamp,now=Date.now()) {
  const read = raw => {
    if (!raw || raw.schemaVersion!==1 || !Number.isSafeInteger(raw.revision) || raw.revision<1 || raw.revision>1000000) throw Error("invalid-pending-revision");
    return {...raw,pending:readPendingEnvelope(raw.pending,caseData,stamp,now)};
  };
  const l=local==null?null:readPendingEnvelope(local,caseData,stamp,now);
  if (local!=null&&!l) throw Error("stale-local-pending");
  const r=remote==null?null:read(remote), b=base==null?null:read(base);
  const upload=revision=>({action:"upload",document:{schemaVersion:1,revision,pending:l}});
  if (!r) return b?{action:"conflict"}:l?upload(1):{action:"empty"};
  // A pending attempt from an older completion or expired scenario must not
  // be restored. A current validated draft can replace it.
  if (!r.pending) return l?upload(r.revision+1):{action:"empty"};
  if (same(l,r.pending)) return {action:"unchanged",document:r};
  if (b?.pending && b.revision<=r.revision) {
    if (same(l,b.pending)) return {action:"download",document:r};
    if (l && b.revision===r.revision && same(b.pending,r.pending)) return upload(r.revision+1);
    return {action:"conflict"};
  }
  if (!l) return {action:"download",document:r};
  return {action:"conflict"};
}
