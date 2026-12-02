import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Globe,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Stethoscope,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";

import completeCarImg from "../assets/car-lab/part_complete.webp";
import { CarCertificateCard } from "./CarCertificateCard";
import {
  AssemblyStageId,
  CAR_LAB_LANGUAGES,
  CAR_LAB_UI_STRINGS,
  CAR_PARTS,
  CarLabLangId,
  CarPartSpec,
  FAULT_CASES,
  SHUFFLED_32_ORDER,
  detectDefaultCarLabLang,
} from "../data/carLabData";

interface CarAssemblyLabProps {
  coachLang?: string;
  defaultLearnerName?: string;
  onExitToLobby?: () => void;
}

type WorkshopMode = "build" | "fault_doctor";

export const CarAssemblyLab: React.FC<CarAssemblyLabProps> = ({
  coachLang,
  defaultLearnerName = "",
  onExitToLobby,
}) => {
  // Option 1: Global Language Support (auto-detects foreign locales, pure zero-Hinglish in English/Intl)
  const [labLang, setLabLang] = useState<CarLabLangId>(() => detectDefaultCarLabLang(coachLang));
  const langMeta = useMemo(
    () => CAR_LAB_LANGUAGES.find((l) => l.id === labLang) || CAR_LAB_LANGUAGES[0],
    [labLang]
  );
  const ui = CAR_LAB_UI_STRINGS[labLang];
  const isSouthAsianHint = labLang === "hinglish" || labLang === "urdu" || labLang === "hindi";

  // Option 3: Dual Workshop Mode Switcher ("build" 32 Parts vs "fault_doctor" 12 Breakdown Cases)
  const [workshopMode, setWorkshopMode] = useState<WorkshopMode>("build");

  // Build Mode State (32 A-to-Z Car Parts)
  const [installedCount, setInstalledCount] = useState<number>(0);
  const [challengeMode, setChallengeMode] = useState<boolean>(true);
  const [stageFilter, setStageFilter] = useState<"all" | AssemblyStageId>("all");
  const [pendingPart, setPendingPart] = useState<CarPartSpec | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [wrongOrderAlert, setWrongOrderAlert] = useState<string | null>(null);
  const [hintActive, setHintActive] = useState<boolean>(false);
  const [mistakesCount, setMistakesCount] = useState<number>(0);
  const [ignitionStarted, setIgnitionStarted] = useState<boolean>(false);

  // Fault Doctor Mode State (12 Breakdown Cases)
  const [faultIndex, setFaultIndex] = useState<number>(0);
  const [repairedCaseIds, setRepairedCaseIds] = useState<string[]>([]);
  const [diagnosedFaultPart, setDiagnosedFaultPart] = useState<CarPartSpec | null>(null);
  const [repairSelectedOpt, setRepairSelectedOpt] = useState<number | null>(null);
  const [repairFeedback, setRepairFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [faultWrongAlert, setFaultWrongAlert] = useState<string | null>(null);
  const [faultHintShown, setFaultHintShown] = useState<boolean>(false);
  const [faultMistakes, setFaultMistakes] = useState<number>(0);

  // Audio Speech Synthesis
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const stageLabels: Array<{ id: AssemblyStageId; label: string }> = useMemo(
    () => [
      { id: "structure", label: ui.stage1Label },
      { id: "engine", label: ui.stage2Label },
      { id: "drivetrain", label: ui.stage3Label },
      { id: "interior_exterior", label: ui.stage4Label },
    ],
    [ui]
  );

  const orderedTray = useMemo(() => {
    const base =
      workshopMode === "fault_doctor" || challengeMode
        ? SHUFFLED_32_ORDER.map((idx) => CAR_PARTS[idx])
        : CAR_PARTS;
    if (stageFilter === "all") return base;
    return base.filter((p) => p.stage === stageFilter);
  }, [workshopMode, challengeMode, stageFilter]);

  const progressPercent = Math.round((installedCount / CAR_PARTS.length) * 100);
  const nextExpectedPart = installedCount < CAR_PARTS.length ? CAR_PARTS[installedCount] : null;
  const activeVisualPart = pendingPart || (installedCount > 0 ? CAR_PARTS[installedCount - 1] : CAR_PARTS[0]);

  const activeFaultCase = FAULT_CASES[faultIndex] || FAULT_CASES[0];
  const allFaultsRepaired = repairedCaseIds.length === FAULT_CASES.length;
  const faultProgressPercent = Math.round((repairedCaseIds.length / FAULT_CASES.length) * 100);
  const faultAccuracy = Math.max(40, Math.round(100 - faultMistakes * 5));
  const buildAccuracy = Math.max(40, Math.round(100 - mistakesCount * 3));

  const getLocalizedRole = (part: CarPartSpec): string => {
    switch (labLang) {
      case "arabic":
        return part.roleAr;
      case "spanish":
        return part.roleEs;
      case "german":
        return part.roleDe;
      case "french":
        return part.roleFr;
      case "urdu":
        return part.roleUrdu;
      case "hindi":
        return part.roleHindi;
      case "hinglish":
        return part.roleHinglish;
      case "english":
      default:
        return part.roleEn;
    }
  };

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakGuide = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langMeta.speechCode;
    utter.rate = 0.95;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  // --- BUILD MODE HANDLERS ---
  const handleSelectBuildPart = (part: CarPartSpec) => {
    setWrongOrderAlert(null);
    setQuizFeedback(null);
    setSelectedOption(null);

    if (part.stepOrder <= installedCount) {
      setPendingPart(null);
      return;
    }

    if (part.stepOrder !== installedCount + 1) {
      setMistakesCount((m) => m + 1);
      const currentTarget = CAR_PARTS[installedCount];
      const hintBody = isSouthAsianHint ? part.wrongOrderHintHinglish : part.wrongOrderHintEn;
      setWrongOrderAlert(
        `${part.name} (Step ${part.stepOrder}) ${ui.wrongStepPrefix} ${hintBody} (${ui.nextNeededLabel}: Step ${currentTarget.stepOrder} — ${currentTarget.name})`
      );
      return;
    }

    setHintActive(false);
    setPendingPart(part);
  };

  const handleConfirmInstall = () => {
    if (!pendingPart) return;
    if (selectedOption === null) {
      setQuizFeedback({ ok: false, msg: ui.selectAnswerPrompt });
      return;
    }

    if (selectedOption !== pendingPart.correctIndex) {
      setMistakesCount((m) => m + 1);
      setQuizFeedback({
        ok: false,
        msg: `${ui.wrongOptionPrefix} ${pendingPart.checkExplanation}`,
      });
      return;
    }

    const updated = installedCount + 1;
    setInstalledCount(updated);
    setPendingPart(null);
    setSelectedOption(null);
    setQuizFeedback(null);
    setWrongOrderAlert(null);
    setHintActive(false);
  };

  // --- FAULT DOCTOR MODE HANDLERS ---
  const handleSelectFaultPart = (part: CarPartSpec) => {
    if (allFaultsRepaired) return;
    setFaultWrongAlert(null);
    setRepairFeedback(null);
    setRepairSelectedOpt(null);

    if (part.id !== activeFaultCase.targetPartId) {
      setFaultMistakes((m) => m + 1);
      setFaultWrongAlert(
        `${part.name}: ${ui.faultWrongGuess} (${activeFaultCase.wrongChoiceHintEn})`
      );
      return;
    }

    setFaultHintShown(false);
    setDiagnosedFaultPart(part);
  };

  const handleVerifyFaultRepair = () => {
    if (!diagnosedFaultPart) return;
    if (repairSelectedOpt === null) {
      setRepairFeedback({ ok: false, msg: ui.selectAnswerPrompt });
      return;
    }

    if (repairSelectedOpt !== activeFaultCase.repairCorrectIndex) {
      setFaultMistakes((m) => m + 1);
      setRepairFeedback({
        ok: false,
        msg: `${ui.wrongOptionPrefix} ${activeFaultCase.repairSummaryEn}`,
      });
      return;
    }

    const updated = repairedCaseIds.includes(activeFaultCase.id)
      ? repairedCaseIds
      : [...repairedCaseIds, activeFaultCase.id];
    setRepairedCaseIds(updated);
    setRepairFeedback({ ok: true, msg: activeFaultCase.repairSummaryEn });

    // Auto-advance if more cases remain after brief pause or let user click Next Case
    if (updated.length < FAULT_CASES.length) {
      const nextUnrepairedIdx = FAULT_CASES.findIndex((c) => !updated.includes(c.id));
      if (nextUnrepairedIdx !== -1) {
        setTimeout(() => {
          setFaultIndex(nextUnrepairedIdx);
          setDiagnosedFaultPart(null);
          setRepairSelectedOpt(null);
          setRepairFeedback(null);
          setFaultWrongAlert(null);
          setFaultHintShown(false);
        }, 1200);
      }
    }
  };

  const handleResetLab = () => {
    stopSpeech();
    if (workshopMode === "build") {
      setInstalledCount(0);
      setPendingPart(null);
      setSelectedOption(null);
      setQuizFeedback(null);
      setWrongOrderAlert(null);
      setHintActive(false);
      setMistakesCount(0);
      setIgnitionStarted(false);
      setStageFilter("all");
    } else {
      setFaultIndex(0);
      setRepairedCaseIds([]);
      setDiagnosedFaultPart(null);
      setRepairSelectedOpt(null);
      setRepairFeedback(null);
      setFaultWrongAlert(null);
      setFaultHintShown(false);
      setFaultMistakes(0);
      setStageFilter("all");
    }
  };

  return (
    <div className="space-y-6" dir={langMeta.rtl ? "rtl" : "ltr"}>
      {/* Global Language + Mode Switcher Bar (Option 1 + Option 3) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3 sm:p-4">
        {/* Workshop Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setWorkshopMode("build");
            }}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              workshopMode === "build"
                ? "bg-slate-950 text-amber-400 shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>{ui.modeBuildTab}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setWorkshopMode("fault_doctor");
            }}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              workshopMode === "fault_doctor"
                ? "bg-amber-500 text-slate-950 shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Stethoscope className="w-4 h-4" />
            <span>{ui.modeFaultTab}</span>
          </button>
        </div>

        {/* Option 1: 8-Language International Selector */}
        <div className="flex items-center gap-2 flex-wrap" dir="ltr">
          <Globe className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          <div className="flex items-center gap-1 flex-wrap bg-slate-100 p-1 rounded-xl border border-slate-200">
            {CAR_LAB_LANGUAGES.map((lang) => {
              const active = labLang === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setLabLang(lang.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
            {workshopMode === "build" ? ui.badgeBuild : ui.badgeFault}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950">
            {workshopMode === "build" ? ui.titleBuild : ui.titleFault}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            {workshopMode === "build" ? ui.subtitleBuild : ui.subtitleFault}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {workshopMode === "build" && nextExpectedPart && (
            <button
              type="button"
              onClick={() => {
                setHintActive(true);
                if (stageFilter !== "all" && stageFilter !== nextExpectedPart.stage) {
                  setStageFilter("all");
                }
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                hintActive
                  ? "bg-amber-500 text-slate-950 border-amber-600"
                  : "bg-white text-slate-800 border-slate-300 hover:bg-amber-50"
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{ui.hintBtn}</span>
            </button>
          )}

          {workshopMode === "fault_doctor" && !allFaultsRepaired && (
            <button
              type="button"
              onClick={() => {
                setFaultHintShown(true);
                setStageFilter("all");
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                faultHintShown
                  ? "bg-amber-500 text-slate-950 border-amber-600"
                  : "bg-white text-slate-800 border-slate-300 hover:bg-amber-50"
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{ui.hintBtn}</span>
            </button>
          )}

          {workshopMode === "build" && (
            <button
              type="button"
              onClick={() => setChallengeMode((v) => !v)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                challengeMode
                  ? "bg-slate-900 text-amber-400 border-slate-900"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{challengeMode ? ui.challengeBtn : ui.guidedBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleResetLab}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{ui.resetBtn}</span>
          </button>

          {onExitToLobby && (
            <button
              type="button"
              onClick={onExitToLobby}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
            >
              {ui.allTrainingsBtn}
            </button>
          )}
        </div>
      </div>

      {/* OPTION 5 CERTIFICATE REWARD (Shown cleanly when unlocked in either mode) */}
      {workshopMode === "build" && ignitionStarted && (
        <CarCertificateCard
          trackType="assembly"
          accuracyPercent={buildAccuracy}
          defaultLearnerName={defaultLearnerName}
        />
      )}

      {workshopMode === "fault_doctor" && allFaultsRepaired && (
        <CarCertificateCard
          trackType="fault_doctor"
          accuracyPercent={faultAccuracy}
          defaultLearnerName={defaultLearnerName}
        />
      )}

      {/* WORKSPACE BODY */}
      {workshopMode === "build" ? (
        <>
          {/* Progress Bar + 4 Factory Stages */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-bold text-slate-950">
                {ui.progressLabel}: {installedCount} / {CAR_PARTS.length} ({progressPercent}%)
              </span>
              <span>
                {ui.accuracyLabel}: {buildAccuracy}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
              {stageLabels.map((st) => {
                const stageParts = CAR_PARTS.filter((p) => p.stage === st.id);
                const doneInStage = stageParts.filter((p) => p.stepOrder <= installedCount).length;
                const stageCompleted = doneInStage === stageParts.length;
                const isCurrentStage = nextExpectedPart?.stage === st.id;

                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStageFilter((cur) => (cur === st.id ? "all" : st.id))}
                    className={`text-left px-3 py-2 rounded-xl border text-xs transition cursor-pointer ${
                      stageFilter === st.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : stageCompleted
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : isCurrentStage
                        ? "bg-amber-50 border-amber-300 text-slate-950"
                        : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-bold">
                      <span className="truncate">{st.label}</span>
                      <span>
                        {doneInStage}/{stageParts.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wrong-Order Warning */}
          {wrongOrderAlert && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{ui.sequenceTitle}</p>
                <p className="mt-0.5 text-amber-900">{wrongOrderAlert}</p>
              </div>
            </div>
          )}

          {/* Main Workshop Bay: 32-Layer Blueprint + HD Part Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Assembly Bay
                  </p>
                  <h3 className="text-sm font-bold text-slate-950">
                    {ignitionStarted
                      ? "100% Complete — 32/32 Verified"
                      : installedCount === CAR_PARTS.length
                      ? "32/32 Connected — Ready for Ignition"
                      : nextExpectedPart
                      ? `Step ${nextExpectedPart.stepOrder}/32: ${nextExpectedPart.name}`
                      : "Start Assembly"}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-slate-500 shrink-0">
                  {installedCount}/32
                </span>
              </div>

              {ignitionStarted ? (
                <div className="relative bg-slate-950">
                  <img
                    src={completeCarImg}
                    alt="Completed S.S AI A-to-Z Training Vehicle"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="p-5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-950">
                          32-Part Vehicle Build Complete · {buildAccuracy}%
                        </p>
                        <p className="text-xs text-slate-600">
                          {ui.certificateSectionTitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetLab}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      {ui.resetBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-6 bg-slate-950 text-white space-y-4">
                  <svg
                    viewBox="0 0 640 260"
                    className="w-full h-auto max-h-[250px] mx-auto"
                    role="img"
                    aria-label={`Interactive car assembly stage showing ${installedCount} of 32 parts installed`}
                  >
                    <line x1="20" y1="226" x2="620" y2="226" stroke="#334155" strokeWidth="2" />
                    <text x="24" y="246" fill="#94a3b8" fontSize="11" fontFamily="monospace">
                      A-TO-Z WORKSHOP BAY · {installedCount}/32 COMPONENTS INSTALLED
                    </text>
                    <path
                      d="M90 170 L110 132 L210 120 L275 82 L415 82 L495 122 L555 135 L562 172 Z"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                    {installedCount >= 1 && (
                      <g>
                        <rect x="118" y="168" width="406" height="12" rx="4" fill="#94a3b8" />
                        <path d="M150 168 L175 130 L270 86 L410 86 L485 132 L505 168" fill="none" stroke="#cbd5e1" strokeWidth="5" strokeLinejoin="round" />
                        <line x1="270" y1="86" x2="270" y2="168" stroke="#64748b" strokeWidth="3" />
                        <line x1="410" y1="86" x2="410" y2="168" stroke="#64748b" strokeWidth="3" />
                      </g>
                    )}
                    {installedCount >= 2 && <rect x="148" y="162" width="340" height="7" rx="2" fill="#475569" />}
                    {installedCount >= 3 && (
                      <g>
                        <rect x="88" y="156" width="28" height="16" rx="4" fill="#cbd5e1" />
                        <rect x="524" y="156" width="28" height="16" rx="4" fill="#cbd5e1" />
                      </g>
                    )}
                    {installedCount >= 4 && (
                      <g>
                        <line x1="185" y1="138" x2="175" y2="188" stroke="#f59e0b" strokeWidth="4" />
                        <line x1="465" y1="138" x2="465" y2="188" stroke="#f59e0b" strokeWidth="4" />
                      </g>
                    )}
                    {installedCount >= 5 && (
                      <g>
                        <rect x="166" y="136" width="60" height="28" rx="4" fill="#f59e0b" />
                        {installedCount >= 6 && <circle cx="222" cy="152" r="9" fill="#64748b" stroke="#cbd5e1" strokeWidth="2" />}
                        {installedCount >= 7 && <rect x="170" y="124" width="52" height="12" rx="3" fill="#e2e8f0" />}
                        {installedCount >= 8 && <rect x="160" y="128" width="7" height="32" rx="2" fill="#334155" />}
                        {installedCount >= 9 && (
                          <g>
                            <circle cx="152" cy="134" r="9" fill="#94a3b8" />
                            <circle cx="152" cy="134" r="4" fill="#ef4444" />
                          </g>
                        )}
                        {installedCount >= 10 && <rect x="172" y="164" width="46" height="8" rx="2" fill="#b45309" />}
                      </g>
                    )}
                    {installedCount >= 11 && (
                      <g>
                        <rect x="424" y="152" width="48" height="16" rx="4" fill="#0f766e" />
                        <line x1="226" y1="164" x2="424" y2="162" stroke="#14b8a6" strokeWidth="2" />
                      </g>
                    )}
                    {installedCount >= 12 && (
                      <g>
                        <circle cx="180" cy="122" r="2.5" fill="#fbbf24" />
                        <circle cx="192" cy="122" r="2.5" fill="#fbbf24" />
                        <circle cx="204" cy="122" r="2.5" fill="#fbbf24" />
                        <circle cx="216" cy="122" r="2.5" fill="#fbbf24" />
                      </g>
                    )}
                    {installedCount >= 13 && (
                      <g>
                        <rect x="126" y="132" width="18" height="36" rx="3" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="2" />
                        <line x1="144" y1="140" x2="166" y2="140" stroke="#0ea5e9" strokeWidth="2.5" />
                      </g>
                    )}
                    {installedCount >= 14 && (
                      <g>
                        <path d="M220 158 L280 176 L490 176 L526 172" fill="none" stroke="#94a3b8" strokeWidth="4" />
                        <rect x="330" y="171" width="30" height="10" rx="3" fill="#64748b" />
                        <rect x="478" y="169" width="38" height="12" rx="4" fill="#cbd5e1" />
                      </g>
                    )}
                    {installedCount >= 15 && <rect x="228" y="142" width="10" height="22" rx="2" fill="#dc2626" />}
                    {installedCount >= 16 && <polygon points="238,140 282,143 282,165 238,167" fill="#38bdf8" />}
                    {installedCount >= 17 && (
                      <g>
                        <line x1="282" y1="158" x2="465" y2="168" stroke="#38bdf8" strokeWidth="4.5" />
                        <circle cx="465" cy="168" r="8" fill="#0284c7" />
                      </g>
                    )}
                    {installedCount >= 18 && (
                      <g>
                        <circle cx="175" cy="192" r="18" fill="#cbd5e1" />
                        <rect x="184" y="182" width="7" height="14" rx="2" fill="#ef4444" />
                        <circle cx="465" cy="192" r="18" fill="#cbd5e1" />
                        <rect x="474" y="182" width="7" height="14" rx="2" fill="#ef4444" />
                      </g>
                    )}
                    {installedCount >= 19 && (
                      <g>
                        <circle cx="175" cy="192" r="32" fill="none" stroke="#1e293b" strokeWidth="12" />
                        <circle cx="175" cy="192" r="22" fill="none" stroke="#94a3b8" strokeWidth="2.5" />
                        <circle cx="465" cy="192" r="32" fill="none" stroke="#1e293b" strokeWidth="12" />
                        <circle cx="465" cy="192" r="22" fill="none" stroke="#94a3b8" strokeWidth="2.5" />
                      </g>
                    )}
                    {installedCount >= 20 && <line x1="175" y1="172" x2="256" y2="150" stroke="#e2e8f0" strokeWidth="3.5" />}
                    {installedCount >= 21 && <rect x="234" y="122" width="22" height="15" rx="2" fill="#22c55e" />}
                    {installedCount >= 22 && <circle cx="218" cy="158" r="6" fill="#cbd5e1" />}
                    {installedCount >= 23 && <rect x="200" y="162" width="20" height="7" rx="2" fill="#eab308" />}
                    {installedCount >= 24 && <path d="M245 124 L265 124 L274 134 L196 126" fill="none" stroke="#f97316" strokeWidth="2" />}
                    {installedCount >= 25 && <rect x="256" y="138" width="22" height="14" rx="2" fill="#06b6d4" />}
                    {installedCount >= 26 && (
                      <g>
                        <line x1="256" y1="146" x2="294" y2="118" stroke="#e2e8f0" strokeWidth="4" />
                        <ellipse cx="296" cy="116" rx="6" ry="15" transform="rotate(-30 296 116)" fill="none" stroke="#f8fafc" strokeWidth="3.5" />
                        <rect x="262" y="114" width="22" height="10" rx="2" fill="#0ea5e9" />
                      </g>
                    )}
                    {installedCount >= 27 && <circle cx="296" cy="116" r="4.5" fill="#f8fafc" />}
                    {installedCount >= 28 && (
                      <g>
                        <path d="M312 162 L322 120 L334 120 L328 158 L352 158 L352 166 L312 166 Z" fill="#334155" stroke="#f59e0b" strokeWidth="1.5" />
                        <path d="M388 162 L396 122 L408 122 L402 158 L424 158 L424 166 L388 166 Z" fill="#334155" stroke="#f59e0b" strokeWidth="1.5" />
                      </g>
                    )}
                    {installedCount >= 29 && (
                      <g>
                        <rect x="280" y="128" width="128" height="36" rx="4" fill="rgba(148,163,184,0.22)" stroke="#cbd5e1" strokeWidth="2" />
                        <ellipse cx="278" cy="126" rx="7" ry="4" fill="#cbd5e1" />
                      </g>
                    )}
                    {installedCount >= 30 && (
                      <polygon points="218,120 278,86 412,86 468,120" fill="rgba(56, 189, 248, 0.25)" stroke="#7dd3fc" strokeWidth="2" />
                    )}
                    {installedCount >= 31 && (
                      <g>
                        <polygon points="94,142 122,138 114,148 92,148" fill="#fbbf24" />
                        <polygon points="546,138 558,140 558,150 542,148" fill="#ef4444" />
                      </g>
                    )}
                    {installedCount >= 32 && (
                      <path
                        d="M88 172 L106 132 L212 118 L278 82 L416 82 L494 122 L554 134 L560 172 L505 172 A38 38 0 0 0 425 172 L215 172 A38 38 0 0 0 135 172 Z"
                        fill="rgba(226, 232, 240, 0.2)"
                        stroke="#f8fafc"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                    )}
                  </svg>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 border-t border-slate-800 pt-3">
                    <span>
                      {installedCount === 0
                        ? `Step 1: ${CAR_PARTS[0].name}`
                        : installedCount < CAR_PARTS.length
                        ? `#${installedCount} ${CAR_PARTS[installedCount - 1].name} · ${ui.nextNeededLabel}: #${installedCount + 1}`
                        : "32/32 Verified!"}
                    </span>
                    {installedCount === CAR_PARTS.length && (
                      <button
                        type="button"
                        onClick={() => setIgnitionStarted(true)}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{ui.startIgnitionBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Right: Active Part Inspector & Verification Check */}
            <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 overflow-hidden">
              {pendingPart ? (
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        Step {pendingPart.stepOrder} / 32 · {pendingPart.systemTag}
                      </p>
                      <h3 className="text-base font-bold text-slate-950">{pendingPart.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGuide(getLocalizedRole(pendingPart))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 flex items-center gap-1 cursor-pointer"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? ui.stopBtn : ui.listenBtn}</span>
                    </button>
                  </div>

                  <img
                    src={pendingPart.image}
                    alt={pendingPart.name}
                    className="w-full aspect-4/3 object-cover rounded-xl border border-slate-200 bg-slate-50"
                  />

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {getLocalizedRole(pendingPart)}
                  </p>

                  <div className="space-y-2.5 pt-3 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-950">
                      {ui.quickCheckLabel}: {pendingPart.checkQuestion}
                    </p>
                    <div className="space-y-2">
                      {pendingPart.checkOptions.map((opt, idx) => {
                        const picked = selectedOption === idx;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setSelectedOption(idx);
                              setQuizFeedback(null);
                            }}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                              picked
                                ? "border-slate-950 bg-amber-50 font-semibold text-slate-950"
                                : "border-slate-200 bg-slate-50 hover:border-slate-400 text-slate-800"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {quizFeedback && (
                      <p className={`text-xs font-medium ${quizFeedback.ok ? "text-emerald-700" : "text-red-700"}`}>
                        {quizFeedback.msg}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleConfirmInstall}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Wrench className="w-4 h-4" />
                      <span>
                        {ui.verifyBoltBtn} #{pendingPart.stepOrder}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        HD Part Reference
                      </p>
                      <h3 className="text-base font-bold text-slate-950">
                        {installedCount === CAR_PARTS.length ? "Completed Vehicle" : activeVisualPart.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGuide(getLocalizedRole(activeVisualPart))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 flex items-center gap-1 cursor-pointer"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? ui.stopBtn : ui.listenBtn}</span>
                    </button>
                  </div>

                  <img
                    src={installedCount === CAR_PARTS.length ? completeCarImg : activeVisualPart.image}
                    alt={activeVisualPart.name}
                    className="w-full aspect-4/3 object-cover rounded-xl border border-slate-200 bg-slate-50"
                  />

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {installedCount === CAR_PARTS.length
                      ? ui.certificateSectionTitle
                      : `${getLocalizedRole(activeVisualPart)} (${ui.nextNeededLabel}: #${installedCount + 1} ${nextExpectedPart?.name})`}
                  </p>

                  <div className="flex items-center gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>32 HD WebP visuals (640×480 px) · ~0.74 MB total</span>
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      ) : (
        /* OPTION 3: MECHANIC FAULT DOCTOR MODE (12 Real ASE/IMI Breakdowns) */
        <div className="space-y-5">
          {/* Repair Progress */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-bold text-slate-950">
                Repairs Completed: {repairedCaseIds.length} / {FAULT_CASES.length} ({faultProgressPercent}%)
              </span>
              <span>
                {ui.accuracyLabel}: {faultAccuracy}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${faultProgressPercent}%` }}
              />
            </div>

            {/* Quick 1–12 Case Switcher Dots */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {FAULT_CASES.map((c, idx) => {
                const isFixed = repairedCaseIds.includes(c.id);
                const isCurrent = idx === faultIndex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setFaultIndex(idx);
                      setDiagnosedFaultPart(null);
                      setRepairSelectedOpt(null);
                      setRepairFeedback(null);
                      setFaultWrongAlert(null);
                      setFaultHintShown(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      isCurrent
                        ? "bg-slate-950 text-amber-400 border-slate-950"
                        : isFixed
                        ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    #{c.caseNumber} {isFixed ? "✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          {faultWrongAlert && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{ui.faultTicketTitle}</p>
                <p className="mt-0.5 text-amber-900">{faultWrongAlert}</p>
              </div>
            </div>
          )}

          {/* Job Ticket + Repair Verification Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-2xl bg-slate-950 text-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    {ui.faultTicketTitle} · Case #{activeFaultCase.caseNumber} of {FAULT_CASES.length}
                  </p>
                  <h3 className="font-serif text-xl font-bold text-white mt-0.5">
                    {activeFaultCase.title}
                  </h3>
                </div>
                {repairedCaseIds.includes(activeFaultCase.id) && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold shrink-0">
                    {ui.faultFixedBadge}
                  </span>
                )}
              </div>

              <div className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  {ui.faultTelemetryLabel}
                </p>
                <p className="text-xs sm:text-sm font-mono text-emerald-300">
                  {activeFaultCase.telemetryClue}
                </p>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">
                {isSouthAsianHint ? activeFaultCase.symptomHinglish : activeFaultCase.symptomEn}
              </p>

              {faultHintShown && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200">
                  <strong>Hint:</strong> {activeFaultCase.symptomHintEn}
                </div>
              )}

              <p className="text-xs text-slate-400 pt-2 border-t border-slate-800">
                {allFaultsRepaired ? ui.faultCompleteDesc : ui.faultSelectPrompt}
              </p>
            </section>

            {/* Right Diagnosis & Repair Verification Box */}
            <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              {allFaultsRepaired ? (
                <div className="space-y-3 text-center py-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                    <Award className="w-6 h-6" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-slate-950">
                    {ui.faultCompleteTitle}
                  </h3>
                  <p className="text-xs text-slate-600">{ui.faultCompleteDesc}</p>
                  <button
                    type="button"
                    onClick={handleResetLab}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {ui.resetBtn}
                  </button>
                </div>
              ) : diagnosedFaultPart ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Correct Fault Pinpointed!
                    </p>
                    <h3 className="text-base font-bold text-slate-950">
                      {diagnosedFaultPart.name}
                    </h3>
                  </div>

                  <img
                    src={diagnosedFaultPart.image}
                    alt={diagnosedFaultPart.name}
                    className="w-full aspect-4/3 object-cover rounded-xl border border-slate-200 bg-slate-50"
                  />

                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-950">
                      {ui.faultRepairStepTitle}: {activeFaultCase.repairQuestion}
                    </p>
                    <div className="space-y-2">
                      {activeFaultCase.repairOptions.map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setRepairSelectedOpt(idx);
                            setRepairFeedback(null);
                          }}
                          className={`w-full text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                            repairSelectedOpt === idx
                              ? "border-slate-950 bg-amber-50 font-semibold text-slate-950"
                              : "border-slate-200 bg-slate-50 hover:border-slate-400 text-slate-800"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>

                    {repairFeedback && (
                      <p className={`text-xs font-medium ${repairFeedback.ok ? "text-emerald-700" : "text-red-700"}`}>
                        {repairFeedback.msg}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleVerifyFaultRepair}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Wrench className="w-4 h-4" />
                      <span>{ui.faultVerifyRepairBtn}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 py-4 text-center">
                  <Stethoscope className="w-10 h-10 text-amber-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-950">
                    Case #{activeFaultCase.caseNumber}: Inspect Symptom
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {ui.faultSelectPrompt}
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Shared 32-Part HD Interactive Tray (Reused cleanly in both Build Mode and Fault Doctor Mode!) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-950">
            All 32 Car Parts A-to-Z Bay
          </h3>
          <div className="flex items-center gap-2 text-xs">
            {stageFilter !== "all" && (
              <button
                type="button"
                onClick={() => setStageFilter("all")}
                className="text-amber-700 hover:underline font-semibold cursor-pointer"
              >
                {ui.showAllPartsBtn}
              </button>
            )}
            <span className="text-slate-500">
              {workshopMode === "build" ? ui.tapToFitHint : ui.tapToDiagnoseHint}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {orderedTray.map((part) => {
            const isBuildFitted = workshopMode === "build" && part.stepOrder <= installedCount;
            const isActivePending =
              (workshopMode === "build" && pendingPart?.id === part.id) ||
              (workshopMode === "fault_doctor" && diagnosedFaultPart?.id === part.id);
            const isBuildHinted =
              workshopMode === "build" && hintActive && part.stepOrder === installedCount + 1;
            const isFaultHinted =
              workshopMode === "fault_doctor" &&
              faultHintShown &&
              part.id === activeFaultCase.targetPartId;

            return (
              <button
                key={part.id}
                type="button"
                onClick={() =>
                  workshopMode === "build" ? handleSelectBuildPart(part) : handleSelectFaultPart(part)
                }
                className={`text-left rounded-2xl border overflow-hidden transition flex flex-col cursor-pointer ${
                  isBuildFitted
                    ? "bg-emerald-50/60 border-emerald-300 opacity-85"
                    : isActivePending || isBuildHinted || isFaultHinted
                    ? "bg-white border-amber-500 ring-2 ring-amber-400 shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-400"
                }`}
              >
                <div className="relative w-full aspect-4/3 bg-slate-100 overflow-hidden">
                  <img
                    src={part.image}
                    alt={part.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  {isBuildFitted && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-0.5">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>#{part.stepOrder}</span>
                    </span>
                  )}
                  {(isBuildHinted || isFaultHinted) && !isBuildFitted && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold">
                      Match!
                    </span>
                  )}
                </div>

                <div className="p-2.5 space-y-0.5">
                  <p className="text-[10px] text-slate-500 font-medium truncate">
                    {workshopMode === "fault_doctor" || (challengeMode && !isBuildFitted)
                      ? part.systemTag
                      : `Step ${part.stepOrder} · ${part.systemTag}`}
                  </p>
                  <p className="text-xs font-bold text-slate-950 leading-snug line-clamp-2">
                    {part.name}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default CarAssemblyLab;
