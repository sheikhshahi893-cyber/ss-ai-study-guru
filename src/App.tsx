import React, { useState } from "react";
import {
  Sparkles,
  Building2,
  Scale,
  Camera,
  Calculator,
  Layers,
  Edit3,
  Zap,
  Moon,
  Lock,
  LogIn,
  UserPlus,
  FileText,
} from "lucide-react";

import { languages } from "./data/languages";
import { Header } from "./components/Header";
import { StudyGuruChat } from "./components/StudyGuruChat";
import { HomeworkScanner } from "./components/HomeworkScanner";
import { MathSolver } from "./components/MathSolver";
import { CivilCourtPleadings } from "./components/CivilCourtPleadings";
import { DeptOfficeHub } from "./components/DeptOfficeHub";
import { FlashcardsDeck } from "./components/FlashcardsDeck";
import { HandwrittenNotes } from "./components/HandwrittenNotes";
import { CheatSheetStudio } from "./components/CheatSheetStudio";
import { HolyQuranSuite } from "./components/HolyQuranSuite";
import { CitizenJusticeHub } from "./components/CitizenJusticeHub";
import { PdfStudyAssistant } from "./components/PdfStudyAssistant";

import {
  FounderModal,
  BookmarksModal,
  PrivacyModal,
  DownloadModal,
  InstallBanner,
} from "./components/Modals";
import { StoreAssetsModal } from "./components/StoreAssetsModal";
import { WelcomeAuthFlow, AuthScreenView } from "./components/WelcomeAuthFlow";
import { AccountModal } from "./components/AccountModal";
import { CompanyWebsite, CompanyPageId } from "./components/company/CompanyWebsite";
import { CompanyAdminDashboard } from "./components/company/CompanyAdminDashboard";
import { TrainingPortal, TrainingLabId } from "./components/TrainingPortal";
import { AdBanner } from "./components/AdBanner";
import { getApiUrl } from "./utils/apiUrl";
import { PRIVACY_POLICY_URL } from "./config/links";
import {
  onAuthUpdate,
  syncUserProfile,
  checkRedirectLogin,
  UserProfile,
} from "./services/firebaseService";

