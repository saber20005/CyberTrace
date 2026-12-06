import SocOperationsCenter from "../components/SocOperationsCenter";
import "./SocShift.css";
export default function SocOperationsPage({onSoc,onLabs}){
 return <div className="soc-page" dir="rtl"><main className="soc-main">
 <span className="soc-eyebrow">CYBERTRACE / SOC</span><h1>مركز العمليات الأمنية</h1>
 <p>تدريب على إدارة الحوادث المتغيرة. إذا كنت تبدأ تعلّم فرز التنبيهات، اختر المناوبات الموجهة أولًا.</p>
 <div className="soc-ops-actions"><button type="button" className="soc-secondary" onClick={onSoc}>مناوبات SOC الموجهة</button><button type="button" className="soc-secondary" onClick={onLabs}>مكتبة المختبرات</button></div>
 <SocOperationsCenter/>
 </main></div>;
}
