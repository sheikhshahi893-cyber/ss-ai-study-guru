import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  Globe,
  HeartPulse,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Stethoscope,
  Volume2,
  VolumeX,
} from "lucide-react";

import { CarCertificateCard } from "./CarCertificateCard";
import {
  CAR_LAB_LANGUAGES,
  CarLabLangId,
  detectDefaultCarLabLang,
} from "../data/carLabData";
import {
  MEDICAL_MODULES,
  MEDICAL_UI_STRINGS,
  MedicalModuleSpec,
  MedicalStageId,
  SHUFFLED_MED_24_ORDER,
  WARD_CASES,
  medHeroImg,
} from "../data/medicalLabData";

interface MedicalTrainingLabProps {
  coachLang?: string;
  defaultLearnerName?: string;
  onExitToLobby?: () => void;
}

type MedicalMode = "anatomy" | "ward";

export const MedicalTrainingLab: React.FC<MedicalTrainingLabProps> = ({
  coachLang,
  defaultLearnerName = "",
  onExitToLobby,
}) => {
  const [labLang, setLabLang] = useState<CarLabLangId>(() => detectDefaultCarLabLang(coachLang));
  const langMeta = useMemo(
    () => CAR_LAB_LANGUAGES.find((l) => l.id === labLang) || CAR_LAB_LANGUAGES[0],
    [labLang]
  );
  const ui = MEDICAL_UI_STRINGS[labLang];
  const isSouthAsianHint = labLang === "hinglish" || labLang === "urdu" || labLang === "hindi";

  const [mode, setMode] = useState<MedicalMode>("anatomy");

  // Mode 1: Body A-Z Anatomy Curriculum (24 Modules)
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [challengeMode, setChallengeMode] = useState<boolean>(true);
  const [stageFilter, setStageFilter] = useState<"all" | MedicalStageId>("all");
  const [pendingModule, setPendingModule] = useState<MedicalModuleSpec | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [vivaFeedback, setVivaFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [wrongOrderAlert, setWrongOrderAlert] = useState<string | null>(null);
  const [hintActive, setHintActive] = useState<boolean>(false);
  const [mistakesCount, setMistakesCount] = useState<number>(0);
  const [heroRevealed, setHeroRevealed] = useState<boolean>(false);

  // Mode 2: Clinical Patient Ward Rounds (12 Cases)
  const [wardIndex, setWardIndex] = useState<number>(0);
  const [clearedCaseIds, setClearedCaseIds] = useState<string[]>([]);
  const [matchedModule, setMatchedModule] = useState<MedicalModuleSpec | null>(null);
  const [wardSelectedOpt, setWardSelectedOpt] = useState<number | null>(null);
  const [wardFeedback, setWardFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [wardWrongAlert, setWardWrongAlert] = useState<string | null>(null);
  const [wardHintShown, setWardHintShown] = useState<boolean>(false);
  const [wardMistakes, setWardMistakes] = useState<number>(0);

  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const stageLabels: Array<{ id: MedicalStageId; label: string }> = useMemo(
    () => [
      { id: "neuro_sensory", label: ui.stage1Label },
      { id: "cardio_resp", label: ui.stage2Label },
      { id: "digestive_renal", label: ui.stage3Label },
      { id: "musculo_clinical", label: ui.stage4Label },
    ],
    [ui]
  );

  const orderedTray = useMemo(() => {
    const base =
      mode === "ward" || challengeMode
        ? SHUFFLED_MED_24_ORDER.map((idx) => MEDICAL_MODULES[idx])
        : MEDICAL_MODULES;
    if (stageFilter === "all") return base;
    return base.filter((m) => m.stage === stageFilter);
  }, [mode, challengeMode, stageFilter]);

  const progressPercent = Math.round((completedCount / MEDICAL_MODULES.length) * 100);
  const nextExpectedModule = completedCount < MEDICAL_MODULES.length ? MEDICAL_MODULES[completedCount] : null;
  const activeVisualModule =
    pendingModule || (completedCount > 0 ? MEDICAL_MODULES[completedCount - 1] : MEDICAL_MODULES[0]);

  const activeWardCase = WARD_CASES[wardIndex] || WARD_CASES[0];
  const allWardCasesCleared = clearedCaseIds.length === WARD_CASES.length;
  const wardProgressPercent = Math.round((clearedCaseIds.length / WARD_CASES.length) * 100);
  const anatomyAccuracy = Math.max(40, Math.round(100 - mistakesCount * 4));
  const wardAccuracy = Math.max(40, Math.round(100 - wardMistakes * 5));

  const getLocalizedRole = (mod: MedicalModuleSpec): string => {
    switch (labLang) {
      case "arabic":
        return mod.roleAr;
      case "spanish":
        return mod.roleEs;
      case "german":
        return mod.roleDe;
      case "french":
        return mod.roleFr;
      case "urdu":
        return mod.roleUrdu;
      case "hindi":
        return mod.roleHindi;
      case "hinglish":
        return mod.roleHinglish;
      case "english":
      default:
        return mod.roleEn;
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

  // --- ANATOMY BUILDER HANDLERS ---
  const handleSelectAnatomyModule = (mod: MedicalModuleSpec) => {
    setWrongOrderAlert(null);
    setVivaFeedback(null);
    setSelectedOption(null);

    if (mod.stepOrder <= completedCount) {
      setPendingModule(null);
      return;
    }

    if (mod.stepOrder !== completedCount + 1) {
      setMistakesCount((m) => m + 1);
      const target = MEDICAL_MODULES[completedCount];
      const hintBody = isSouthAsianHint ? mod.wrongOrderHintHinglish : mod.wrongOrderHintEn;
      setWrongOrderAlert(
        `${mod.name} (Step ${mod.stepOrder}) ${ui.wrongStepPrefix} ${hintBody} (${ui.nextNeededLabel}: Step ${target.stepOrder} — ${target.name})`
      );
      return;
    }

    setHintActive(false);
    setPendingModule(mod);
  };

  const handleConfirmViva = () => {
    if (!pendingModule) return;
    if (selectedOption === null) {
      setVivaFeedback({ ok: false, msg: ui.selectAnswerPrompt });
      return;
    }

    if (selectedOption !== pendingModule.correctIndex) {
      setMistakesCount((m) => m + 1);
      setVivaFeedback({
        ok: false,
        msg: `${ui.wrongOptionPrefix} ${pendingModule.checkExplanation}`,
      });
      return;
    }

    setCompletedCount((c) => c + 1);
    setPendingModule(null);
    setSelectedOption(null);
    setVivaFeedback(null);
    setWrongOrderAlert(null);
    setHintActive(false);
  };

  // --- CLINICAL WARD ROUNDS HANDLERS ---
  const handleSelectWardModule = (mod: MedicalModuleSpec) => {
    if (allWardCasesCleared) return;
    setWardWrongAlert(null);
    setWardFeedback(null);
    setWardSelectedOpt(null);

    if (mod.id !== activeWardCase.targetModuleId) {
      setWardMistakes((m) => m + 1);
      setWardWrongAlert(
        `${mod.name}: ${ui.wardWrongGuess} (${activeWardCase.wrongChoiceHintEn})`
      );
      return;
    }

    setWardHintShown(false);
    setMatchedModule(mod);
  };

  const handleConfirmWardCase = () => {
    if (!matchedModule) return;
    if (wardSelectedOpt === null) {
      setWardFeedback({ ok: false, msg: ui.selectAnswerPrompt });
      return;
    }

    if (wardSelectedOpt !== activeWardCase.managementCorrectIndex) {
      setWardMistakes((m) => m + 1);
      setWardFeedback({
        ok: false,
        msg: `${ui.wrongOptionPrefix} ${activeWardCase.summaryPearlEn}`,
      });
      return;
    }

    const updated = clearedCaseIds.includes(activeWardCase.id)
      ? clearedCaseIds
      : [...clearedCaseIds, activeWardCase.id];
    setClearedCaseIds(updated);
    setWardFeedback({ ok: true, msg: activeWardCase.summaryPearlEn });

    if (updated.length < WARD_CASES.length) {
      const nextIdx = WARD_CASES.findIndex((c) => !updated.includes(c.id));
      if (nextIdx !== -1) {
        setTimeout(() => {
          setWardIndex(nextIdx);
          setMatchedModule(null);
          setWardSelectedOpt(null);
          setWardFeedback(null);
          setWardWrongAlert(null);
          setWardHintShown(false);
        }, 1200);
      }
    }
  };

  const handleResetLab = () => {
    stopSpeech();
    if (mode === "anatomy") {
      setCompletedCount(0);
      setPendingModule(null);
      setSelectedOption(null);
      setVivaFeedback(null);
      setWrongOrderAlert(null);
      setHintActive(false);
      setMistakesCount(0);
      setHeroRevealed(false);
      setStageFilter("all");
    } else {
      setWardIndex(0);
      setClearedCaseIds([]);
      setMatchedModule(null);
      setWardSelectedOpt(null);
      setWardFeedback(null);
      setWardWrongAlert(null);
      setWardHintShown(false);
      setWardMistakes(0);
      setStageFilter("all");
    }
  };

  return (
    <div className="space-y-6" dir={langMeta.rtl ? "rtl" : "ltr"}>
      {/* Educational Safety Disclaimer Banner (Play Store Compliant) */}
      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-950 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <p className="font-medium leading-relaxed">{ui.disclaimerBanner}</p>
      </div>

      {/* Mode Switcher + 8 Global Languages Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setMode("anatomy");
            }}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              mode === "anatomy"
                ? "bg-slate-950 text-amber-400 shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <HeartPulse className="w-4 h-4" />
            <span>{ui.modeAnatomyTab}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setMode("ward");
            }}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
              mode === "ward"
                ? "bg-amber-500 text-slate-950 shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Stethoscope className="w-4 h-4" />
            <span>{ui.modeWardTab}</span>
          </button>
        </div>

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
            {mode === "anatomy" ? ui.badgeAnatomy : ui.badgeWard}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950">
            {mode === "anatomy" ? ui.titleAnatomy : ui.titleWard}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            {mode === "anatomy" ? ui.subtitleAnatomy : ui.subtitleWard}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {mode === "anatomy" && nextExpectedModule && (
            <button
              type="button"
              onClick={() => {
                setHintActive(true);
                if (stageFilter !== "all" && stageFilter !== nextExpectedModule.stage) {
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

          {mode === "ward" && !allWardCasesCleared && (
            <button
              type="button"
              onClick={() => {
                setWardHintShown(true);
                setStageFilter("all");
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                wardHintShown
                  ? "bg-amber-500 text-slate-950 border-amber-600"
                  : "bg-white text-slate-800 border-slate-300 hover:bg-amber-50"
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{ui.hintBtn}</span>
            </button>
          )}

          {mode === "anatomy" && (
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

      {/* Downloadable Official Medical Certificates when earned */}
      {mode === "anatomy" && heroRevealed && (
        <CarCertificateCard
          trackType="medical_anatomy"
          accuracyPercent={anatomyAccuracy}
          defaultLearnerName={defaultLearnerName}
        />
      )}

      {mode === "ward" && allWardCasesCleared && (
        <CarCertificateCard
          trackType="medical_ward"
          accuracyPercent={wardAccuracy}
          defaultLearnerName={defaultLearnerName}
        />
      )}

      {/* MAIN SIMULATION WORKSPACE */}
      {mode === "anatomy" ? (
        <>
          {/* Progress Bar + 4 Medical System Filters */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-bold text-slate-950">
                {ui.progressLabel}: {completedCount} / {MEDICAL_MODULES.length} ({progressPercent}%)
              </span>
              <span>
                {ui.accuracyLabel}: {anatomyAccuracy}%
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
                const mods = MEDICAL_MODULES.filter((m) => m.stage === st.id);
                const doneInStage = mods.filter((m) => m.stepOrder <= completedCount).length;
                const stageCompleted = doneInStage === mods.length;
                const isCurrentStage = nextExpectedModule?.stage === st.id;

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
                        {doneInStage}/{mods.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {wrongOrderAlert && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{ui.sequenceTitle}</p>
                <p className="mt-0.5 text-amber-900">{wrongOrderAlert}</p>
              </div>
            </div>
          )}

          {/* Progressive Human Anatomy Stage + HD Organ Reference */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Anatomical Simulation Bay
                  </p>
                  <h3 className="text-sm font-bold text-slate-950">
                    {heroRevealed
                      ? "100% Complete — Full 24-System Anatomy & Clinical Lab"
                      : completedCount === MEDICAL_MODULES.length
                      ? "All 24 Modules Verified — Reveal Illuminated Lab"
                      : nextExpectedModule
                      ? `Module ${nextExpectedModule.stepOrder}/24: ${nextExpectedModule.name}`
                      : "Start Medical Study"}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-slate-500 shrink-0">
                  {completedCount}/24
                </span>
              </div>

              {heroRevealed ? (
                <div className="relative bg-slate-950">
                  <img
                    src={medHeroImg}
                    alt="Illuminated Medical Anatomy Simulation Hall"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="p-5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-950">
                          24-Module Anatomy Complete · {anatomyAccuracy}%
                        </p>
                        <p className="text-xs text-slate-600">{ui.certificateUnlocked}</p>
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
                  {/* Progressive 24-Step Anatomical Silhouette Diagram */}
                  <svg
                    viewBox="0 0 640 270"
                    className="w-full h-auto max-h-[255px] mx-auto"
                    role="img"
                    aria-label={`Human anatomy progress showing ${completedCount} of 24 medical modules completed`}
                  >
                    {/* Clinical ECG Grid Footer */}
                    <line x1="20" y1="242" x2="620" y2="242" stroke="#1e293b" strokeWidth="1.5" />
                    <text x="24" y="259" fill="#94a3b8" fontSize="11" fontFamily="monospace">
                      ANATOMY &amp; CLINICAL LAB · {completedCount}/24 MODULES MASTERED
                    </text>

                    {/* Human Torso & Head Blueprint Silhouette */}
                    <g opacity="0.35">
                      <circle cx="320" cy="42" r="24" fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="4 3" />
                      <path
                        d="M275 74 L365 74 L388 158 L374 226 L266 226 L252 158 Z"
                        fill="none"
                        stroke="#64748b"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    </g>

                    {/* Step 1: Brain */}
                    {completedCount >= 1 && <ellipse cx="320" cy="37" rx="16" ry="12" fill="#f59e0b" />}
                    {/* Step 2: Spine */}
                    {completedCount >= 2 && <line x1="320" y1="54" x2="320" y2="212" stroke="#e2e8f0" strokeWidth="5" strokeDasharray="5 3" />}
                    {/* Step 3–4: Eyes & Inner Ear */}
                    {completedCount >= 3 && (
                      <g>
                        <circle cx="312" cy="43" r="3" fill="#38bdf8" />
                        <circle cx="328" cy="43" r="3" fill="#38bdf8" />
                      </g>
                    )}
                    {completedCount >= 4 && (
                      <g>
                        <circle cx="294" cy="42" r="3" fill="#fbbf24" />
                        <circle cx="346" cy="42" r="3" fill="#fbbf24" />
                      </g>
                    )}

                    {/* Step 19: Ribs / Skeleton */}
                    {completedCount >= 19 && (
                      <g stroke="#cbd5e1" strokeWidth="2" fill="none" opacity="0.6">
                        <ellipse cx="320" cy="108" rx="44" ry="26" />
                        <line x1="276" y1="98" x2="364" y2="98" />
                        <line x1="274" y1="112" x2="366" y2="112" />
                      </g>
                    )}

                    {/* Step 6: Arteries & Veins */}
                    {completedCount >= 6 && (
                      <g strokeWidth="2" fill="none">
                        <path d="M320 96 L265 135 M320 96 L375 135 M320 120 L300 220" stroke="#ef4444" />
                        <path d="M326 96 L272 138 M326 96 L382 138 M326 120 L340 220" stroke="#3b82f6" />
                      </g>
                    )}

                    {/* Step 9–10: Trachea & Lungs */}
                    {completedCount >= 9 && <rect x="316" y="64" width="8" height="32" rx="2" fill="#e2e8f0" />}
                    {completedCount >= 10 && (
                      <g opacity="0.88">
                        <ellipse cx="294" cy="106" rx="18" ry="24" fill="#fb7185" />
                        <ellipse cx="346" cy="106" rx="18" ry="24" fill="#fb7185" />
                      </g>
                    )}

                    {/* Step 5: 4-Chamber Heart */}
                    {completedCount >= 5 && (
                      <path
                        d="M320 116 C306 100 304 86 318 86 C324 86 326 92 326 92 C326 92 328 86 334 86 C348 86 346 100 320 116 Z"
                        fill="#dc2626"
                        stroke="#fecaca"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Step 18: Thyroid */}
                    {completedCount >= 18 && <ellipse cx="320" cy="70" rx="10" ry="4.5" fill="#f472b6" />}

                    {/* Step 12–15: Stomach, Liver, Pancreas, Intestines */}
                    {completedCount >= 13 && <polygon points="282,132 322,130 308,154 282,148" fill="#b45309" />}
                    {completedCount >= 12 && <ellipse cx="340" cy="144" rx="14" ry="10" fill="#fb923c" />}
                    {completedCount >= 14 && <rect x="310" y="152" width="24" height="6" rx="3" fill="#fde047" />}
                    {completedCount >= 15 && <rect x="294" y="162" width="52" height="32" rx="8" fill="#fdba74" opacity="0.9" />}

                    {/* Step 16–17: Kidneys & Bladder */}
                    {completedCount >= 16 && (
                      <g>
                        <ellipse cx="296" cy="156" rx="7" ry="11" fill="#991b1b" />
                        <ellipse cx="344" cy="156" rx="7" ry="11" fill="#991b1b" />
                      </g>
                    )}
                    {completedCount >= 17 && <circle cx="320" cy="206" r="9" fill="#facc15" />}

                    {/* Step 21: Spleen & Lymph */}
                    {completedCount >= 21 && <circle cx="358" cy="140" r="6.5" fill="#9333ea" />}

                    {/* Step 7 & 20: Blood & Muscle Markers */}
                    {completedCount >= 7 && <circle cx="145" cy="115" r="24" fill="#7f1d1d" stroke="#ef4444" strokeWidth="2" />}
                    {completedCount >= 7 && (
                      <text x="145" y="119" textAnchor="middle" fill="#fecaca" fontSize="10" fontWeight="bold">
                        RBC / Hb
                      </text>
                    )}
                    {completedCount >= 20 && (
                      <rect x="256" y="96" width="10" height="58" rx="4" fill="#dc2626" opacity="0.7" />
                    )}

                    {/* Step 8, 11, 22–24: Bedside Doctor Vitals Screen on Right */}
                    {completedCount >= 8 && (
                      <g>
                        <rect x="440" y="64" width="160" height="110" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="2" />
                        <polyline
                          points="454,104 475,104 483,82 492,120 500,104 530,104 538,82 547,120 555,104 585,104"
                          fill="none"
                          stroke="#22c55e"
                          strokeWidth="2.5"
                        />
                        <text x="454" y="84" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                          ECG MONITOR · HR 74
                        </text>
                        {completedCount >= 11 && (
                          <text x="454" y="140" fill="#38bdf8" fontSize="10" fontFamily="monospace">
                            SpO2: 99% ROOM AIR
                          </text>
                        )}
                        {completedCount >= 22 && (
                          <text x="454" y="156" fill="#fbbf24" fontSize="10" fontFamily="monospace">
                            BP: 118/78 mmHg
                          </text>
                        )}
                        {completedCount >= 23 && (
                          <text x="454" y="170" fill="#34d399" fontSize="9" fontFamily="monospace">
                            GLU: 88 mg/dL · IV OK
                          </text>
                        )}
                      </g>
                    )}

                    {completedCount >= 24 && (
                      <g>
                        <rect x="440" y="186" width="160" height="34" rx="8" fill="#f59e0b" />
                        <text x="520" y="207" textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="bold">
                          AED &amp; ACLS READY
                        </text>
                      </g>
                    )}
                  </svg>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 border-t border-slate-800 pt-3">
                    <span>
                      {completedCount === 0
                        ? `Module 1: ${MEDICAL_MODULES[0].name}`
                        : completedCount < MEDICAL_MODULES.length
                        ? `#${completedCount} ${MEDICAL_MODULES[completedCount - 1].name} · ${ui.nextNeededLabel}: #${completedCount + 1}`
                        : "24/24 Complete!"}
                    </span>
                    {completedCount === MEDICAL_MODULES.length && (
                      <button
                        type="button"
                        onClick={() => setHeroRevealed(true)}
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{ui.revealCompleteBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Right Inspector & MBBS/USMLE Viva Check */}
            <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 overflow-hidden">
              {pendingModule ? (
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        Module {pendingModule.stepOrder} / 24 · {pendingModule.systemTag}
                      </p>
                      <h3 className="text-base font-bold text-slate-950">{pendingModule.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGuide(getLocalizedRole(pendingModule))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 flex items-center gap-1 cursor-pointer"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? ui.stopBtn : ui.listenBtn}</span>
                    </button>
                  </div>

                  <img
                    src={pendingModule.image}
                    alt={pendingModule.name}
                    className="w-full aspect-4/3 object-cover rounded-xl border border-slate-200 bg-slate-50"
                  />

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {getLocalizedRole(pendingModule)}
                  </p>

                  <p className="text-[11px] px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 font-medium">
                    <strong>Clinical Pearl:</strong> {pendingModule.clinicalPearl}
                  </p>

                  <div className="space-y-2.5 pt-3 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-950">
                      {ui.quickVivaLabel}: {pendingModule.checkQuestion}
                    </p>
                    <div className="space-y-2">
                      {pendingModule.checkOptions.map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setSelectedOption(idx);
                            setVivaFeedback(null);
                          }}
                          className={`w-full text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                            selectedOption === idx
                              ? "border-slate-950 bg-amber-50 font-semibold text-slate-950"
                              : "border-slate-200 bg-slate-50 hover:border-slate-400 text-slate-800"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>

                    {vivaFeedback && (
                      <p className={`text-xs font-medium ${vivaFeedback.ok ? "text-emerald-700" : "text-red-700"}`}>
                        {vivaFeedback.msg}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleConfirmViva}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <HeartPulse className="w-4 h-4" />
                      <span>
                        {ui.verifyStudyBtn} #{pendingModule.stepOrder}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        Anatomy Reference
                      </p>
                      <h3 className="text-base font-bold text-slate-950">
                        {completedCount === MEDICAL_MODULES.length
                          ? "24-System Medical Curriculum"
                          : activeVisualModule.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGuide(getLocalizedRole(activeVisualModule))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 flex items-center gap-1 cursor-pointer"
                    >
                      {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? ui.stopBtn : ui.listenBtn}</span>
                    </button>
                  </div>

                  <img
                    src={completedCount === MEDICAL_MODULES.length ? medHeroImg : activeVisualModule.image}
                    alt={activeVisualModule.name}
                    className="w-full aspect-4/3 object-cover rounded-xl border border-slate-200 bg-slate-50"
                  />

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {completedCount === MEDICAL_MODULES.length
                      ? ui.certificateUnlocked
                      : `${getLocalizedRole(activeVisualModule)} (${ui.nextNeededLabel}: #${completedCount + 1} ${nextExpectedModule?.name})`}
                  </p>

                  <p className="text-[11px] px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                    <strong>Clinical Pearl:</strong> {activeVisualModule.clinicalPearl}
                  </p>
                </div>
              )}
            </section>
          </div>
        </>
      ) : (
        /* MODE 2: CLINICAL PATIENT WARD ROUNDS (12 Simulated Exam Cases) */
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-bold text-slate-950">
                Cases Solved: {clearedCaseIds.length} / {WARD_CASES.length} ({wardProgressPercent}%)
              </span>
              <span>
                {ui.accuracyLabel}: {wardAccuracy}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${wardProgressPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {WARD_CASES.map((c, idx) => {
                const done = clearedCaseIds.includes(c.id);
                const cur = idx === wardIndex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setWardIndex(idx);
                      setMatchedModule(null);
                      setWardSelectedOpt(null);
                      setWardFeedback(null);
                      setWardWrongAlert(null);
                      setWardHintShown(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      cur
                        ? "bg-slate-950 text-amber-400 border-slate-950"
                        : done
                        ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    Case {c.caseNumber} {done ? "✓" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          {wardWrongAlert && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{ui.wardChartTitle}</p>
                <p className="mt-0.5 text-amber-900">{wardWrongAlert}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Hospital Patient Chart */}
            <section className="lg:col-span-7 rounded-2xl bg-slate-950 text-white p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    {ui.wardChartTitle} · #{activeWardCase.caseNumber} of {WARD_CASES.length}
                  </p>
                  <h3 className="font-serif text-xl font-bold text-white mt-0.5">
                    {activeWardCase.title}
                  </h3>
                </div>
                {clearedCaseIds.includes(activeWardCase.id) && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold shrink-0">
                    {ui.wardFixedBadge}
                  </span>
                )}
              </div>

              <div className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  {ui.wardVitalsLabel}
                </p>
                <p className="text-xs sm:text-sm font-mono text-emerald-300">
                  {activeWardCase.vitalsLine}
                </p>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">
                {isSouthAsianHint ? activeWardCase.symptomHinglish : activeWardCase.symptomEn}
              </p>

              {wardHintShown && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200">
                  <strong>Hint:</strong> {activeWardCase.hintEn}
                </div>
              )}

              <p className="text-xs text-slate-400 pt-2 border-t border-slate-800">
                {allWardCasesCleared ? ui.wardCompleteDesc : ui.wardSelectPrompt}
              </p>
            </section>

            {/* Right Clinical Management Verification Box */}
            <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              {allWardCasesCleared ? (
                <div className="space-y-3 text-center py-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                    <Award className="w-6 h-6" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-slate-950">
                    {ui.wardCompleteTitle}
                  </h3>
                  <p className="text-xs text-slate-600">{ui.wardCompleteDesc}</p>
                  <button
                    type="button"
                    onClick={handleResetLab}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {ui.resetBtn}
                  </button>
                </div>
              ) : matchedModule ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Organ / Instrument Identified!
                    </p>
                    <h3 className="text-base font-bold text-slate-950">{matchedModule.name}</h3>
                  </div>

                  <img
                    src={matchedModule.image}
                    alt={matchedModule.name}
                    className="w-full aspect-4/3 object-cover rounded-xl border border-slate-200 bg-slate-50"
                  />

                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-950">
                      {ui.wardVerifyLabel}: {activeWardCase.managementQuestion}
                    </p>
                    <div className="space-y-2">
                      {activeWardCase.managementOptions.map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setWardSelectedOpt(idx);
                            setWardFeedback(null);
                          }}
                          className={`w-full text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                            wardSelectedOpt === idx
                              ? "border-slate-950 bg-amber-50 font-semibold text-slate-950"
                              : "border-slate-200 bg-slate-50 hover:border-slate-400 text-slate-800"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>

                    {wardFeedback && (
                      <p className={`text-xs font-medium ${wardFeedback.ok ? "text-emerald-700" : "text-red-700"}`}>
                        {wardFeedback.msg}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleConfirmWardCase}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Activity className="w-4 h-4" />
                      <span>{ui.wardConfirmBtn}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 py-4 text-center">
                  <Stethoscope className="w-10 h-10 text-amber-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-950">
                    Case #{activeWardCase.caseNumber}: Clinical Diagnosis
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{ui.wardSelectPrompt}</p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Shared 24-Module HD Anatomy & Bedside Instruments Bay */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-950">
            All 24 Organs, Systems &amp; Clinical Tools
          </h3>
          <div className="flex items-center gap-2 text-xs">
            {stageFilter !== "all" && (
              <button
                type="button"
                onClick={() => setStageFilter("all")}
                className="text-amber-700 hover:underline font-semibold cursor-pointer"
              >
                {ui.showAllBtn}
              </button>
            )}
            <span className="text-slate-500">
              {mode === "anatomy" ? ui.tapToStudyHint : ui.tapToDiagnoseHint}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {orderedTray.map((mod) => {
            const isCompleted = mode === "anatomy" && mod.stepOrder <= completedCount;
            const isSelected =
              (mode === "anatomy" && pendingModule?.id === mod.id) ||
              (mode === "ward" && matchedModule?.id === mod.id);
            const isHinted =
              (mode === "anatomy" && hintActive && mod.stepOrder === completedCount + 1) ||
              (mode === "ward" && wardHintShown && mod.id === activeWardCase.targetModuleId);

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() =>
                  mode === "anatomy" ? handleSelectAnatomyModule(mod) : handleSelectWardModule(mod)
                }
                className={`text-left rounded-2xl border overflow-hidden transition flex flex-col cursor-pointer ${
                  isCompleted
                    ? "bg-emerald-50/60 border-emerald-300 opacity-85"
                    : isSelected || isHinted
                    ? "bg-white border-amber-500 ring-2 ring-amber-400 shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-400"
                }`}
              >
                <div className="relative w-full aspect-4/3 bg-slate-100 overflow-hidden">
                  <img
                    src={mod.image}
                    alt={mod.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  {isCompleted && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-0.5">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>#{mod.stepOrder}</span>
                    </span>
                  )}
                  {isHinted && !isCompleted && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold">
                      Match!
                    </span>
                  )}
                </div>

                <div className="p-2.5 space-y-0.5">
                  <p className="text-[10px] text-slate-500 font-medium truncate">
                    {mode === "ward" || (challengeMode && !isCompleted)
                      ? mod.systemTag
                      : `Module ${mod.stepOrder} · ${mod.systemTag}`}
                  </p>
                  <p className="text-xs font-bold text-slate-950 leading-snug line-clamp-2">
                    {mod.name}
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

export default MedicalTrainingLab;
