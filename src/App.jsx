import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { flushSync } from "react-dom";
import { animateNavigation } from "./utils/navigationMotion.js";
import "./App.css";
import "./styles/design-system.css";
import "./styles/page-layout.css";
import "./styles/royal-gold-theme.css";
import { applyUIPreferences, readUIPreferences } from "./utils/uiPreferences.js";
import { shouldOpenFirstVisitTour, finishFirstVisitTour } from "./utils/firstVisitTour.js";
const Auth = lazy(() => import("./pages/Auth"));
const Settings = lazy(() => import("./pages/Settings"));
const WelcomeTour = lazy(() => import("./pages/WelcomeTour"));
const Admin = lazy(() => import("./pages/Admin"));
let loadedInvestigation;
let investigationModule;
const loadInvestigation = () => investigationModule ||= import("./pages/Investigation").then(module => {
  loadedInvestigation = module.default;
  return module;
});
const Investigation = lazy(loadInvestigation);
const InvestigationLibrary = lazy(() => import("./pages/InvestigationLibrary"));
const TrainingLabs = lazy(() => import("./pages/TrainingLabs"));
const Pro = lazy(() => import("./pages/Pro"));
const Certificates = lazy(() => import("./pages/Certificates"));
const UnifiedJourneys = lazy(() => import("./pages/UnifiedJourneys"));
const CertificateVerification = lazy(() => import("./pages/CertificateVerification"));
const JointCertificatePreview = lazy(() => import("./pages/JointCertificatePreview"));
const SocOperationsPage = lazy(() => import("./pages/SocOperationsPage"));
const SocShift = lazy(() => import("./pages/SocShift"));
const VerifiedSoc = lazy(() => import("./pages/VerifiedSoc"));
import SiteShell from "./components/SiteShell";
import LoadingScreen from "./components/LoadingScreen";
import { CASES } from "./data/cases";
import { pickRandomCase } from "./utils/caseProgress";
import { getCaseDetails } from "./data/caseCatalog";
import { createRouteURL, getBlackBoxLearningLink, readRoute } from "./utils/routes";
import { applyPageMetadata, describePage } from "./utils/pageMetadata";
import { trackEvent, trackPageView } from "./utils/analytics";
import { auth } from "./firebase";
import { setProgressOwner, legacyProgressNeedsImport, importLegacyProgress } from "./utils/progressScope";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { observeAuthStartup } from "./utils/authStartup.js";
import { startCloudSync, enableCloudSync, cloudSyncEnabled } from "./utils/cloudProgress";
import { nextSyncVerified, showSyncPrompt } from "./utils/cloudSyncPresentation.js";
import { subscribeProgressRefresh } from "./utils/progressRefresh.js";
import { useBlackBox } from "./blackbox/useBlackBox";

// Keep one component type for the life of an attempt. A cold fallback may
// resolve after its first render; background progress must not replace it.
function InvestigationAttempt(props) {
  const [Screen] = useState(() => loadedInvestigation || Investigation);
  return <Screen {...props} />;
}

function routeAtLocation() {
  return {
    ...readRoute(window.location.href, CASES),
    returnView: window.history.state?.cybertraceReturn === "home" ? "home" : "library",
  };
}

function trackStart(route, source) {
  const caseData = CASES.find(item => item.id === route.caseId);
  if (caseData) trackEvent("training_start", { case_id: caseData.id, difficulty: getCaseDetails(caseData).difficulty, source });
}

