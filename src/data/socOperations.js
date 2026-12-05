// Synthetic, local-only shift. No network calls, real assets, XP or verified grades.
export const SHIFT_LIMIT=12;
const event=(id,title,asset,at,due,priority,response,evidence,required)=>Object.freeze({id,title,asset,at,due,priority,response,evidence:Object.freeze(evidence.map(Object.freeze)),required:Object.freeze(required)});
export const INCIDENTS=Object.freeze([
 event("OPS-01","نشاط غير معتاد على حساب مالي","FIN-07",0,4,"high","revoke",[
 {id:"A",text:"09:00 IAM account=analyst-07 unfamiliar session; MFA approved"},
 {id:"B",text:"09:00 IAM account=analyst-07 mailbox forwarding created"},
 {id:"C",text:"09:00 BACKUP asset=FIN-07 routine snapshot completed"}
 ],["A","B"]),
 event("OPS-02","ارتفاع حركة النسخ الاحتياطي","BACKUP-02",0,8,"low","close",[
 {id:"A",text:"09:00 SCHED job=backup-02 approved maintenance CHG-021"},
 {id:"B",text:"09:00 PROXY asset=BACKUP-02 destination=backup.example approved"},
 {id:"C",text:"09:00 DNS asset=BACKUP-02 lookup=updates.example"}
 ],["A","B"]),
 event("OPS-03","تنبيه تنفيذ غير معتاد على محطة عمل","WS-22",2,7,"critical","isolate",[
 {id:"A",text:"09:02 EDR asset=WS-22 unexpected child process"},
 {id:"B",text:"09:02 EDR asset=WS-22 outbound connection flagged by policy"},
 {id:"C",text:"09:02 OS asset=WS-22 scheduled clock sync"}
 ],["A","B"]),
 event("OPS-04","تغيّر صلاحية خدمة داخلية","APP-05",5,11,"medium","escalate",[
 {id:"A",text:"09:05 IAM service=app-05 privilege change; ticket not found"},
 {id:"B",text:"09:05 AUDIT service=app-05 change owner not yet confirmed"},
 {id:"C",text:"09:05 HEALTH service=app-05 response normal"}
 ],["A","B"])
]);
export const PRIORITIES=Object.freeze(["critical","high","medium","low"]);
export const RESPONSES=Object.freeze(["revoke","isolate","escalate","close"]);
const item=()=>({priority:null,pins:[],response:null,at:null,attempts:0,errors:0});
export const newOperationsShift=()=>({minute:0,ended:false,records:Object.fromEntries(INCIDENTS.map(i=>[i.id,item()])),journal:[]});
export const availableIncidents=s=>INCIDENTS.filter(i=>i.at<=s.minute);
const hasEvidence=(i,r)=>r.pins.length===i.required.length&&i.required.every(id=>r.pins.includes(id));
export function operationsMetrics(s){
 const visible=availableIncidents(s);
 const late=visible.filter(i=>{const r=s.records[i.id];return r.at===null?s.minute>i.due:r.at>i.due;}).length;
 const handled=visible.filter(i=>s.records[i.id].response===i.response).length;
 const errors=INCIDENTS.reduce((n,i)=>n+s.records[i.id].errors,0);
 return {visible:visible.length,handled,pending:visible.length-handled,late,errors};
}
export function operationsGrade(s){
 const rows=INCIDENTS.map(i=>{
  const r=s.records[i.id];
  const triage=r.priority===i.priority?5:0;
  const proof=hasEvidence(i,r)?5:0;
  const correct=r.response===i.response;
  const timely=correct&&r.at<=i.due;
  const points=Math.max(0,triage+proof+(correct?10:0)+(timely?5:0)-r.errors*3);
  return {id:i.id,points,correct,timely,priority:i.priority,expected:i.response,required:i.required,errors:r.errors};
 });
 return {score:rows.reduce((n,r)=>n+r.points,0),rows,complete:s.ended};
}
function commit(s,i,r,action,message,advance=true){
 const next={...s,records:i?{...s.records,[i.id]:r}:s.records,minute:Math.min(SHIFT_LIMIT,s.minute+(advance?1:0)),journal:[...s.journal,{minute:s.minute,id:i?.id??"SHIFT",action,message}]};
 return {state:next,message};
}
export function operationsStep(s,a){
 const reject=message=>({state:s,message});
 if(s.ended)return reject("المناوبة مغلقة؛ ابدأ محاولة جديدة.");
 if(a.type==="handoff"){
  if(s.minute<5)return reject("انتظر وصول جميع الحوادث قبل التسليم.");
  return {state:{...s,ended:true,journal:[...s.journal,{minute:s.minute,id:"SHIFT",action:"handoff",message:"تم تسليم المناوبة"}]},message:"تم تسليم المناوبة التدريبية."};
 }
 if(s.minute>=SHIFT_LIMIT)return reject("انتهت المهلة؛ سلّم المناوبة.");
 if(a.type==="wait")return commit(s,null,null,"wait","تقدّم وقت المحاكاة دقيقة.");
 const i=availableIncidents(s).find(x=>x.id===a.id);
 if(!i)return reject("الحادث لم يصل بعد.");
 const r=s.records[i.id];
 if(r.response!==null)return reject("سُجل الإجراء النهائي لهذا الحادث.");
 if(a.type==="pin"){
  if(!i.evidence.some(e=>e.id===a.evidence))return reject("دليل غير صالح.");
  const pins=r.pins.includes(a.evidence)?r.pins.filter(x=>x!==a.evidence):[...r.pins,a.evidence];
  return {state:{...s,records:{...s.records,[i.id]:{...r,pins}}},message:"حُدثت الأدلة المثبتة."};
 }
 if(a.type==="triage"){
  if(!PRIORITIES.includes(a.priority)||r.priority!==null)return reject("الأولوية غير صالحة أو سُجلت سابقًا.");
  return commit(s,i,{...r,priority:a.priority},"triage","سُجل تصنيف الأولوية.");
 }
 if(a.type==="respond"){
  if(!RESPONSES.includes(a.response)||r.priority===null||r.pins.length<2)return reject("صنّف الأولوية وثبّت دليلين أولًا.");
  if(a.response!==i.response||!hasEvidence(i,r)){
   return commit(s,i,{...r,attempts:r.attempts+1,errors:r.errors+1},"rejected-response","الإجراء غير مدعوم بالأدلة أو غير مناسب؛ ضاعت دقيقة، والحادث ما زال مفتوحًا.");
  }
  return commit(s,i,{...r,response:a.response,at:s.minute,attempts:r.attempts+1},"response","تم تنفيذ الإجراء داخل المحاكاة فقط.");
 }
 return reject("إجراء غير معروف.");
}
