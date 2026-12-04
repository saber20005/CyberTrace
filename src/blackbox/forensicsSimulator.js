// Local fictional evidence images represented by UTF-8 text, not actual disk images.
const evidence=(id,name,at,content)=>Object.freeze({id,name,at,content});
export const ARTIFACTS=Object.freeze([
 evidence('F01','auth.log','2026-11-18T09:02:00Z','09:02 analyst-17 unusual login from 198.51.100.21'),
 evidence('F02','process.log','2026-11-18T09:03:00Z','09:03 WS-17 unexpected document child process'),
 evidence('F03','backup.log','2026-11-18T09:03:30Z','09:03:30 FINANCE-02 scheduled backup approved'),
 evidence('F04','dns.log','2026-11-18T09:04:00Z','09:04 WS-17 query sync-check.example'),
 evidence('F05','proxy.log','2026-11-18T09:05:00Z','09:05 WS-17 outbound transfer sync-check.example 8192 bytes'),
 evidence('F06','iam.log','2026-11-18T09:06:00Z','09:06 analyst-17 unexpected forwarding rule')
]);
export async function sha256(text,subtle=globalThis.crypto?.subtle){
 if(typeof text!=='string'||text.length>4096||!subtle)throw Error('hash-unavailable');
 const bytes=await subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export function createCase(){return {copies:{},custody:[],timeline:[]};}
const get=id=>{const a=ARTIFACTS.find(x=>x.id===id);if(!a)throw Error('invalid-artifact');return a;};
const log=(s,id,action)=>[...s.custody,{step:s.custody.length+1,id,action}];
export async function acquire(s,id,method,subtle){
 const a=get(id);
 if(s.copies[id]||!['read-only','altered'].includes(method))throw Error('invalid-acquisition');
 const content=method==='read-only'?a.content:a.content+'\nModified during simulated acquisition';
 const originalHash=await sha256(a.content,subtle),copyHash=await sha256(content,subtle);
 return {...s,copies:{...s.copies,[id]:{content,originalHash,copyHash,verified:false}},custody:log(s,id,'acquired:'+method)};
}
export async function verify(s,id,subtle){
 get(id);const c=s.copies[id];if(!c||c.verified)throw Error('invalid-verification');
 const hash=await sha256(c.content,subtle),valid=hash===c.originalHash&&hash===c.copyHash;
 return {...s,copies:{...s.copies,[id]:{...c,copyHash:hash,verified:valid}},custody:log(s,id,valid?'verified':'mismatch')};
}
export function discard(s,id){
 get(id);if(!s.copies[id])throw Error('invalid-discard');
 const copies={...s.copies};delete copies[id];
 return {...s,copies,timeline:s.timeline.filter(x=>x!==id),custody:log(s,id,'discarded')};
}
export function appendTimeline(s,id){
 get(id);if(!s.copies[id]?.verified||s.timeline.includes(id))throw Error('unverified-evidence');
 return {...s,timeline:[...s.timeline,id],custody:log(s,id,'timeline-added')};
}
export function removeTimeline(s,id){return {...s,timeline:s.timeline.filter(x=>x!==id)};}
export function assessCase(s){
 const expected=['F01','F02','F04','F05','F06'];
 const found=expected.filter(id=>s.timeline.includes(id)&&s.copies[id]?.verified).length;
 const noise=s.timeline.filter(id=>!expected.includes(id)).length;
 const ordered=s.timeline.every((id,i)=>i===0||get(s.timeline[i-1]).at<=get(id).at);
 const mismatches=s.custody.filter(x=>x.action==='mismatch').length;
 return {found,total:expected.length,noise,ordered,mismatches,score:Math.max(0,found*16+(ordered&&found===5?20:0)-noise*10),complete:found===5&&noise===0&&ordered};
}