function App() {
  const blackBox = useBlackBox();
  useEffect(() => { applyUIPreferences(readUIPreferences()); }, []);
  const [route, setRoute] = useState(routeAtLocation);
  const [showFirstVisitTour, setShowFirstVisitTour] = useState(() => shouldOpenFirstVisitTour(routeAtLocation()));
  const [investigationRun, setInvestigationRun] = useState(0);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authStartupIssue, setAuthStartupIssue] = useState(null);
  const [legacyNotice, setLegacyNotice] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
  const [syncEnabled, setSyncEnabled] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncVerified, setSyncVerified] = useState(false);
  const syncNowRef = useRef(null);
  const [progressVersion, setProgressVersion] = useState(0);
  const initialVisitTracked = useRef(false);
  const [libraryBrowse, setLibraryBrowse] = useState(null);
  const navigationSession = useRef(crypto.randomUUID());
  const { view, returnView } = route;
  const selectedCase = CASES.find(item => item.id === route.caseId);
  const partner = getBlackBoxLearningLink();

  useEffect(() => {
    return observeAuthStartup({
      subscribe: (next, error) => onAuthStateChanged(auth, next, error),
      onProblem: setAuthStartupIssue,
      onUser: (firebaseUser) => {
      setLibraryBrowse(null);
      setProgressOwner(firebaseUser?.uid ?? null);
      window.dispatchEvent(new Event("cybertrace-progress-synced"));
      setSyncStatus("");
      setSyncVerified(false);
      setSyncEnabled(Boolean(firebaseUser && cloudSyncEnabled(firebaseUser.uid)));
      setUser(firebaseUser);
      setLegacyNotice(Boolean(firebaseUser && legacyProgressNeedsImport()));
      setAuthStartupIssue(null);
      setAuthReady(true);
      },
    });
  }, []);

  useEffect(() => {
    const refresh = () => {
      setProgressVersion(n => n + 1);
      setLegacyNotice(legacyProgressNeedsImport());
    };
    return subscribeProgressRefresh(window, refresh);
  }, []);

  useEffect(() => {
    syncNowRef.current = null;
    if (!user || !syncEnabled) return undefined;
    const stop = startCloudSync(user.uid, (message, result = {}) => {
      setSyncStatus(message);
      setSyncVerified(previous => nextSyncVerified(previous, result));
    });
    syncNowRef.current = stop.syncNow;
    return () => {
      syncNowRef.current = null;
      stop();
    };
  }, [user, syncEnabled]);

  useEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const initial = routeAtLocation();
    window.history.replaceState(window.history.state, "", createRouteURL(initial, window.location.href, { preserveHash: true }));
    if (initial.view === "investigation" && !initialVisitTracked.current) {
      initialVisitTracked.current = true;
      trackStart(initial, "direct_link");
    }
    const restore = () => {
      const next = routeAtLocation();
      window.history.replaceState(window.history.state, "", createRouteURL(next, window.location.href, { preserveHash: true }));
      animateNavigation(() => {
        flushSync(() => { setRoute(next); setInvestigationRun(run => run + 1); });
        if (!window.location.hash) window.scrollTo(0, 0);
      });
      if (next.view === "investigation") trackStart(next, "history");
    };
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  useEffect(() => {
    applyPageMetadata(describePage(route, CASES));
    trackPageView();
  }, [route]);

  const navigate = next => {
    const nextURL = createRouteURL(next, window.location.href);
    if (view === next.view && view !== "investigation" && nextURL.href === window.location.href) return;
    if (view === "library") {
      const source = document.activeElement?.closest(".case-card");
      setLibraryBrowse(saved => ({ ...saved, scrollY: window.scrollY, focusCaseId: source?.dataset.caseId || saved?.focusCaseId || null }));
    }
    window.history.pushState({ cybertraceReturn: next.returnView || "library", cybertraceNavigationSession: navigationSession.current, cybertraceHasReturnEntry: next.view === "investigation" && view === next.returnView }, "", nextURL);
    animateNavigation(() => {
      flushSync(() => { setRoute(next); setInvestigationRun(run => run + 1); });
      window.scrollTo(0, 0);
    }, { caseId: next.view === "investigation" ? next.caseId : undefined, prepare: next.view === "investigation" ? loadInvestigation : undefined });
  };
  const goHome = () => navigate({ view: "home" });
  const goLibrary = () => navigate({ view: "library" });
  const finishTourAndGo = nextView => {
    finishFirstVisitTour();
    setShowFirstVisitTour(false);
    navigate({ view: nextView });
  };

  const enableSync = () => {
    if (!user) return;
    try {
      enableCloudSync(user.uid);
      setSyncStatus("جارٍ فتح اتصال CyberTrace السحابي...");
      setSyncVerified(false);
      setSyncEnabled(true);
    } catch (error) { setSyncStatus("تعذّر تفعيل المزامنة: " + error.message); }
  };

  const syncNow = async () => {
    if (syncBusy) return;
    if (!syncNowRef.current) { setSyncStatus("لم يجهز اتصال CyberTrace؛ تأكد من تسجيل الدخول وتفعيل المزامنة."); return; }
    setSyncBusy(true);
    try { await syncNowRef.current(); }
    catch (error) { setSyncStatus("فشلت المزامنة: " + (error.code || error.message)); setSyncVerified(false); }
    finally { setSyncBusy(false); }
  };

  // Keep synchronization active in the background. Only the large prompt
  // disappears after a real server-confirmed save or authoritative read.
  const syncControls = user ? <>
    <p role="status" aria-live="polite">{syncStatus || (syncEnabled ? "جارٍ الاتصال بسجل حسابك..." : "نتائج هذا الجهاز محلية. فعّل مزامنة هذا الحساب لاستعادتها على جهاز آخر.")}</p>
    {syncEnabled
      ? <button type="button" disabled={syncBusy} onClick={() => { void syncNow(); }}>{syncBusy ? "جارٍ التحقق..." : "مزامنة تقدم CyberTrace الآن"}</button>
      : <button type="button" onClick={enableSync}>تفعيل مزامنة هذا الحساب</button>}
    <p style={{fontSize:".85rem",opacity:".8"}}>هذه المزامنة تخص CyberTrace فقط. نتائج BLACKBOX منفصلة ولا تُنقل تلقائيًا.</p>
  </> : null;
  const cloudSyncPanel = showSyncPrompt(user, syncVerified) ? <section aria-label="مزامنة تقدم CyberTrace" style={{margin:"1rem auto",padding:"1rem",maxWidth:900,border:"1px solid #4d728d",borderRadius:12}}>
    <strong>مزامنة تقدم CyberTrace بين الأجهزة</strong>
    {syncControls}
  </section> : null;
  const settingsSyncPanel = user ? <section className="ct-studio-panel" aria-label="إدارة مزامنة CyberTrace">
    <div className="ct-studio-panel-top"><div><span className="ct-studio-step">05 / ACCOUNT</span><h2>مزامنة تقدم الحساب</h2></div></div>
    {syncControls}
  </section> : null;

  const handleLogout = async () => {
    await Promise.allSettled([blackBox.disconnect(), signOut(auth)]);
  };

  const startInvestigation = (caseData = null, origin = "library", source = origin) => {
    const nextCase = caseData ?? pickRandomCase(CASES);
    if (!nextCase) return;
    const next = { view: "investigation", caseId: nextCase.id, returnView: origin };
    navigate(next);
    trackStart(next, source);
  };

  const frame = children => <SiteShell view={view} user={user}
    onHome={goHome} onLibrary={goLibrary} onLabs={() => navigate({view:"labs"})} onOperations={() => navigate({view:"operations"})}
    onSearchNavigate={target => navigate({ view: target })}
    onSearchCase={item => startInvestigation(item, view === "home" ? "home" : "library", "search")}
    onJourneys={() => navigate({ view: "journeys" })}
    onSoc={() => navigate({ view: "soc" })}
    onCertificates={() => navigate({ view: "certificates" })}
    onPro={() => navigate({ view: "pro" })}
    onSettings={() => navigate({ view: "settings" })}
    onTour={() => navigate({ view: "welcome" })}
    onAuth={() => navigate({ view: "auth" })}
    onLogout={handleLogout} onBlackBoxLink={blackBox.openLink}
    blackBoxEnabled={blackBox.status.enabled}
    blackBoxConnected={Boolean(blackBox.status.user)}>{children}</SiteShell>;

  // Public server-only certificate lookup never authorizes or issues awards.
  if (!authReady && view !== "verify-certificate") {
    if (authStartupIssue) {
      return <LoadingScreen
        message={authStartupIssue === "timeout"
          ? "يستغرق التحقق من حساب التدريب وقتًا أطول من المعتاد. تحقق من اتصالك أو أعد المحاولة."
          : "تعذّر التحقق من حساب التدريب. تحقق من اتصالك وأعد المحاولة."}
        onRetry={() => window.location.reload()}
      />;
    }
    return <LoadingScreen message="جارٍ التحقق من حساب التدريب..." />;
  }

  // A first-visit introduction only intercepts the plain home entry. Direct links,
  // account recovery, investigations and certificate verification remain untouched.
  if (view === "welcome" || (view === "home" && showFirstVisitTour)) {
    return <Suspense fallback={<LoadingScreen inline message="جارٍ تجهيز جولتك الأولى..." />}><WelcomeTour
      onSkip={() => finishTourAndGo("home")}
      onHome={() => finishTourAndGo("home")}
      onLibrary={() => finishTourAndGo("library")}
      onSoc={() => finishTourAndGo("soc")}
      onJourneys={() => finishTourAndGo("journeys")}
      onCertificates={() => finishTourAndGo("certificates")}
      onSettings={() => finishTourAndGo("settings")}
      onAuth={() => finishTourAndGo("auth")}
    /></Suspense>;
  }

  if (view === "settings") return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ تحميل الإعدادات..." />}><Settings embedded onHome={goHome} syncPanel={settingsSyncPanel} /></Suspense>);

  if (view === "admin") {
    return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ التحقق من صلاحيات الإدارة..." />}><Admin embedded user={user} onHome={goHome} /></Suspense>);
  }

  if (view === "auth") {
    return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ تحميل صفحة الحساب..." />}><Auth embedded onBack={goHome} /></Suspense>);
  }

  if (view === "journeys") return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح المسارات المشتركة..." />}><UnifiedJourneys embedded key={`${user?.uid ?? "guest"}:${progressVersion}`} onHome={goHome} onLibrary={goLibrary} /></Suspense>);
  if (view === "certificates") return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح مركز الشهادات..." />}><Certificates embedded key={user?.uid ?? "guest"} cases={CASES} progressVersion={progressVersion} onHome={goHome} onLibrary={goLibrary} onPro={() => navigate({ view: "pro" })} onJointPreview={() => navigate({ view: "joint-certificate" })} /></Suspense>);
  if (view === "verify-certificate") return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح التحقق من الشهادة..." />}><CertificateVerification embedded key={route.certificateId || "empty"} initialId={route.certificateId} onBack={() => navigate({ view: "certificates" })} /></Suspense>);

  if (view === "joint-certificate") return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح نموذج الشهادة المشتركة..." />}><JointCertificatePreview embedded onCertificates={() => navigate({ view: "certificates" })} onHome={goHome} /></Suspense>);

  if (view === "operations") return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح مركز العمليات..."/>}><SocOperationsPage key={user?.uid ?? "guest"} onSoc={()=>navigate({view:"soc"})} onLabs={()=>navigate({view:"labs"})}/></Suspense>);
  if (view === "soc") {
    return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح مناوبة SOC التدريبية..." />}><SocShift embedded syncUid={syncEnabled ? user?.uid ?? null : null} key={`${user?.uid ?? "guest"}:${route.shiftId ?? "SOC-SHIFT-01"}`} shiftId={route.shiftId} onOperations={()=>navigate({view:"operations"})} onHome={goHome} onLibrary={goLibrary} onPro={() => navigate({ view: "pro" })} onSelectShift={shiftId => navigate({ view: "soc", shiftId })} /></Suspense>);
  }
  if (view === "verified-soc") {
    return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح واجهة التقييم الخادمي..." />}>
      <VerifiedSoc embedded key={blackBox.status.user?.uid ?? "guest"} onHome={goHome} onSoc={() => navigate({ view: "soc" })} onPro={() => navigate({ view: "pro" })} />
    </Suspense>);
  }
  if (view === "labs") return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ فتح مكتبة المختبرات..."/>}><TrainingLabs onOperations={()=>navigate({view:"operations"})} key={user?.uid ?? "guest"} onLibrary={goLibrary} onSoc={()=>navigate({view:"soc"})} onJourneys={()=>navigate({view:"journeys"})}/></Suspense>);
  if (view === "pro") {
    return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ تحميل خطة CyberTrace × BLACKBOX Pro..." />}><Pro embedded onLabs={()=>navigate({view:"labs"})} onHome={goHome} onLibrary={goLibrary} onSoc={() => navigate({ view: "soc" })} onVerify={() => navigate({ view: "verified-soc" })} /></Suspense>);
  }

  if (view === "library") {
    return frame(<Suspense fallback={<LoadingScreen inline message="جارٍ تحميل مكتبة التحقيقات..." />}><InvestigationLibrary embedded browseState={libraryBrowse} onBrowseStateChange={setLibraryBrowse} key={user?.uid ?? "guest"} cloudSyncPanel={cloudSyncPanel} cases={CASES} onCertificates={() => navigate({ view: "certificates" })} onStart={(caseData) => startInvestigation(caseData, "library")} onJourneys={() => navigate({ view: "journeys" })} onSettings={() => navigate({ view: "settings" })} onHome={goHome} onSoc={() => navigate({ view: "soc" })} onPro={() => navigate({ view: "pro" })}
        user={user} onAuth={() => navigate({ view: "auth" })} onLogout={handleLogout}
        onBlackBoxLink={blackBox.openLink} blackBoxEnabled={blackBox.status.enabled}
        blackBoxConnected={Boolean(blackBox.status.user)} /></Suspense>);
  }

  if (view === "investigation" && selectedCase) {
    return frame(
      <Suspense fallback={<LoadingScreen inline message="جارٍ تحميل التحقيق..." />}><InvestigationAttempt
        key={`${investigationRun}:${user?.uid ?? "guest"}`}
        caseData={selectedCase}
        syncUid={syncEnabled ? user?.uid ?? null : null}
        onBack={() => { if (window.history.state?.cybertraceHasReturnEntry === true && window.history.state?.cybertraceNavigationSession === navigationSession.current) window.history.back(); else if (returnView === "library") goLibrary(); else goHome(); }}
        backLabel={returnView === "library" ? "العودة لمكتبة التحقيقات" : "العودة للرئيسية"}
        onNext={() => startInvestigation(null, returnView, "next_case")}
      /></Suspense>
    );
  }

  return frame(
    <div className="app" dir="rtl">

      <main>
        {cloudSyncPanel}
        {legacyNotice && <section role="status" style={{margin:"1rem auto",padding:"1rem",maxWidth:900,border:"1px solid #4d728d",borderRadius:12}}><p>توجد نتائج تدريب قديمة محفوظة على هذا المتصفح دون هوية حساب مؤكدة. لن تُنسب لأي حساب تلقائيًا. استوردها فقط إذا كانت تخص حسابك الحالي.</p><button type="button" onClick={() => { if (!window.confirm("هل تؤكد أن النتائج القديمة تخص حساب CyberTrace الحالي؟ لا يمكن التحقق من مالكها السابق.")) return; const ok=importLegacyProgress(); if (ok) { setLegacyNotice(false); window.location.reload(); } else window.alert("تعذّر الاستيراد، أو توجد نتائج مسبقًا لهذا الحساب. لم تُحذف البيانات القديمة."); }}>استيراد نتائجي القديمة لهذا الحساب</button><button type="button" onClick={() => setLegacyNotice(false)}>ليس الآن</button></section>}
        <section className="hero">
          <div className="hero-content">
            <div className="badge">
              <span className="status-dot"></span>
              منصة تدريب الأمن السيبراني
            </div>

            <h1>
              لا تكتفِ بتعلّم الأمن السيبراني.
              <span> عِش التحقيق.</span>
            </h1>

            <p className="hero-description">
              CyberTrace منصة تدريب تفاعلية تضعك داخل حوادث أمنية
              واقعية، وتطلب منك تحليل الأدلة، قراءة السجلات، واتخاذ القرار
              الصحيح.
            </p>

            <div className="hero-actions">
              <button
                className="primary-button"
                onClick={goLibrary}
              >
                استكشف مكتبة التحقيقات
                <span>←</span>
              </button>

              <button
                className="secondary-button"
                onClick={() => startInvestigation(null, "home")}
              >
                ابدأ تحقيقًا عشوائيًا
              </button>
            </div>

            <div className="hero-stats">
              <div>
                <strong>{String(CASES.length).padStart(2, "0")}</strong>
                <span>تحقيقات واقعية</span>
              </div>

              <div>
                <strong>24/7</strong>
                <span>تدريب متاح</span>
              </div>

              <div>
                <strong>XP</strong>
                <span>نظام تطور</span>
              </div>
            </div>
          </div>

          <div className="terminal-card">
            <div className="terminal-header">
              <div className="terminal-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>

              <span>cybertrace://investigation</span>
            </div>

            <div className="terminal-body">
              <p className="terminal-line">
                <span className="green">$</span> investigation --start
              </p>

              <p className="terminal-muted">
                Initializing incident...
              </p>

              <div className="incident-box">
                <span className="incident-label">INCIDENT</span>
                <strong>Suspicious Login Detected</strong>
                <small>Severity: HIGH</small>
              </div>

              <p className="terminal-line">
                <span className="green">✓</span> Evidence collected
              </p>

              <p className="terminal-line">
                <span className="yellow">!</span> Analyst decision required
              </p>

              <div className="terminal-input">
                <span>&gt;</span>
                <span className="cursor"></span>
              </div>
            </div>
          </div>
        </section>

        <section className="ct-learning-hub" aria-labelledby="ct-learning-hub-title">
          <div className="ct-learning-hub-heading">
            <span>اختر مسارك</span>
            <h2 id="ct-learning-hub-title">التحقيق. الاستجابة. التطبيق.</h2>
            <p>اختر التحقيقات لتحليل قضية، أو SOC للتدريب على الاستجابة، أو المسارات للتعلّم بالترتيب.</p>
            <button type="button" className="secondary-button" onClick={()=>navigate({view:"labs"})}>مكتبة المختبرات — تدرب على مهارة محددة ←</button>
          </div>
          <div className="ct-learning-hub-grid">
            <article className="ct-learning-tile">
              <span className="ct-tile-index">01 / INVESTIGATE</span>
              <h3>مكتبة التحقيقات</h3>
              <p>اختر حادثة، افحص الأدلة واتخذ قرار الاستجابة مع حفظ تقدمك المعتاد.</p>
              <button type="button" onClick={goLibrary}>استكشف التحقيقات <span aria-hidden="true">←</span></button>
            </article>
            <article className="ct-learning-tile">
              <span className="ct-tile-index">02 / RESPOND</span>
              <h3>مناوبات SOC</h3>
              <p>تدرّب على 3 مستويات من فرز التنبيهات وربط السجلات ومراجعة أخطاء القرار.</p>
              <button type="button" onClick={() => navigate({ view: "soc" })}>ابدأ مناوبة مجانية <span aria-hidden="true">←</span></button>
            </article>
            <article className="ct-learning-tile">
              <span className="ct-tile-index">03 / GROW</span>
              <h3>المسارات المشتركة</h3>
              <p>اربط تحقيقات CyberTrace بتدريبات BLACKBOX عبر أربع رحلات متدرجة، دون نقل بيانات الحساب.</p>
              <button type="button" onClick={() => navigate({ view: "journeys" })}>افتح المسارات المشتركة <span aria-hidden="true">←</span></button>
            </article>
          </div>
        </section>
        <section className="features" id="about">
          <div className="section-heading">
            <span>01 — لماذا CyberTrace؟</span>
            <h2>تعلّم من خلال التحقيق، وليس الحفظ.</h2>
          </div>

          <div className="feature-grid">
            <article className="feature-card">
              <div className="feature-number">01</div>
              <h3>سيناريوهات واقعية</h3>
              <p>
                تعامل مع حوادث تحاكي بيئة العمل الحقيقية بدل الأسئلة
                النظرية التقليدية.
              </p>
            </article>

            <article className="feature-card">
              <div className="feature-number">02</div>
              <h3>حلّل الأدلة</h3>
              <p>
                اقرأ Logs وحلل الأدلة الرقمية واكتشف ما حدث قبل اتخاذ
                قرارك.
              </p>
            </article>

            <article className="feature-card">
              <div className="feature-number">03</div>
              <h3>طوّر مستواك</h3>
              <p>
                احصل على XP ونقاط، وتابع تقدمك وانتقل تدريجيًا إلى
                تحقيقات أكثر صعوبة.
              </p>
            </article>
          </div>
        </section>

        <section className="how" id="how">
          <div className="section-heading">
            <span>02 — كيف تعمل؟</span>
            <h2>ثلاث خطوات تفصلك عن أول تحقيق.</h2>
          </div>

          <div className="steps">
            <div className="step">
              <span>01</span>
              <h3>ابدأ التحقيق</h3>
              <p>استلم الحادثة واعرف المطلوب منك كمحلل.</p>
            </div>

            <div className="step">
              <span>02</span>
              <h3>حلّل الأدلة</h3>
              <p>افحص السجلات والأدلة وابحث عن المؤشرات المشبوهة.</p>
            </div>

            <div className="step">
              <span>03</span>
              <h3>اتخذ القرار</h3>
              <p>حدد الإجراء الصحيح واحصل على تقييم لأدائك.</p>
            </div>
          </div>
        </section>
        <section className="launch-partner" aria-labelledby="partner-title">
          <h2 id="partner-title">من تحليل الحادثة إلى تنظيم التدريب</h2>
          <p>واصل رحلتك في BlackBox-Lab: مسارات تدريب عملية، وملاحظات محفوظة، وتقارير تجمع ما تعلّمته.</p>
          <a href={partner.url} target="_blank" rel="noopener" onClick={() => trackEvent("partner_click", { destination: "blackbox", context: "home" })}>{partner.label} ↗</a>
          <small>تعليمات المختبر والأدوات تُنفّذ في بيئتك المحلية.</small>
        </section>
      </main>



    </div>
  );
}

export default App;
