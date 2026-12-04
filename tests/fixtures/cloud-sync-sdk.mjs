export const auth={currentUser:null};
export const db={};
export const fixture={};
export const snapshot=(value,fromCache=false,pending=false)=>({exists:()=>value!==null,data:()=>structuredClone(value),metadata:{fromCache,hasPendingWrites:pending}});
export function reset(){Object.assign(fixture,{documents:new Map(),subscriptions:[],attempts:[],commits:[],reads:[],transactionReads:[],txGate:null,readGate:null,offline:false});auth.currentUser=null;}
reset();
export const doc=(_db,...path)=>({path:path.join('/'),uid:path[1]});
export const onSnapshot=(ref,_options,next,error)=>{const read={ref,next,error,stopped:false};fixture.subscriptions.push(read);return()=>{read.stopped=true;};};
export const getDocFromServer=async ref=>{fixture.reads.push(ref.path);if(fixture.readGate)await fixture.readGate;if(fixture.offline)throw Object.assign(new Error('offline'),{code:'unavailable'});return snapshot(fixture.documents.get(ref.path)??null);};
export const runTransaction=async(_db,task)=>{const pending=[];const result=await task({get:async ref=>{fixture.transactionReads.push(ref.path);if(fixture.txGate)await fixture.txGate;if(fixture.offline)throw Object.assign(new Error('offline'),{code:'unavailable'});return snapshot(fixture.documents.get(ref.path)??null);},set:(ref,value)=>{const write={path:ref.path,uid:ref.uid,authUid:auth.currentUser?.uid,value:structuredClone(value)};fixture.attempts.push(write);pending.push(write);}});for(const write of pending){if(auth.currentUser?.uid!==write.uid)throw Object.assign(new Error('owner denied'),{code:'permission-denied'});fixture.documents.set(write.path,write.value);fixture.commits.push(write);}return result;};
