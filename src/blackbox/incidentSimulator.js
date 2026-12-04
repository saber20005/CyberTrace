// Fictional response exercise. No shell, network, account data or persisted score.
export const COMMANDS=Object.freeze([
 ['inspect alerts','فحص التنبيهات'],['inspect hosts','فحص الأجهزة'],['inspect identity','فحص الهوية'],
 ['capture ws-17','حفظ الأدلة المتطايرة'],['isolate ws-17','عزل الجهاز المصاب'],
 ['isolate finance-02','عزل جهاز المالية'],['restore finance-02','إعادة اتصال المالية'],
 ['revoke analyst-17','إبطال جلسة الهوية'],['reboot ws-17','إعادة تشغيل الجهاز'],
 ['recover ws-17','استعادة الجهاز'],['wait','انتظار دقيقة']
]);
export function initialIncident(){
 return {minute:0,isolated:false,revoked:false,captured:false,evidenceLost:false,financeOffline:false,disruption:0,exposure:0,recovered:false,history:[],message:'وصل تنبيه EDR عالي الخطورة. افحص الأدلة قبل اتخاذ القرار.'};
}
export function incidentCommand(state,input){
 const command=typeof input==='string'?input.trim().toLowerCase().replace(/\s+/g,' '):'';
 if(command==='inspect alerts')return {...state,message:'EDR-701: WS-17 anomalous process + outbound transfer. AUTH-702: analyst-17 unusual session. EDR-703: FINANCE-02 scheduled backup (allowlisted).'};
 if(command==='inspect hosts')return {...state,message:'WS-17: suspicious transfer; '+(state.isolated?'isolated':'connected')+'. FINANCE-02: scheduled backup; '+(state.financeOffline?'offline':'online')+'.'};
 if(command==='inspect identity')return {...state,message:'analyst-17: suspicious session '+(state.revoked?'revoked':'active')+'. Separate identity containment is required.'};
 if(state.recovered)return {...state,message:'انتهت المحاكاة. افحص السجل أو أعد البدء.'};
 if(state.minute>=30)return {...state,message:'انتهت نافذة الاستجابة (30 دقيقة). أعد البدء.'};
 if(!COMMANDS.some(([cmd])=>cmd===command))return {...state,message:'أمر غير مدعوم. استخدم الأوامر المحددة للمحاكاة.'};
 const next={...state};let message;
 switch(command){
 case 'capture ws-17':
  if(state.evidenceLost||state.captured)return {...state,message:state.evidenceLost?'فُقدت الأدلة المتطايرة بعد إعادة التشغيل.':'الأدلة محفوظة بالفعل.'};
  next.captured=true;message='حُفظت الأدلة المتطايرة في مخزن أدلة اصطناعي.';break;
 case 'isolate ws-17':
  if(state.isolated)return {...state,message:'الجهاز معزول بالفعل.'};
  next.isolated=true;message='تم قطع قناة نقل البيانات الخاصة بالجهاز المصاب.';break;
 case 'isolate finance-02':
  if(state.financeOffline)return {...state,message:'جهاز المالية معزول بالفعل.'};
  next.financeOffline=true;message='تعطل جهاز أعمال سليم. راجع تنبيه النسخ الاحتياطي.';break;
 case 'restore finance-02':
  if(!state.financeOffline)return {...state,message:'جهاز المالية متصل بالفعل.'};
  next.financeOffline=false;message='أعيد اتصال جهاز المالية.';break;
 case 'revoke analyst-17':
  if(state.revoked)return {...state,message:'الجلسة ملغاة بالفعل.'};
  next.revoked=true;message='أُبطلت جلسة الهوية المشبوهة.';break;
 case 'reboot ws-17':
  if(state.evidenceLost)return {...state,message:'أعيد تشغيل الجهاز بالفعل دون حفظ الأدلة.'};
  if(!state.captured)next.evidenceLost=true;
  message=state.captured?'إعادة التشغيل لا تعالج سبب الحادث.':'أُعيد التشغيل قبل حفظ الأدلة؛ فُقدت البيانات المتطايرة.';break;
 case 'recover ws-17':
  if(!state.isolated||!state.revoked||(!state.captured&&!state.evidenceLost)||state.financeOffline)return {...state,message:'الاستعادة مرفوضة: احتوِ الجهاز والهوية، واحسم حالة الأدلة وأعد خدمة المالية.'};
  next.recovered=true;message='اكتملت الاستعادة الاصطناعية. راجع أثر قراراتك.';break;
 case 'wait':message='مرّت دقيقة في بيئة المحاكاة.';break;
 default:return state;
 }
 next.minute=state.minute+1;
 next.exposure=state.exposure+(next.isolated?0:4)+(next.revoked?0:1);
 next.disruption=state.disruption+(next.financeOffline?1:0);
 next.history=[...state.history,{minute:next.minute,command,message,exposure:next.exposure,disruption:next.disruption}];
 return {...next,message};
}
export function incidentSummary(s){
 return {contained:s.isolated&&s.revoked,evidence:s.captured?'preserved':s.evidenceLost?'lost':'pending',complete:s.recovered,exposure:s.exposure,disruption:s.disruption,score:Math.max(0,(s.isolated?25:0)+(s.revoked?25:0)+(s.captured?25:0)+(s.recovered?25:0)-s.exposure-s.disruption*5)};
}
