import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UploadCloud,
  XCircle,
  History,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { PLAY_STORE_URL } from "../../services/companyService";

type StudyModeId = "us_college" | "simple_english" | "hinglish_urdu";

interface DemoStudyMode {
  id: StudyModeId;
  label: string;
  badge: string;
  question: string;
  pageRef: string;
  answerHeading: string;
  answerBody: string[];
  quote: string;
}

const DEMO_MODES: DemoStudyMode[] = [
  {
    id: "us_college",
    label: "USA University PDF Mode",
    badge: "Page-Cited Exam Output",
    question: "Why does marginal utility decrease as consumption rises?",
    pageRef: "Page 42 · Ch. 3 Consumer Choice",
    answerHeading: "Law of Diminishing Marginal Utility (Grounded Answer)",
    answerBody: [
      "As a consumer consumes additional units of the same good within a given period, each extra unit delivers less additional satisfaction (marginal utility) than the previous unit.",
      "Total utility still rises while marginal utility is positive, reaches its maximum when MU = 0, and declines if consumption pushes MU below zero.",
    ],
    quote:
      "“Each successive unit of a normal good yields progressively smaller increments in total satisfaction, holding other goods constant.” (p. 42)",
  },
  {
    id: "simple_english",
    label: "Simple English Step-by-Step",
    badge: "Beginner-Friendly Explanation",
    question: "Explain Diminishing Marginal Utility with an everyday example.",
    pageRef: "Page 42 · Concept Breakdown",
    answerHeading: "3-Step Simple Explanation",
    answerBody: [
      "Step 1 — First unit feels best: When you are thirsty after class, the 1st bottle of cold water gives huge relief (high utility).",
      "Step 2 — Extra units add less joy: The 2nd bottle is helpful, and the 3rd bottle barely adds satisfaction because your thirst is already gone.",
      "Step 3 — Exam takeaway: Marginal means 'one more unit'. Even though total water consumed goes up, the extra happiness from each new unit drops.",
    ],
    quote: "Source Page 42 Example: Beverage consumption curve across units Q = 1 to Q = 4.",
  },
  {
    id: "hinglish_urdu",
    label: "Hinglish / Urdu Bilingual",
    badge: "Multilingual Student Support",
    question: "Diminishing Marginal Utility ko aasaan zubaan mein samjhao.",
    pageRef: "Page 42 · Bilingual Note",
    answerHeading: "Asaan Urdu / Hinglish Samajh",
    answerBody: [
      "Jab aap kisi ek hi cheez ko lagatar use karte ho, toh pehli unit se sabse zyada faida aur khushi milti hai, lekin har agli unit se milne wala extra faida (Marginal Utility) kam hota jata hai.",
      "Misaal: Pehla slice pizza bhook mein bahut mazedaar lagta hai, teesra slice utna maza nahi deta. Isi ko Economics mein Law of Diminishing Marginal Utility kehte hain.",
    ],
    quote: "Textbook Page 42 par graph aur formula MU = ΔTU / ΔQ ke sath explained hai.",
  },
];

const DEMO_QUIZ = {
  prompt:
    "According to Page 42, when Marginal Utility (MU) equals zero, what happens to Total Utility (TU)?",
  options: [
    "Total Utility drops to zero immediately",
    "Total Utility reaches its maximum point",
    "Total Utility becomes negative",
    "Consumption must have stopped at unit 1",
  ],
  correctIndex: 1,
  explanation:
    "Correct (Page 42): As long as MU > 0, Total Utility keeps increasing. The exact moment MU hits 0, Total Utility peaks at its maximum before turning downward.",
};

