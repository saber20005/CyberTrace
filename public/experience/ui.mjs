import {readSeasonal,writeSeasonal,applySeasonal} from './seasonal.mjs';
const $=id=>document.getElementById(id);
const status=$('install-status'), button=$('install-app');
let prompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;button.hidden=false;});
window.addEventListener('appinstalled',()=>{prompt=null;button.hidden=true;status.textContent='تم تثبيت التطبيق.';});
button.addEventListener('click',async()=>{if(!prompt)return;const current=prompt;prompt=null;button.hidden=true;try{await current.prompt();status.textContent=(await current.userChoice).outcome==='accepted'?'تم قبول التثبيت.':'لم يتم التثبيت.';}catch{status.textContent='استخدم قائمة المتصفح لتثبيت التطبيق.';}});
$('prepare-offline').addEventListener('click',async()=>{
  const b=$('prepare-offline');b.disabled=true;status.textContent='جارٍ تجهيز دليل التدريب العام…';
  try{
    if(!('serviceWorker' in navigator))throw Error('unsupported');
    const reg=await navigator.serviceWorker.register('/experience/sw.mjs',{scope:'/',type:'module',updateViaCache:'none'});
    if(!reg.active)await new Promise((resolve,reject)=>{
      const worker=reg.installing||reg.waiting;
      if(!worker)return reject(Error('no worker'));
      const timer=setTimeout(()=>reject(Error('timeout')),15000);
      const check=()=>{if(worker.state==='activated'){clearTimeout(timer);worker.removeEventListener('statechange',check);resolve();}else if(worker.state==='redundant'){clearTimeout(timer);worker.removeEventListener('statechange',check);reject(Error('install failed'));}};
      worker.addEventListener('statechange',check);check();
    });
    status.textContent='تم تجهيز الدليل العام. افتحه الآن، ثم أعد فتح التطبيق دون اتصال لاختباره.';
  }catch{status.textContent='تعذّر تجهيز الدليل. قد تمنع حماية المعاينة الوصول أو لا يدعم المتصفح الميزة.';}finally{b.disabled=false;}
});
const toggle=$('seasonal-toggle');toggle.checked=readSeasonal();
toggle.addEventListener('change',()=>{const ok=writeSeasonal(toggle.checked);applySeasonal();$('season-status').textContent=ok?'حُفظ التفضيل على هذا الجهاز.':'تعذّر حفظ التفضيل.';});
$('preview-season').addEventListener('change',e=>{const v=e.target.value;applySeasonal(v==='auto'?undefined:v);$('season-status').textContent='معاينة مؤقتة فقط؛ لا تغيّر أيقونة التطبيق المثبّت.';});
const hints=Object.freeze({start:'ابدأ بتحديد نطاق التحقيق، واجمع الأدلة المرتبطة بالتوقيت والمصدر والحساب.',error:'قارن السجل بالأدلة المستقلة. افصل بين ما شوهد فعلًا وما تستنتجه، ولا تتصل بأي عنوان من قضية تدريبية.',evidence:'دوّن مصدر الدليل والتوقيت والحدث والاستنتاج وحدود الثقة. أزل البيانات الشخصية.'});
for(const b of document.querySelectorAll('[data-hint]'))b.addEventListener('click',()=>{$('hint-answer').textContent=hints[b.dataset.hint]||'';});
