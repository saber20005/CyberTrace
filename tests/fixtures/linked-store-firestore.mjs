import {state} from './linked-store-auth.mjs';
state.imports++;
const database={};
export function getFirestore(){state.reads++;return database;}
export const doc=(_db,...path)=>path.join('/');
export const collection=doc;
export function onSnapshot(ref,_options,next,error){
  const row={ref,next,error,stopped:false};state.subscriptions.push(row);
  return ()=>{row.stopped=true;};
}
export async function runTransaction(_db,callback){
  return callback({async get(){if(state.readGate)await state.readGate;return {exists:()=>false};},set(ref,value){state.writes.push({ref,value});}});
}
export const serverTimestamp=()=>null;
