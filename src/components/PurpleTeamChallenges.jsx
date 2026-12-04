import {useState} from "react";
import {challengesFor,newChallengeState,revealChallengeHint,challengeHints,submitChallenge,challengeExplanation} from "../data/purpleTeamChallenges.js";

function EvidenceQuestion({question}){
 const [state,setState]=useState(newChallengeState);
 const [answer,setAnswer]=useState("");
 const id=question.id;
 return <form className="ct-challenge-question" onSubmit={event=>{event.preventDefault();setState(current=>submitChallenge(id,current,answer));}}>
  <label htmlFor={"ct-answer-"+id}>{question.prompt}</label>
  <input id={"ct-answer-"+id} dir="auto" type="text" maxLength={160} autoComplete="off" spellCheck={false} value={answer} disabled={state.solved} onChange={event=>setAnswer(event.target.value)}/>
  <div className="ct-challenge-actions">
   <button type="submit" disabled={state.solved}>تحقق من الإجابة</button>
   <button type="button" disabled={state.solved||state.hints>=2} onClick={()=>setState(current=>revealChallengeHint(id,current))}>تلميح تدريجي</button>
  </div>
  <ul>{challengeHints(id,state).map(hint=><li key={hint}>{hint}</li>)}</ul>
  <p role="status" aria-live="polite">{state.feedback==="correct"?"صحيح — "+challengeExplanation(id,state):state.feedback==="incorrect"?"غير صحيح؛ راجع سجل الحادثة وحاول مجددًا.":state.feedback==="invalid"?"أدخل إجابة صالحة.":""}{state.attempts>0?" · المحاولات: "+state.attempts:""}</p>
 </form>;
}
export default function PurpleTeamChallenges({labId}){
 const questions=challengesFor(labId,"defensive");
 const [round,setRound]=useState(0);
 return <details className="ct-challenge-panel">
  <summary>تحديات الأدلة — {questions.length} أسئلة نصية</summary>
  <p>حلّل سجل الحادثة القابل للتنزيل وأجب من الأدلة. الإجابات والتلميحات مؤقتة داخل الصفحة؛ لا تُرسل للخادم ولا تمنح نقاطًا أو شهادة.</p>
  {questions.map(question=><EvidenceQuestion key={question.id+":"+round} question={question}/>)}
  <button type="button" onClick={()=>setRound(value=>value+1)}>إعادة التحديات</button>
 </details>;
}
