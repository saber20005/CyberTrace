// Presentation only; account identity and sync actions remain owned by App.
function SyncControls({syncStatus,syncEnabled,syncBusy,syncNow,enableSync}) {
  return <>
    <p role="status" aria-live="polite">{syncStatus || (syncEnabled ? "جارٍ الاتصال بسجل حسابك..." : "نتائج هذا الجهاز محلية. فعّل مزامنة هذا الحساب لاستعادتها على جهاز آخر.")}</p>
    {syncEnabled
      ? <button type="button" disabled={syncBusy} onClick={() => { void syncNow(); }}>{syncBusy ? "جارٍ التحقق..." : "مزامنة تقدم CyberTrace الآن"}</button>
      : <button type="button" onClick={enableSync}>تفعيل مزامنة هذا الحساب</button>}
    <p style={{fontSize:".85rem",opacity:".8"}}>هذه المزامنة تخص CyberTrace فقط. نتائج BLACKBOX منفصلة ولا تُنقل تلقائيًا.</p>
  </>;
}
export default function ProgressSyncPanel({settings=false,...controls}) {
  if(settings)return <section className="ct-studio-panel" aria-label="إدارة مزامنة CyberTrace">
    <div className="ct-studio-panel-top"><div><span className="ct-studio-step">05 / ACCOUNT</span><h2>مزامنة تقدم الحساب</h2></div></div>
    <SyncControls {...controls}/>
  </section>;
  return <section aria-label="مزامنة تقدم CyberTrace" style={{margin:"1rem auto",padding:"1rem",maxWidth:900,border:"1px solid #4d728d",borderRadius:12}}>
    <strong>مزامنة تقدم CyberTrace بين الأجهزة</strong>
    <SyncControls {...controls}/>
  </section>;
}