export const LiveInteractiveStudyShowcase: React.FC<{
  onLaunchPdfAssistant: () => void;
}> = ({ onLaunchPdfAssistant }) => {
  const [selectedMode, setSelectedMode] = useState<StudyModeId>("us_college");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  const activeMode =
    DEMO_MODES.find((m) => m.id === selectedMode) || DEMO_MODES[0];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>INTERACTIVE PREVIEW · NO SIGNUP REQUIRED</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950">
            See How One Textbook Page Transforms Across 3 Study Modes
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Switch study styles below and try a real page-referenced practice MCQ from a sample Economics textbook before launching your own PDF workspace.
          </p>
        </div>

        {/* 3-Mode Switcher */}
        <div className="flex flex-wrap gap-2">
          {DEMO_MODES.map((mode) => {
            const active = mode.id === selectedMode;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSelectedMode(mode.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  active
                    ? "bg-slate-950 text-amber-400 border-slate-950 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:border-amber-300"
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Workspace: Textbook Passage + AI Response + Interactive MCQ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Sample Textbook Excerpt + Live Mode Output */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-950">
                  Principles of Microeconomics.pdf
                </p>
                <p className="text-[11px] text-slate-500">
                  Sample Academic Excerpt · {activeMode.pageRef}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
              {activeMode.badge}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[#fcfaf7] border border-slate-200 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
              <span>Student Prompt</span>
            </p>
            <p className="text-sm font-bold text-slate-950">{activeMode.question}</p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-950">
                {activeMode.answerHeading}
              </h3>
              <span className="px-2.5 py-0.5 rounded bg-slate-900 text-amber-400 text-[11px] font-bold shrink-0">
                Page 42
              </span>
            </div>
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {activeMode.answerBody.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-800 italic">
              {activeMode.quote}
            </div>
          </div>
        </div>

        {/* Right: Try a Real Textbook Practice Quiz */}
        <div className="lg:col-span-5 rounded-3xl bg-slate-950 text-white border border-slate-800 shadow-sm p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                <GraduationCap className="w-4 h-4" />
                <span>Try Interactive Practice Quiz</span>
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                1 Sample Question
              </span>
            </div>

            <p className="text-sm font-semibold text-white leading-relaxed">
              {DEMO_QUIZ.prompt}
            </p>

            <div className="space-y-2.5">
              {DEMO_QUIZ.options.map((opt, idx) => {
                const isPicked = selectedOption === idx;
                const isCorrect = idx === DEMO_QUIZ.correctIndex;
                const answered = selectedOption !== null;

                let btnStyle =
                  "bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400";
                if (answered) {
                  if (isCorrect) {
                    btnStyle =
                      "bg-emerald-950/80 border-emerald-400 text-emerald-100";
                  } else if (isPicked) {
                    btnStyle = "bg-rose-950/80 border-rose-400 text-rose-100";
                  } else {
                    btnStyle = "bg-slate-900/60 border-slate-800 text-slate-400";
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedOption(idx)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition flex items-center justify-between gap-2 cursor-pointer ${btnStyle}`}
                  >
                    <span>
                      <strong className="mr-2 text-amber-400">
                        {String.fromCharCode(65 + idx)}.
                      </strong>
                      {opt}
                    </span>
                    {answered && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    {answered && isPicked && !isCorrect && (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <div className="p-3.5 rounded-xl bg-slate-900 border border-amber-400/40 text-xs text-slate-200 leading-relaxed">
                {DEMO_QUIZ.explanation}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              Ready for your own textbook or lecture PDF?
            </span>
            <button
              type="button"
              onClick={onLaunchPdfAssistant}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <span>Upload Your Own PDF</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export const PlayStoreQrCard: React.FC<{
  onOpenStudyApp: () => void;
  compact?: boolean;
}> = ({ onOpenStudyApp, compact = false }) => {
  return (
    <div
      className={`rounded-3xl border border-slate-200 bg-white shadow-sm ${
        compact ? "p-5 sm:p-6" : "p-6 sm:p-10"
      } grid grid-cols-1 md:grid-cols-12 gap-6 items-center`}
    >
      <div className="md:col-span-4 flex flex-col items-center justify-center">
        <div className="p-4 rounded-2xl bg-[#fcfaf7] border-2 border-amber-300 shadow-xs">
          <QRCodeSVG
            value={PLAY_STORE_URL}
            size={compact ? 136 : 160}
            bgColor="#fcfaf7"
            fgColor="#0f172a"
            level="M"
            includeMargin={false}
          />
        </div>
        <p className="text-[11px] font-bold text-slate-600 mt-2.5 text-center">
          Scan with Phone Camera → Google Play
        </p>
      </div>

      <div className="md:col-span-8 space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
          <Smartphone className="w-3.5 h-3.5 text-amber-600" />
          <span>VERIFIED ANDROID &amp; WEB DEPLOYMENT</span>
        </div>
        <h3 className="font-serif text-xl sm:text-2xl font-bold text-slate-950">
          Install S.S AI Study Guru on Android in Seconds
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Reviewing from a desktop, classroom projector, or university laptop? Point any smartphone camera at this official QR code to open{" "}
          <span className="font-mono text-xs text-slate-800">com.ss.aistudyguruapp</span>{" "}
          directly on the Google Play Store, or launch the full Study Web App immediately.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shadow-xs"
          >
            <span>Open Google Play Store</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onOpenStudyApp}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Open Web Workspace</span>
            <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface VaultStep {
  stepNumber: string;
  title: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
  guarantees: string[];
}

const VAULT_STEPS: VaultStep[] = [
  {
    stepNumber: "01",
    title: "Validated Upload",
    shortDesc: "Header & file size verified before parsing",
    icon: UploadCloud,
    guarantees: [
      "Server inspects real PDF magic bytes (`%PDF-`) — renamed executables or broken files are rejected immediately.",
      "Strict 20 MB per-file cap prevents mobile browser freezes and preserves fast parsing on low-RAM phones.",
      "Text extraction runs page-by-page server-side so exact page numbers stay intact.",
    ],
  },
  {
    stepNumber: "02",
    title: "Private Student Vault",
    shortDesc: "Owner-only Firestore & Firebase Bearer Auth",
    icon: Lock,
    guarantees: [
      "Every API request requires a live Firebase ID Token verified server-side before touching AI or documents.",
      "Firestore security rules strictly isolate `/users/{userId}/pdf_documents` to `request.auth.uid == userId`.",
      "Other students, public visitors, or third-party trackers can never read your uploaded files or study history.",
    ],
  },
  {
    stepNumber: "03",
    title: "Page-Only AI Proxy",
    shortDesc: "Zero frontend API keys & citation-grounded",
    icon: ShieldCheck,
    guarantees: [
      "AI credentials stay exclusively in protected server environment variables — never bundled into Android or Web JS.",
      "Only relevant retrieved pages are sent for Q&A, instructing the model to cite exact page numbers.",
      "If a topic is missing from your uploaded document, the assistant clearly states so instead of guessing.",
    ],
  },
  {
    stepNumber: "04",
    title: "1-Click Full Deletion",
    shortDesc: "Delete PDFs or entire account anytime",
    icon: Trash2,
    guarantees: [
      "Deleting any PDF cascades cleanly across the document record, extracted chunks, and conversation history.",
      "Users can permanently delete their entire account and saved study data directly inside Account Settings.",
      "Zero personal data selling, zero broker sharing, and Google Play Data Safety compliance.",
    ],
  },
];

export const StudentPrivacyVaultSection: React.FC = () => {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const currentStep = VAULT_STEPS[activeStepIdx] || VAULT_STEPS[0];

  return (
    <div className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">
          Interactive Security Architecture
        </p>
        <h2 className="font-serif text-2xl font-bold text-slate-950">
          4-Step Zero-Trust Student Privacy Vault
        </h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Click any stage below to inspect exactly how student textbooks, notes, and account credentials are protected.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {VAULT_STEPS.map((step, idx) => {
          const Icon = step.icon;
          const active = idx === activeStepIdx;
          return (
            <button
              key={step.stepNumber}
              type="button"
              onClick={() => setActiveStepIdx(idx)}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer space-y-2 ${
                active
                  ? "bg-slate-950 border-slate-950 text-white shadow-sm"
                  : "bg-[#fcfaf7] border-slate-200 text-slate-900 hover:border-amber-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-extrabold ${
                    active ? "text-amber-400" : "text-amber-700"
                  }`}
                >
                  STEP {step.stepNumber}
                </span>
                <Icon
                  className={`w-4 h-4 ${
                    active ? "text-amber-400" : "text-slate-500"
                  }`}
                />
              </div>
              <p className="text-sm font-bold">{step.title}</p>
              <p
                className={`text-xs leading-snug ${
                  active ? "text-slate-300" : "text-slate-600"
                }`}
              >
                {step.shortDesc}
              </p>
            </button>
          );
        })}
      </div>

      <div className="p-5 sm:p-6 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[11px] font-extrabold">
            STAGE {currentStep.stepNumber}
          </span>
          <h3 className="text-base font-bold text-slate-950">
            {currentStep.title} — Technical Guarantees
          </h3>
        </div>
        <ul className="space-y-2 text-xs sm:text-sm text-slate-800">
          {currentStep.guarantees.map((g) => (
            <li key={g} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{g}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const RELEASE_CHANGELOG = [
  {
    version: "v2.0.1 · Current",
    title: "AI PDF Study Assistant (USA College & University Edition)",
    highlights:
      "Added 20 MB server-side PDF extraction, page-grounded AI Q&A with clickable page citations, chapter summaries, revision notes, interactive MCQ practice quizzes, and updated corporate portal.",
  },
  {
    version: "v2.0 · Play Store Live",
    title: "Firebase Auth Onboarding, Account Deletion & Native AdMob",
    highlights:
      "Shipped production Android build (`com.ss.aistudyguruapp`) with Email/Password onboarding, Firestore persistence, Play-compliant self-service account deletion, and Capacitor AdMob integration.",
  },
  {
    version: "v1.5 · Expansion",
    title: "Multilingual & Civic Suites (Citizen Justice & Noor-e-Quran)",
    highlights:
      "Expanded beyond general tutoring with English, Urdu, Hindi, Kashmiri, and Hinglish support alongside structured civic drafting and multilingual Quranic study tools.",
  },
  {
    version: "v1.0 · Foundation",
    title: "Core AI Study Guru, Math Solver & Exam Prep Modules",
    highlights:
      "Launched foundational Textbook Answer + Explain tutoring, 5-Minute Exam Cheat Sheets, Homework Scanner, Flashcards Deck, and Touch Slate.",
  },
];

export const VerifiedReleaseChangelog: React.FC = () => {
  return (
    <div className="rounded-3xl bg-white border border-slate-200 shadow-xs p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            <span>Verified Engineering Changelog</span>
          </p>
          <h2 className="font-serif text-2xl font-bold text-slate-950">
            Transparent Product Evolution (`v1.0` → `v2.0.1`)
          </h2>
        </div>
        <span className="px-3 py-1 rounded-md bg-slate-900 text-amber-400 text-xs font-bold">
          Bootstrapped · Continuously Shipped
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {RELEASE_CHANGELOG.map((rel, idx) => (
          <div
            key={rel.version}
            className={`p-5 rounded-2xl border space-y-2 ${
              idx === 0
                ? "bg-amber-50/70 border-amber-300"
                : "bg-[#fcfaf7] border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded bg-slate-950 text-amber-400 text-[11px] font-bold">
                {rel.version}
              </span>
              {idx === 0 && (
                <span className="text-[11px] font-bold text-emerald-700">
                  Latest Release
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-950">
              {rel.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {rel.highlights}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