export function App() {
  const [activeTab, setActiveTab] = useState<string>("study_guru");
  const [currentLang, setCurrentLang] = useState<string>("hinglish");
  const [activeMode, setActiveMode] = useState<string>("guru");

  // Modals state
  const [showFounder, setShowFounder] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showDownload, setShowDownload] = useState(false);
  const [showStoreAssets, setShowStoreAssets] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  // Firebase Authentication & Guest Session state
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [authView, setAuthView] = useState<AuthScreenView>("welcome");

  // Company Platform, Dedicated Training Portal & Admin Portal navigation
  const [portalMode, setPortalMode] = useState<"app" | "company" | "admin" | "training">(() => {
    if (typeof window === "undefined") return "app";
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view");
    if (v === "admin" || window.location.hash === "#admin") return "admin";
    if (v === "company" || window.location.hash.startsWith("#company")) return "company";
    if (v === "training" || window.location.hash.startsWith("#training")) return "training";
    return "app";
  });
  const [postAuthPortal, setPostAuthPortal] = useState<"app" | "training">("app");
  const [trainingInitialLab, setTrainingInitialLab] = useState<TrainingLabId>(() => {
    if (typeof window === "undefined") return "hub";
    const params = new URLSearchParams(window.location.search);
    const l = params.get("lab");
    if (l === "interview" || l === "car" || l === "medical") return l;
    return "hub";
  });
  const [companyInitialPage, setCompanyInitialPage] = useState<CompanyPageId>(() => {
    if (typeof window === "undefined") return "home";
    const params = new URLSearchParams(window.location.search);
    const p = params.get("page") as CompanyPageId | null;
    return p || "home";
  });

  const openCompanyPortal = (pageId: CompanyPageId = "home") => {
    setCompanyInitialPage(pageId);
    setPortalMode("company");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "company");
      url.searchParams.set("page", pageId);
      url.searchParams.delete("lab");
      window.history.replaceState({}, "", url.toString());
    } catch {}
  };

  const syncTrainingUrl = (lab: TrainingLabId) => {
    setTrainingInitialLab(lab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "training");
      url.searchParams.delete("page");
      if (lab === "hub") {
        url.searchParams.delete("lab");
      } else {
        url.searchParams.set("lab", lab);
      }
      window.history.replaceState({}, "", url.toString());
    } catch {}
  };

  const openTrainingPortal = (lab: TrainingLabId = "hub") => {
    setPortalMode("training");
    syncTrainingUrl(lab);
  };

  const openAdminPortal = () => {
    setPortalMode("admin");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "admin");
      url.searchParams.delete("page");
      url.searchParams.delete("lab");
      window.history.replaceState({}, "", url.toString());
    } catch {}
  };

  const returnToStudyApp = () => {
    setPortalMode("app");
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("view");
      url.searchParams.delete("page");
      url.searchParams.delete("lab");
      window.history.replaceState({}, "", url.toString());
    } catch {}
  };

  // Auto-detect privacy policy query/hash, Pre-warm AI connection & Subscribe to Firebase Auth
  React.useEffect(() => {
    // Silent warm-up to eliminate cold starts on first user query
    fetch(getApiUrl("/api/warmup")).catch(() => {});

    if (
      window.location.hash.includes("privacy") ||
      window.location.pathname.includes("privacy") ||
      window.location.search.includes("privacy")
    ) {
      setShowPrivacy(true);
    }

    // Handle redirect login result if Google sign-in redirected
    checkRedirectLogin()
      .then((profile) => {
        if (profile) {
          setAuthUser(profile);
          setIsGuest(false);
        }
      })
      .catch(() => {});

    // Subscribe to returning-user Firebase Auth session
    const unsubscribe = onAuthUpdate(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const profile = await syncUserProfile(firebaseUser);
          setAuthUser(profile);
          setIsGuest(false);
        } catch {
          setAuthUser({
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || "Scholar Student",
            email: firebaseUser.email,
            photoURL: firebaseUser.photoURL,
            providerId: firebaseUser.providerData?.[0]?.providerId || "password",
          });
          setIsGuest(false);
        }
      } else {
        setAuthUser(null);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  // Cross-module query handover
  const [crossQuery, setCrossQuery] = useState<string>("");

  const navTabs = [
    { id: "study_guru", label: "S.S AI Study Guru", icon: Sparkles, badge: "AI Core" },
    { id: "pdf_assistant", label: "AI PDF Study", icon: FileText, badge: "PDF" },
    { id: "citizen_justice", label: "عوامی وکیل (AI Citizen Justice)", icon: Scale, badge: "CITIZEN LEGAL" },
    { id: "holy_quran", label: "نُورِ قرآن (Kashmiri & Multi)", icon: Moon, badge: "BARKAT & NOOR" },
    { id: "cheat_sheet", label: "5-Min Cheat Sheet", icon: Zap, badge: "VIRAL" },
    { id: "dept_hub", label: "Departments Hub", icon: Building2 },
    { id: "civil_court", label: "Civil Court Pleadings", icon: Scale, badge: "C.P.C." },
    { id: "hw_scanner", label: "Homework Scanner", icon: Camera },
    { id: "math_solver", label: "Math & Formulas", icon: Calculator },
    { id: "flashcards", label: "Flashcards Deck", icon: Layers },
    { id: "handwritten", label: "Touch Slate", icon: Edit3 },
  ];

  const handleScanSolve = (questionText: string) => {
    setCrossQuery(questionText);
    setActiveTab("study_guru");
  };

  const handleSelectBookmark = (prompt: string, tab: string) => {
    setShowBookmarks(false);
    if (tab && tab !== activeTab) {
      setActiveTab(tab);
    }
    if (prompt) {
      setCrossQuery(prompt);
      setActiveTab("study_guru");
    }
  };

  const PROTECTED_GUEST_TABS = ["citizen_justice", "dept_hub", "civil_court", "handwritten"];
  const isTabRestrictedForGuest = isGuest && !authUser && PROTECTED_GUEST_TABS.includes(activeTab);

  const handleOpenBookmarks = () => {
    if (isGuest && !authUser) {
      setAuthView("login");
      setIsGuest(false);
      return;
    }
    setShowBookmarks(true);
  };

  if (portalMode === "admin") {
    return (
      <CompanyAdminDashboard
        onBackToWebsite={() => openCompanyPortal("home")}
      />
    );
  }

  const openPdfAssistantFromCompany = () => {
    setActiveTab("pdf_assistant");
    returnToStudyApp();
  };

  if (portalMode === "company") {
    return (
      <CompanyWebsite
        initialPage={companyInitialPage}
        onOpenStudyApp={returnToStudyApp}
        onOpenPdfAssistant={openPdfAssistantFromCompany}
        onOpenTraining={() => openTrainingPortal("hub")}
        onOpenAdmin={openAdminPortal}
      />
    );
  }

  if (portalMode === "training") {
    return (
      <TrainingPortal
        authUser={authUser}
        initialLang={currentLang}
        initialLab={trainingInitialLab}
        onLabChange={syncTrainingUrl}
        onReturnToStudyApp={returnToStudyApp}
        onOpenCompany={() => openCompanyPortal("home")}
        onRequestLogin={() => {
          setPostAuthPortal("training");
          setAuthView("login");
          setIsGuest(false);
          setPortalMode("app");
        }}
        onRequestRegister={() => {
          setPostAuthPortal("training");
          setAuthView("register");
          setIsGuest(false);
          setPortalMode("app");
        }}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg mb-4">
          S.S
        </div>
        <h1 className="text-lg font-extrabold text-amber-700">S.S AI Study Guru</h1>
        <p className="text-xs text-slate-600 mt-1">Preparing your study workspace...</p>
      </div>
    );
  }

  if (!authUser && !isGuest) {
    return (
      <>
        <WelcomeAuthFlow
          key={authView}
          initialView={authView}
          onAuthenticated={(profile) => {
            setAuthUser(profile);
            setIsGuest(false);
            if (postAuthPortal === "training") {
              setPostAuthPortal("app");
              openTrainingPortal(trainingInitialLab);
            }
          }}
          onContinueAsGuest={() => {
            setIsGuest(true);
            setActiveTab("study_guru");
          }}
          onOpenPrivacy={() => setShowPrivacy(true)}
          onOpenCompany={() => openCompanyPortal("home")}
          onOpenTraining={() => openTrainingPortal("hub")}
        />
        <PrivacyModal isOpen={showPrivacy} onClose={() => setShowPrivacy(false)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex flex-col font-sans selection:bg-amber-500 selection:text-black">
      {/* Main Sticky Header */}
      <Header
        currentLang={currentLang}
        setCurrentLang={setCurrentLang}
        languages={languages}
        onOpenFounder={() => setShowFounder(true)}
        onOpenBookmarks={handleOpenBookmarks}
        authUser={authUser}
        isGuest={isGuest}
        onOpenAccount={() => setShowAccount(true)}
        onOpenTraining={openTrainingPortal}
        onOpenLogin={() => {
          setAuthView("login");
          setIsGuest(false);
        }}
      />

      {/* Primary Navigation Tabs */}
      <nav className="bg-white border-b border-slate-200 sticky top-[84px] z-30 shadow-2xs">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? "bg-slate-950 text-amber-400 shadow-xs ring-1 ring-slate-800"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-amber-400" : "text-slate-500"}`} />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
                        isSelected ? "bg-amber-400 text-slate-950" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-4">
        {isGuest && !authUser && (
          <div className="mb-3 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span>
              Exploring in <strong>Guest Mode</strong> — Sign in for saved study notes, bookmarks, and legal drafting tools.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAuthView("login");
                  setIsGuest(false);
                }}
                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthView("register");
                  setIsGuest(false);
                }}
                className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
              >
                Create Account
              </button>
            </div>
          </div>
        )}

        {isTabRestrictedForGuest ? (
          <div className="my-6 rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 text-center text-slate-900 space-y-4 shadow-md">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-extrabold text-slate-950">
                Account Required for This Module
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Guest access lets you explore S.S AI Study Guru Chat, 5-Min Cheat Sheets, Homework Scanner, Math Solver, Flashcards, and Noor-e-Quran. Please sign in or create a free account to unlock protected legal, department, and personal workspace tools.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => {
                  setAuthView("login");
                  setIsGuest(false);
                }}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthView("register");
                  setIsGuest(false);
                }}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-amber-400" />
                <span>Create Free Account</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeTab === "study_guru" && (
              <StudyGuruChat
                currentLang={currentLang}
                setCurrentLang={setCurrentLang}
                languages={languages}
                onOpenPrivacy={() => setShowPrivacy(true)}
                initialQuery={crossQuery}
                onQueryHandled={() => setCrossQuery("")}
                activeMode={activeMode}
                setActiveMode={setActiveMode}
                onSelectTab={setActiveTab}
              />
            )}

            {activeTab === "citizen_justice" && <CitizenJusticeHub />}

            {activeTab === "holy_quran" && <HolyQuranSuite currentLang={currentLang} />}

            {activeTab === "cheat_sheet" && <CheatSheetStudio currentLang={currentLang} />}

            {activeTab === "dept_hub" && <DeptOfficeHub />}
            {activeTab === "civil_court" && <CivilCourtPleadings />}
            {activeTab === "hw_scanner" && <HomeworkScanner onScanResult={handleScanSolve} />}
            {activeTab === "math_solver" && <MathSolver />}
            {activeTab === "flashcards" && <FlashcardsDeck />}
            {activeTab === "handwritten" && <HandwrittenNotes />}
            {activeTab === "pdf_assistant" && (
              <PdfStudyAssistant
                authUser={authUser}
                onRequestLogin={() => {
                  setAuthView("login");
                  setIsGuest(false);
                }}
                onRequestRegister={() => {
                  setAuthView("register");
                  setIsGuest(false);
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Clean Google AdSense / Native AdMob Slot */}
      <AdBanner />

      {/* Clean Professional Footer */}
      <footer className="bg-white border-t border-slate-200 py-3.5 px-4 text-center text-xs text-slate-500">
        <div className="flex items-center justify-center gap-3 flex-wrap font-medium">
          <span className="text-slate-700 font-semibold">S.S AI Study Guru</span>
          <span>•</span>
          <button
            onClick={() => openTrainingPortal("hub")}
            className="hover:underline text-amber-700 font-semibold hover:text-amber-800 cursor-pointer transition-colors"
          >
            AI Training Arena
          </button>
          <span>•</span>
          <button
            onClick={() => openCompanyPortal("home")}
            className="hover:underline text-slate-600 hover:text-amber-600 cursor-pointer transition-colors"
          >
            Company & Partnerships
          </button>
          <span>•</span>
          <a
            href={PRIVACY_POLICY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline text-slate-600 hover:text-amber-600 cursor-pointer transition-colors"
          >
            Privacy Policy &amp; Terms
          </a>
        </div>
      </footer>

      {/* Modals */}
      <FounderModal isOpen={showFounder} onClose={() => setShowFounder(false)} />
      <BookmarksModal
        isOpen={showBookmarks}
        onClose={() => setShowBookmarks(false)}
        onSelectBookmark={handleSelectBookmark}
      />
      <PrivacyModal isOpen={showPrivacy} onClose={() => setShowPrivacy(false)} />
      <DownloadModal isOpen={showDownload} onClose={() => setShowDownload(false)} />
      <StoreAssetsModal isOpen={showStoreAssets} onClose={() => setShowStoreAssets(false)} />
      <AccountModal
        isOpen={showAccount}
        onClose={() => setShowAccount(false)}
        user={authUser}
        onLoggedOut={() => {
          setAuthUser(null);
          setIsGuest(false);
          setAuthView("welcome");
          setActiveTab("study_guru");
        }}
      />
    </div>
  );
}

export default App;
