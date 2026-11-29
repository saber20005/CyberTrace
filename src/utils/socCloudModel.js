import { SOC_SHIFTS } from "../data/socShiftCatalog.js";
import { normalizeSocSession } from "./socShiftSession.js";

export const knownSocShift = id => SOC_SHIFTS.some(shift => shift.id === id);
export const sameSocSession = (a,b) => JSON.stringify(a) === JSON.stringify(b);
export function readSocDocument(raw, shiftId) {
  if (!knownSocShift(shiftId) || !raw || raw.schemaVersion !== 1 ||
      !Number.isSafeInteger(raw.revision) || raw.revision < 1 ||
      !raw.session || raw.session.version !== 1) throw Error("invalid-soc-document");
  const session = normalizeSocSession(raw.session,shiftId);
  if (JSON.stringify(session) !== JSON.stringify({
    version:raw.session.version,
    responses:Object.fromEntries(Object.entries(session.responses).map(([id])=>[id,{
      priorityId:raw.session.responses[id].priorityId,actionId:raw.session.responses[id].actionId,note:raw.session.responses[id].note
    }])),
    correlationId:raw.session.correlationId
  }) || Object.keys(raw.session.responses ?? {}).length !== Object.keys(session.responses).length) throw Error("invalid-soc-session");
  return {schemaVersion:1,revision:raw.revision,session};
}
const empty = state => Object.keys(state.responses).length === 0 && state.correlationId === null;

// Never combine decisions from two distinct attempts. A saved base is used
// only if the remote revision and content agree with it.
export function planSocSync(localRaw, remoteRaw, baseRaw, shiftId) {
  if (!knownSocShift(shiftId)) throw Error("unknown-shift");
  const local=normalizeSocSession(localRaw,shiftId);
  const remote=remoteRaw == null ? null : readSocDocument(remoteRaw,shiftId);
  const base=baseRaw == null ? null : readSocDocument(baseRaw,shiftId);
  if (!remote) return base ? {action:"conflict"} : empty(local) ? {action:"empty"} : {action:"upload",document:{schemaVersion:1,revision:1,session:local}};
  if (sameSocSession(local,remote.session)) return {action:"unchanged",document:remote};
  if (base && base.revision <= remote.revision) {
    if (sameSocSession(local,base.session)) return {action:"download",document:remote};
    if (base.revision === remote.revision && sameSocSession(base.session,remote.session)) return {action:"upload",document:{schemaVersion:1,revision:remote.revision+1,session:local}};
    return {action:"conflict"};
  }
  if (!base && empty(local)) return {action:"download",document:remote};
  return {action:"conflict"};
}
