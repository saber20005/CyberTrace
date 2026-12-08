import {useState} from 'react';
import {getTutorContext,getTutorHint} from '../utils/contextTutor.mjs';
import './ContextTutor.css';

export default function ContextTutor({stage}){
 const [intent,setIntent]=useState(null);
 const context=getTutorContext('cybertrace',stage);
 if(!context)return null;
 const answer=intent?getTutorHint('cybertrace',stage,intent):null;
 return <details className="ct-context-tutor" data-tutor-stage={stage}>
   <summary>المساعد التدريبي</summary>
   <p className="ct-tutor-disclaimer">تلميحات محلية حسب مرحلة التحقيق · دون ذكاء اصطناعي متصل أو إرسال بيانات</p>
   <p className="ct-tutor-context"><strong>{context.label}</strong></p>
   <div className="ct-tutor-actions" role="group" aria-label="نوع المساعدة">
     {Object.entries({explain:'اشرح المفهوم',hint:'تلميح متدرج','review-method':'راجع طريقتي'}).map(([key,label])=><button type="button" key={key} aria-pressed={intent===key} onClick={()=>setIntent(key)}>{label}</button>)}
   </div>
   <p className="ct-tutor-answer" role="status" aria-live="polite">{answer||''}</p>
 </details>;
}
