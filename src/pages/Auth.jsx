import { useState } from "react";
import logo from "../assets/logo.svg";
import "./Auth.css";
import BlackBoxAccountButton from "../blackbox/BlackBoxAccountButton";
import { signInToCyberTraceWithGoogle, googleSignInErrorMessage } from "../utils/googleAuth";
import { auth } from "../firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";

const ERROR_MESSAGES = {
  "auth/email-already-in-use": "هذا البريد الإلكتروني مسجّل مسبقًا",
  "auth/invalid-email": "البريد الإلكتروني غير صالح",
  "auth/weak-password": "كلمة المرور يجب أن تكون 6 أحرف على الأقل",
  "auth/user-not-found": "لا يوجد حساب بهذا البريد الإلكتروني",
  "auth/wrong-password": "كلمة المرور غير صحيحة",
  "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  "auth/too-many-requests": "محاولات كثيرة جدًا، حاول لاحقًا",
};

function Auth({ embedded = false, onBack }) {
  const [mode, setMode] = useState("login"); // 'login' | 'signup'
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [displayName, setDisplayName] = useState("");

  const isSignup = mode === "signup";
  const isReset = mode === "reset";

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (error) setError("");
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setSuccess(false);
    setForm({ name: "", email: "", password: "", confirmPassword: "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isSignup && !form.name.trim()) {
      setError("الاسم مطلوب");
      return;
    }
    if (!form.email.trim() || !form.email.includes("@")) {
      setError("البريد الإلكتروني غير صالح");
      return;
    }
    if (!isReset && form.password.length < 6) {
      setError("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
      return;
    }
    if (isSignup && form.password !== form.confirmPassword) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }

    setLoading(true);
    try {
      if (isReset) {
        await sendPasswordResetEmail(auth, form.email.trim());
        setSuccess(true);
      } else if (isSignup) {
        const credential = await createUserWithEmailAndPassword(
          auth,
          form.email.trim(),
          form.password
        );
        await updateProfile(credential.user, { displayName: form.name.trim() });
        setDisplayName(form.name.trim());
      } else {
        const credential = await signInWithEmailAndPassword(
          auth,
          form.email.trim(),
          form.password
        );
        setDisplayName(
          credential.user.displayName || credential.user.email.split("@")[0]
        );
      }
      setSuccess(true);
    } catch (err) {
      setError(ERROR_MESSAGES[err.code] || "حدث خطأ، حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const user = await signInToCyberTraceWithGoogle(auth);
      setDisplayName(user.displayName || user.email?.split("@")[0] || "");
      setSuccess(true);
    } catch (err) {
      const message = googleSignInErrorMessage(err);
      if (message) setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen" dir="rtl">
      {!embedded && <header className="auth-topbar">
        <button className="auth-back" onClick={onBack}>
          <span>→</span> العودة للرئيسية
        </button>
        <BlackBoxAccountButton />
      </header>}

      <div className="auth-card" data-mode={mode}>
        <aside className="auth-showcase" aria-label="تعريف بالمنصة">
          <img src={logo} alt="" className="auth-showcase-logo" />
          <p className="auth-showcase-eyebrow">CYBERTRACE / INVESTIGATION LAB</p>
          <h2>{isSignup ? "رحلتك تبدأ بتحقيق." : isReset ? "استعد الوصول بأمان." : "أهلًا بعودتك إلى التحقيقات."}</h2>
          <p>حلّل الحوادث، وثّق القرارات، واستأنف التدريب من حسابك دون تغيير نتائجك.</p>
          {!isReset && <button className="auth-showcase-switch" type="button" disabled={loading}
            onClick={() => switchMode(isSignup ? "login" : "signup")}>
            {isSignup ? "لديك حساب؟ تسجيل الدخول" : "مستخدم جديد؟ إنشاء حساب"} <span aria-hidden="true">←</span>
          </button>}
          <span className="auth-showcase-footnote">تقدّم CyberTrace مستقل عن BLACKBOX حتى تربط الحسابين صراحةً.</span>
        </aside>
        <div className="auth-form-panel">
        <div className="terminal-header">
          <div className="terminal-dots">
            <span></span>
            <span></span>
            <span></span>
          </div>
          <span>cybertrace://{isSignup ? "register" : "auth"}</span>
        </div>

        <div className="auth-body">
          <h1 className="auth-title">{isReset ? "استعادة كلمة المرور" : isSignup ? "إنشاء حساب CyberTrace" : "تسجيل الدخول"}</h1>
          {success ? (
            <div className="auth-success">
              <span className="green">✓</span>
              <strong>
                {isReset ? "تم إرسال الطلب" : isSignup ? "تم إنشاء الحساب بنجاح" : "تم تسجيل الدخول بنجاح"}
              </strong>
              <p>
                {isReset ? "إذا كان البريد مرتبطًا بحساب، ستصلك رسالة لإعادة تعيين كلمة المرور. افحص البريد غير المرغوب فيه أيضاً." : `مرحبًا بك في CyberTrace${displayName ? `، ${displayName}` : ""}. جاهز لبدء أول تحقيق؟`}
              </p>
              <button className="primary-button" onClick={isReset ? () => switchMode("login") : onBack}>
                {isReset ? "العودة لتسجيل الدخول" : "الانتقال إلى المنصة"} <span>←</span>
              </button>
            </div>
          ) : (
            <>
              <p className="auth-line" dir="ltr">
                <span className="green">$</span>{" "}
                {isReset ? "auth --reset-password" : isSignup ? "register --new-analyst" : "login --analyst"}
              </p>

              {!isReset && <div className="auth-tabs">
                <button
                  className={!isSignup ? "active" : ""}
                  onClick={() => switchMode("login")}
                  type="button"
                >
                  تسجيل الدخول
                </button>
                <button
                  className={isSignup ? "active" : ""}
                  onClick={() => switchMode("signup")}
                  type="button"
                >
                  إنشاء حساب
                </button>
              </div>}

              <form className="auth-form" onSubmit={handleSubmit}>
                {isSignup && (
                  <label>
                    <span>الاسم الكامل</span>
                    <input
                      type="text"
                      value={form.name}
                      onChange={handleChange("name")}
                      placeholder="محلل الأمن"
                    />
                  </label>
                )}

                <label>
                  <span>البريد الإلكتروني</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={handleChange("email")}
                    placeholder="analyst@cybertrace.io"
                  />
                </label>

                {!isReset && <label>
                  <span>كلمة المرور</span>
                  <input
                    type="password"
                    value={form.password}
                    onChange={handleChange("password")}
                    placeholder="••••••••"
                  />
                </label>}

                {isSignup && (
                  <label>
                    <span>تأكيد كلمة المرور</span>
                    <input
                      type="password"
                      value={form.confirmPassword}
                      onChange={handleChange("confirmPassword")}
                      placeholder="••••••••"
                    />
                  </label>
                )}

                {error && <p className="auth-error" role="alert">! {error}</p>}

                <button
                  className="primary-button auth-submit"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? "جارٍ التحقق..." : isReset ? "إرسال رابط الاستعادة" : isSignup ? "إنشاء الحساب" : "دخول"}{" "}
                  <span>←</span>
                </button>
              </form>
              {!isReset && <div className="auth-google-section">
                <div className="auth-divider" aria-hidden="true"><span>أو</span></div>
                <button
                  type="button"
                  className="auth-google-button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  aria-label={isSignup ? "إنشاء حساب CyberTrace باستخدام Google" : "تسجيل الدخول إلى CyberTrace باستخدام Google"}
                >
                  <span className="auth-google-icon" aria-hidden="true">G</span>
                  {loading ? "جارٍ الاتصال..." : isSignup ? "إنشاء حساب باستخدام Google" : "المتابعة باستخدام Google"}
                </button>
                <p className="auth-google-note">هذا الخيار يسجّلك في CyberTrace فقط. ربط حساب BLACKBOX خطوة منفصلة.</p>
              </div>}
              {!isSignup && <button type="button" className="auth-mode-link" onClick={() => switchMode(isReset ? "login" : "reset")}>
                {isReset ? "العودة إلى تسجيل الدخول" : "نسيت كلمة المرور؟"}
              </button>}
            </>
          )}
        </div>
        </div>
      </div>
    </main>
  );
}

export default Auth;
