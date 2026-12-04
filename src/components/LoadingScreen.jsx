import "./LoadingScreen.css";
export default function LoadingScreen({ message = "جارٍ تجهيز المنصة...", inline = false, onRetry }) {
  return <div className={`ct-loading${inline ? " ct-loading--inline" : ""}${onRetry ? " ct-loading--stalled" : ""}`} role="status" aria-live="polite" dir="rtl">
    <div className="ct-loading__scanner" aria-hidden="true">
      <span className="ct-loading__orbit ct-loading__orbit--outer" />
      <span className="ct-loading__orbit ct-loading__orbit--inner" />
      <span className="ct-loading__sweep" />
      <span className="ct-loading__crosshair" />
      <span className="ct-loading__core">CT</span>
    </div>
    <div className="ct-loading__name">CyberTrace</div>
    {!onRetry && <div className="ct-loading__bar" aria-hidden="true" />}
    <div className="ct-loading__detail">{message}</div>
    {onRetry && <button className="ct-loading__retry" type="button" onClick={onRetry}>إعادة المحاولة</button>}
  </div>;
}
