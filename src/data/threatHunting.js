// Fictional offline evidence only. All scoring is local and untrusted.
const row=(id,time,source,host,actor,action,detail)=>Object.freeze({id,time,source,host,actor,action,detail});
const scenario=(id,title,brief,events,chain,asset,conclusion,explanation)=>Object.freeze({id,title,brief,events:Object.freeze(events),chain:Object.freeze(chain),asset,conclusion,explanation});
export const HUNTS=Object.freeze([
 scenario("TH-01","مراجعة نشاط الهوية","راجع نافذة نشاط الهوية من 08:00 إلى 08:12. لا يوجد تنبيه مؤكد. ابحث عن ارتباط غير اعتيادي بين جلسة وهوية وتغيير صلاحية.",[
 row("H101","08:00","auth","WS-11","nour","login","session=s11 source=192.0.2.10 MFA=approved"),
 row("H102","08:01","iam","ADMIN-01","service-desk","role-change","ticket=CHG-14 approved account=reporter"),
 row("H103","08:02","auth","WS-24","reporter","login","session=s24 source=198.51.100.22 device=new"),
 row("H104","08:03","auth","WS-11","nour","logout","session=s11 normal"),
 row("H105","08:04","iam","WS-24","reporter","role-change","session=s24 ticket=none role=mail-admin"),
 row("H106","08:05","mail","WS-13","sami","mail-rule","session=s13 internal-folder approved"),
 row("H107","08:06","mail","WS-24","reporter","mail-rule","session=s24 destination=external.example ticket=none"),
 row("H108","08:07","proxy","WS-11","nour","upload","destination=backup.example approved"),
 row("H109","08:08","auth","WS-13","sami","login","session=s14 MFA=approved"),
 row("H110","08:10","audit","WS-24","reporter","review","session=s24 change owner unconfirmed; delivery unknown"),
 row("H111","08:11","iam","ADMIN-01","service-desk","review","ticket=CHG-14 verified"),
 row("H112","08:12","mail","WS-13","sami","mail-rule","session=s13 no external recipient")
 ],["H103","H105","H107","H110"],"WS-24","investigate","الجلسة s24 تربط جهازًا جديدًا بتغيير صلاحية وقاعدة توجيه غير معتمدين. لا تؤكد السجلات وصول البريد إلى جهة خارجية أو هوية الفاعل."),
 scenario("TH-02","مراجعة أنماط حركة الشبكة","راجع سجلات نافذة تشغيل اعتيادية من 10:00 إلى 10:12. ابحث عن ارتباط زمني بين العمليات والوجهات، مع مقارنة النشاط المجدول.",[
 row("H201","10:00","scheduler","BK-01","backup","job-start","ticket=CHG-21 destination=backup.example"),
 row("H202","10:01","dns","WS-35","system","resolve","destination=docs.example"),
 row("H203","10:02","edr","WS-36","worker","process-start","process=p36 parent=document signer=unknown"),
 row("H204","10:03","proxy","BK-01","backup","transfer","destination=backup.example bytes=65536 ticket=CHG-21"),
 row("H205","10:04","dns","WS-36","system","resolve","destination=sync-edge.example"),
 row("H206","10:05","proxy","WS-35","user","transfer","destination=docs.example bytes=8000"),
 row("H207","10:06","proxy","WS-36","worker","connect","process=p36 destination=sync-edge.example bytes=120"),
 row("H208","10:07","scheduler","BK-01","backup","job-end","ticket=CHG-21 verified"),
 row("H209","10:08","proxy","WS-36","worker","connect","process=p36 destination=sync-edge.example bytes=120"),
 row("H210","10:09","edr","WS-35","user","process-start","process=browser signer=known"),
 row("H211","10:10","proxy","WS-36","worker","connect","process=p36 destination=sync-edge.example bytes=120"),
 row("H212","10:12","audit","WS-36","system","review","process=p36 payload not captured; authorization unconfirmed")
 ],["H203","H205","H207","H209","H211","H212"],"WS-36","investigate","العملية p36 والاتصالات المتكررة إلى وجهة واحدة تستحق التحقيق. الحجم الصغير والتكرار لا يثبتان قناة تحكم أو تسريبًا؛ لا توجد حمولة ملتقطة.")
]);
export const VERDICTS=Object.freeze([
 {id:"benign",label:"النشاط مشروع ومؤكد"},
 {id:"investigate",label:"نشاط مشبوه يتطلب تحقيقًا إضافيًا"},
 {id:"confirmed",label:"اختراق وتسريب بيانات مؤكدان"}
].map(Object.freeze));
export const FIELDS=Object.freeze(["source","host","actor","action","id"]);
export const getHunt=id=>HUNTS.find(h=>h.id===id);
export function huntSearch(id,filters={}){
 const h=getHunt(id);
 if(!h||!filters||typeof filters!=="object"||Array.isArray(filters))throw Error("invalid-search");
 const entries=Object.entries(filters);
 if(entries.some(([k,v])=>![...FIELDS,"text"].includes(k)||typeof v!=="string"||v.length>120))throw Error("invalid-filter");
 return h.events.filter(r=>entries.every(([k,v])=>{
  const term=v.trim().toLowerCase();
  return !term||(k==="text"?Object.values(r).some(value=>value.toLowerCase().includes(term)):r[k].toLowerCase()===term);
 }));
}
export function assessHunt(id,{asset,verdict,evidence}={}){
 const h=getHunt(id);
 if(!h||!h.events.some(r=>r.host===asset)||!VERDICTS.some(v=>v.id===verdict)||!Array.isArray(evidence)||evidence.length>h.events.length||new Set(evidence).size!==evidence.length||evidence.some(id=>!h.events.some(r=>r.id===id)))throw Error("invalid-submission");
 const found=h.chain.filter(id=>evidence.includes(id)).length,noise=evidence.length-found;
 const relevant=evidence.filter(id=>h.chain.includes(id));
 const ordered=relevant.every((id,i)=>i===0||h.chain.indexOf(relevant[i-1])<h.chain.indexOf(id));
 const breakdown={asset:asset===h.asset?15:0,evidence:Math.max(0,Math.round(50*found/h.chain.length)-noise*8),timeline:found===h.chain.length&&noise===0&&ordered?15:0,verdict:verdict===h.conclusion?20:0};
 return {score:Object.values(breakdown).reduce((a,b)=>a+b,0),breakdown,found,noise,total:h.chain.length,ordered,expected:h.chain,asset:h.asset,conclusion:h.conclusion,explanation:h.explanation};
}
