import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  GraduationCap,
  Landmark,
  Briefcase,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Share2,
  ShieldCheck,
  Volume2,
  VolumeX,
  AlertCircle,
  Loader2,
  Wrench,
  HeartPulse,
  Stethoscope,
} from "lucide-react";
import { UserProfile } from "../services/firebaseService";
import { getApiUrl } from "../utils/apiUrl";
import { RewardedAdModal } from "./RewardedAdModal";
import { CarAssemblyLab } from "./CarAssemblyLab";
import { MedicalTrainingLab } from "./MedicalTrainingLab";
import completeCarImg from "../assets/car-lab/part_complete.webp";
import medHeroImg from "../assets/medical-lab/med_hero.webp";
import {
  CoachLanguageId,
  SavedTrainingRecord,
  TrainingApiError,
  TrainingEvaluationResponse,
  TrainingLevelId,
  TrainingQuotaStatus,
  TrainingTrackId,
  fetchTrainingQuota,
  loadTrainingHistory,
  saveTrainingRecord,
  startTrainingSession,
  submitTrainingAnswer,
  unlockTrainingWithAd,
} from "../services/trainingService";

export type TrainingLabId = "hub" | "interview" | "car" | "medical";

interface TrainingPortalProps {
  authUser: UserProfile | null;
  initialLang?: string;
  initialLab?: TrainingLabId;
  onLabChange?: (lab: TrainingLabId) => void;
  onReturnToStudyApp: () => void;
  onOpenCompany?: () => void;
  onRequestLogin: () => void;
  onRequestRegister: () => void;
}

const TRAINING_BASE_URL = "https://ai-assistant-660206054433.asia-southeast1.run.app/?view=training";

interface TrackConfig {
  id: TrainingTrackId;
  title: string;
  subtitle: string;
  audience: string;
  sampleTopics: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const TRACKS: TrackConfig[] = [
  {
    id: "spoken_english",
    title: "Spoken English Coach",
    subtitle: "Practice daily conversations, fluency, and confident framing with zero fear of mistakes.",
    audience: "School, College & Daily Learners",
    sampleTopics: ["Daily Self-Introduction", "College Presentation", "Office & Client Communication"],
    icon: MessageSquare,
  },
  {
    id: "college_viva",
    title: "College & Board Practical Viva",
    subtitle: "Face realistic external examiner questions and learn crisp, high-scoring oral answers.",
    audience: "Board 10th/12th, B.Sc, B.Tech & Law",
    sampleTopics: ["Physics Lab & Mechanics", "Computer Science & DBMS", "Constitutional Law & CPC"],
    icon: GraduationCap,
  },
  {
    id: "govt_interview",
    title: "Govt / JKSSB / UPSC Interview",
    subtitle: "Train for boardroom ethics, current affairs, administrative thinking, and calm composure.",
    audience: "JKSSB, JKPSC, SSC & Civil Services",
    sampleTopics: ["Regional Development & Governance", "Ethics & Public Service", "Current National Affairs"],
    icon: Landmark,
  },
  {
    id: "job_interview",
    title: "Private Job & HR Interview",
    subtitle: "Master strengths, weaknesses, behavioral scenarios, and technical articulation.",
    audience: "Freshers, Internships & Job Seekers",
    sampleTopics: ["Fresher HR Round", "Web / Software Developer Role", "Office Management & Excel"],
    icon: Briefcase,
  },
];

const LEVEL_OPTIONS: Array<{ id: TrainingLevelId; label: string; hint: string }> = [
  { id: "beginner", label: "Friendly", hint: "Supportive basics" },
  { id: "intermediate", label: "Standard", hint: "Real exam pace" },
  { id: "strict", label: "Strict Panel", hint: "Probing grading" },
];

const COACH_LANGUAGES: Array<{ id: CoachLanguageId; label: string }> = [
  { id: "hinglish", label: "Hinglish" },
  { id: "urdu", label: "اردو" },
  { id: "hindi", label: "हिन्दी" },
  { id: "kashmiri", label: "کٲشُر" },
  { id: "english", label: "English" },
];

function normalizeCoachLang(raw?: string): CoachLanguageId {
  const val = String(raw || "").toLowerCase();
  if (val === "urdu" || val === "hindi" || val === "kashmiri" || val === "english" || val === "hinglish") {
    return val;
  }
  return "hinglish";
}

interface CompletedTurnEntry {
  turnNumber: number;
  question: string;
  answer: string;
  evaluation: TrainingEvaluationResponse;
}

export const TrainingPortal: React.FC<TrainingPortalProps> = ({
  authUser,
  initialLang = "hinglish",
  initialLab = "hub",
  onLabChange,
  onReturnToStudyApp,
  onOpenCompany,
  onRequestLogin,
  onRequestRegister,
}) => {
  const [selectedTrack, setSelectedTrack] = useState<TrainingTrackId>("spoken_english");
  const [selectedLevel, setSelectedLevel] = useState<TrainingLevelId>("intermediate");
  const [coachLang, setCoachLang] = useState<CoachLanguageId>(() => normalizeCoachLang(initialLang));
  const [topicInput, setTopicInput] = useState<string>("");

  const [quota, setQuota] = useState<TrainingQuotaStatus | null>(null);
  const [quotaLoading, setQuotaLoading] = useState<boolean>(false);
  const [historyRecords, setHistoryRecords] = useState<SavedTrainingRecord[]>([]);

  // Standalone lab directory state ("hub" | "interview" | "car")
  const [activeLab, setActiveLab] = useState<TrainingLabId>(initialLab);
  const [copiedHubTarget, setCopiedHubTarget] = useState<TrainingLabId | null>(null);
  const [stage, setStage] = useState<"lobby" | "practice" | "report">("lobby");
  const [currentTurn, setCurrentTurn] = useState<number>(1);
  const [totalTurns, setTotalTurns] = useState<number>(4);
  const [currentQuestion, setCurrentQuestion] = useState<string>("");
  const [warmTip, setWarmTip] = useState<string>("");
  const [answerDraft, setAnswerDraft] = useState<string>("");
  const [latestEvaluation, setLatestEvaluation] = useState<TrainingEvaluationResponse | null>(null);
  const [completedTurns, setCompletedTurns] = useState<CompletedTurnEntry[]>([]);

  const [busyAction, setBusyAction] = useState<"start" | "evaluate" | "unlock" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsAdUnlock, setNeedsAdUnlock] = useState<boolean>(false);
  const [showAdModal, setShowAdModal] = useState<boolean>(false);

  // Voice Input & Audio Output state
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [speakingTag, setSpeakingTag] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeTrackObj = TRACKS.find((t) => t.id === selectedTrack) || TRACKS[0];

  useEffect(() => {
    setActiveLab(initialLab);
  }, [initialLab]);

  useEffect(() => {
    document.title =
      activeLab === "car"
        ? "Car Engineering & HD Parts Lab – S.S AI Training Arena"
        : activeLab === "medical"
        ? "Medical Anatomy & Clinical Lab – S.S AI Training Arena"
        : activeLab === "interview"
        ? "Voice & Interview Coach – S.S AI Training Arena"
        : "S.S AI Training Arena – Choose Your Practical Training";
  }, [activeLab]);

  useEffect(() => {
    return () => {
      stopAllAudio();
      stopMicListening();
    };
  }, []);

  const switchLab = (nextLab: TrainingLabId) => {
    stopAllAudio();
    stopMicListening();
    setErrorMsg(null);
    setActiveLab(nextLab);
    onLabChange?.(nextLab);
  };

  useEffect(() => {
    if (!authUser) {
      setQuota(null);
      setHistoryRecords([]);
      return;
    }
    setHistoryRecords(loadTrainingHistory(authUser.uid));
    setQuotaLoading(true);
    fetchTrainingQuota()
      .then((q) => {
        setQuota(q);
        setNeedsAdUnlock(q.totalRemaining <= 0);
      })
      .catch(() => {
        // Non-blocking on initial lobby load
      })
      .finally(() => setQuotaLoading(false));
  }, [authUser?.uid]);

  const stopAllAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingTag(null);
  };

  const speakEnglishText = async (text: string, tag: string) => {
    if (!text.trim()) return;
    if (speakingTag === tag) {
      stopAllAudio();
      return;
    }
    stopAllAudio();
    setSpeakingTag(tag);

    try {
      const res = await fetch(getApiUrl("/api/tts"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 600), language: "english" }),
      });

      if (res.ok && res.headers.get("content-type")?.includes("audio/")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          setSpeakingTag(null);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          setSpeakingTag(null);
        };
        await audio.play();
        return;
      }
    } catch {
      // Fallback to browser SpeechSynthesis below
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(text.slice(0, 600));
      utter.lang = "en-IN";
      utter.rate = 0.94;
      utter.onend = () => setSpeakingTag(null);
      utter.onerror = () => setSpeakingTag(null);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeakingTag(null);
    }
  };

  const stopMicListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const toggleMicInput = () => {
    setVoiceNote(null);
    if (isListening) {
      stopMicListening();
      return;
    }

    const SpeechRec =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRec) {
      setVoiceNote("Voice mic is not available in this browser view — type your response directly below.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => setIsListening(true);
      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || "";
        if (transcript.trim()) {
          setAnswerDraft((prev) => (prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setVoiceNote("Mic could not capture audio. Please check microphone permission or type below.");
      };
      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceNote("Could not start microphone — you can type your spoken answer directly below.");
    }
  };

  const handleStartSession = async () => {
    if (!authUser) {
      onRequestLogin();
      return;
    }
    setErrorMsg(null);
    setNeedsAdUnlock(false);
    setBusyAction("start");
    stopAllAudio();
    stopMicListening();

    try {
      const res = await startTrainingSession({
        track: selectedTrack,
        level: selectedLevel,
        coachLang,
        topic: topicInput.trim(),
      });
      setQuota(res.quota);
      setTotalTurns(res.totalTurns || 4);
      setCurrentTurn(1);
      setCurrentQuestion(res.question);
      setWarmTip(res.warmTip);
      setAnswerDraft("");
      setLatestEvaluation(null);
      setCompletedTurns([]);
      setStage("practice");
      speakEnglishText(res.question, "question");
    } catch (err: any) {
      if (err instanceof TrainingApiError && err.code === "QUOTA_EXCEEDED") {
        setNeedsAdUnlock(true);
        if (err.quota) setQuota(err.quota);
      }
      setErrorMsg(err?.message || "Could not start training round. Please try again.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRewardedUnlock = async () => {
    setBusyAction("unlock");
    setErrorMsg(null);
    try {
      const updatedQuota = await unlockTrainingWithAd();
      setQuota(updatedQuota);
      setNeedsAdUnlock(updatedQuota.totalRemaining <= 0);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not apply rewarded unlock right now.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleEvaluateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim() || busyAction) return;

    setErrorMsg(null);
    setBusyAction("evaluate");
    stopAllAudio();
    stopMicListening();

    try {
      const historyPayload = completedTurns.map((t) => ({
        question: t.question,
        answer: t.answer,
        score: t.evaluation.overallScore,
      }));

      const evaluation = await submitTrainingAnswer({
        track: selectedTrack,
        level: selectedLevel,
        coachLang,
        topic: topicInput.trim(),
        question: currentQuestion,
        studentAnswer: answerDraft.trim(),
        turnNumber: currentTurn,
        totalTurns,
        history: historyPayload,
      });

      setQuota(evaluation.quota);
      setLatestEvaluation(evaluation);

      const newTurnRecord: CompletedTurnEntry = {
        turnNumber: currentTurn,
        question: currentQuestion,
        answer: answerDraft.trim(),
        evaluation,
      };
      const updatedTurns = [...completedTurns, newTurnRecord];
      setCompletedTurns(updatedTurns);

      if (currentTurn >= totalTurns && authUser) {
        const avg =
          Math.round(
            (updatedTurns.reduce((sum, item) => sum + item.evaluation.overallScore, 0) / updatedTurns.length) * 10
          ) / 10;
        const saved = saveTrainingRecord(authUser.uid, {
          id: `tr_${Date.now()}`,
          track: selectedTrack,
          level: selectedLevel,
          topic: topicInput.trim() || activeTrackObj.title,
          averageScore: avg,
          readinessLabel: evaluation.finalSummary?.readinessLabel || "Completed",
          completedAt: new Date().toLocaleDateString(),
        });
        setHistoryRecords(saved);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not evaluate your answer. Please try again.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleAdvanceNext = () => {
    stopAllAudio();
    if (!latestEvaluation) return;

    if (currentTurn >= totalTurns || !latestEvaluation.nextQuestion) {
      setStage("report");
      return;
    }

    const nextQ = latestEvaluation.nextQuestion;
    setCurrentTurn((prev) => prev + 1);
    setCurrentQuestion(nextQ);
    setWarmTip("");
    setAnswerDraft("");
    setLatestEvaluation(null);
    speakEnglishText(nextQ, "question");
  };

  const getShareUrlForLab = (lab: TrainingLabId): string => {
    if (lab === "interview") return `${TRAINING_BASE_URL}&lab=interview`;
    if (lab === "car") return `${TRAINING_BASE_URL}&lab=car`;
    if (lab === "medical") return `${TRAINING_BASE_URL}&lab=medical`;
    return TRAINING_BASE_URL;
  };

  const handleSharePortalLink = async () => {
    try {
      await navigator.clipboard.writeText(getShareUrlForLab(activeLab));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {}
  };

  const handleCopySpecificLabLink = async (lab: TrainingLabId) => {
    try {
      await navigator.clipboard.writeText(getShareUrlForLab(lab));
      setCopiedHubTarget(lab);
      setTimeout(() => setCopiedHubTarget(null), 2200);
    } catch {}
  };

  const sessionAvgScore =
    completedTurns.length > 0
      ? Math.round(
          (completedTurns.reduce((sum, t) => sum + t.evaluation.overallScore, 0) / completedTurns.length) * 10
        ) / 10
      : 0;

  const finalTurnSummary = completedTurns[completedTurns.length - 1]?.evaluation.finalSummary || null;

  const handleCopyReport = async () => {
    const lines = [
      `S.S AI Training Arena — Report Card`,
      `Track: ${activeTrackObj.title} (${selectedLevel})`,
      `Overall Score: ${sessionAvgScore}/10`,
      finalTurnSummary ? `Readiness: ${finalTurnSummary.readinessLabel}` : "",
      "",
      ...completedTurns.map(
        (t) =>
          `Q${t.turnNumber}: ${t.question}\nYour Answer (${t.evaluation.overallScore}/10): ${t.answer}\nBetter Version: ${t.evaluation.betterVersion}`
      ),
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2500);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex flex-col font-sans selection:bg-amber-500 selection:text-black">
      {/* Clean Dedicated Training Portal Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {activeLab === "hub" ? (
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  stopMicListening();
                  onReturnToStudyApp();
                }}
                className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Study App</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchLab("hub")}
                className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Trainings</span>
              </button>
            )}

            <div>
              <h1 className="font-serif text-lg sm:text-xl font-bold text-slate-950 leading-tight">
                {activeLab === "car"
                  ? "Car Engineering & HD Parts Lab"
                  : activeLab === "medical"
                  ? "Medical Anatomy & Clinical Lab"
                  : activeLab === "interview"
                  ? "AI Voice & Interview Coach"
                  : "S.S AI Training Arena"}
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>
                  {activeLab === "car"
                    ? "32 A-to-Z Car Parts · Fault Doctor · Certificate"
                    : activeLab === "medical"
                    ? "24 Organs & Tools · 12 Ward Cases · Educational Simulator"
                    : activeLab === "interview"
                    ? "Spoken English · Viva · Job & Govt Interview"
                    : "Choose an Independent Training Module"}
                </span>
                {activeLab === "interview" && authUser && quota && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-800">
                      {quota.totalRemaining} {quota.totalRemaining === 1 ? "round" : "rounds"} available today
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Segmented Coach Language Selector (Voice Coach & Hub; Car/Medical Labs use 8-language Global Bar) */}
            {activeLab !== "car" && activeLab !== "medical" && (
              <div
                className="flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg border border-slate-200"
                role="group"
                aria-label="Coach feedback language"
              >
                {COACH_LANGUAGES.map((lang) => {
                  const active = coachLang === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setCoachLang(lang.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-white text-slate-950 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={handleSharePortalLink}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              title="Copy direct share link for this screen"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? "Link Copied" : "Share Link"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Error Banner */}
        {errorMsg && activeLab === "interview" && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-2">
              <p className="font-medium">{errorMsg}</p>
              {needsAdUnlock && authUser && (
                <button
                  type="button"
                  onClick={() => setShowAdModal(true)}
                  disabled={busyAction === "unlock"}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>Watch 1 Short Ad to Unlock +1 Round</span>
                </button>
              )}
            </div>
          </div>
        )}

        {activeLab === "hub" ? (
          /* STANDALONE TRAINING DIRECTORY: Completely Separate Training Programs */
          <div className="space-y-8">
            <section className="max-w-2xl space-y-2 border-b border-slate-200 pb-6">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Hands-On Skill Labs · Dedicated Portals
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950 leading-snug">
                Pick a Training Program to Launch in Its Own Dedicated Workspace
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Each module opens on its own distraction-free screen with a direct link you can share with students, coaching batches, or vocational learners.
              </p>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Standalone Program 1: AI Voice & Interview Coach */}
              <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center">
                    <Mic className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>Voice &amp; AI Coaching</span>
                      <span aria-hidden="true">·</span>
                      <span>5 Languages</span>
                    </div>
                    <h3 className="font-serif text-xl font-bold text-slate-950">
                      AI Spoken English, Viva &amp; Interview Coach
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      4 focused tracks: Spoken English, College/Board Viva, Govt/JKSSB/UPSC Panel, and Job HR Interviews — with live mic answers, /10 scoring, and pro English rewrites.
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => switchLab("interview")}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <span>Open Voice &amp; Interview Coach</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopySpecificLabLink("interview")}
                    className="w-full min-h-[38px] px-4 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedHubTarget === "interview" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Interview Coach Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Direct Link (?lab=interview)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Standalone Program 2: Car Engineering & HD Parts Assembly Lab */}
              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between">
                <div>
                  <img
                    src={completeCarImg}
                    alt="Car Engineering & HD Parts Assembly Lab Preview"
                    className="w-full aspect-video object-cover border-b border-slate-200"
                  />
                  <div className="p-6 space-y-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                      <span>8 Global Languages</span>
                      <span aria-hidden="true">·</span>
                      <span>32 A-to-Z Parts · Fault Doctor</span>
                    </div>
                    <h3 className="font-serif text-xl font-bold text-slate-950">
                      Car Engineering &amp; HD Parts Assembly Lab
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Build a complete car A to Z across 32 parts, diagnose 12 real-world breakdowns in Mechanic Fault Doctor, and earn your downloadable Completion Certificate.
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 space-y-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => switchLab("car")}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-400 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Wrench className="w-4 h-4" />
                    <span>Open Car Parts Assembly Lab</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopySpecificLabLink("car")}
                    className="w-full min-h-[38px] px-4 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedHubTarget === "car" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Car Lab Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Direct Link (?lab=car)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Standalone Program 3: Medical Anatomy & Clinical Doctor Lab */}
              <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between">
                <div>
                  <img
                    src={medHeroImg}
                    alt="Medical Anatomy & Clinical Doctor Training Lab Preview"
                    className="w-full aspect-video object-cover border-b border-slate-200"
                  />
                  <div className="p-6 space-y-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                      <span>8 Global Languages</span>
                      <span aria-hidden="true">·</span>
                      <span>24 Organs &amp; Tools · 12 Ward Cases</span>
                    </div>
                    <h3 className="font-serif text-xl font-bold text-slate-950">
                      Medical Anatomy &amp; Clinical Doctor Lab
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Built for MBBS, Nursing, NEET &amp; USMLE learners: study 24 human organs &amp; bedside tools, solve 12 simulated patient ward charts, and download a Certificate.
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 space-y-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => switchLab("medical")}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <HeartPulse className="w-4 h-4" />
                    <span>Open Medical &amp; Doctor Lab</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopySpecificLabLink("medical")}
                    className="w-full min-h-[38px] px-4 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedHubTarget === "medical" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Medical Lab Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Direct Link (?lab=medical)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>
          </div>
        ) : activeLab === "car" ? (
          <CarAssemblyLab
            coachLang={coachLang}
            defaultLearnerName={authUser?.displayName || authUser?.email?.split("@")[0] || ""}
            onExitToLobby={() => switchLab("hub")}
          />
        ) : activeLab === "medical" ? (
          <MedicalTrainingLab
            coachLang={coachLang}
            defaultLearnerName={authUser?.displayName || authUser?.email?.split("@")[0] || ""}
            onExitToLobby={() => switchLab("hub")}
          />
        ) : !authUser ? (
          <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-10 space-y-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Personal Voice &amp; Interview Coach
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950 leading-snug">
                Practice Spoken English, Viva &amp; Interviews With Honest Examiner Feedback
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Speak or type your answer in English. Get a score out of 10, an interview-ready rewrite of your exact answer, and clear tips in Hinglish, Urdu, Hindi, Kashmiri, or English.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-950">01. Realistic Examiner Questions</p>
                <p className="text-xs text-slate-600">4-question adaptive rounds for Spoken English, Viva, Govt &amp; Job interviews.</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-950">02. Spoken Rewrite &amp; Audio</p>
                <p className="text-xs text-slate-600">See your exact answer next to a polished pro version and listen aloud.</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-950">03. 2 Free Daily Rounds</p>
                <p className="text-xs text-slate-600">Free daily training for signed-in students, plus rewarded ad unlocks anytime.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onRequestLogin}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>Sign In to Start Free Training</span>
              </button>
              <button
                type="button"
                onClick={onRequestRegister}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition cursor-pointer"
              >
                Create Free Student Account
              </button>
            </div>
          </section>
        ) : stage === "lobby" ? (
          /* LOBBY: Track Selection + Difficulty + Topic + Daily Allowance */
          <div className="space-y-8">
            <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Choose Your Training Track
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950">
                  Real Practice That Builds Interview &amp; Spoken Confidence
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Signed in as <span className="font-semibold text-slate-900">{authUser.displayName || authUser.email}</span>
                  {" · "}
                  Coach guidance in <span className="font-semibold text-slate-900">{COACH_LANGUAGES.find((l) => l.id === coachLang)?.label}</span>
                </p>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {quotaLoading ? (
                  <span className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Checking daily rounds...</span>
                  </span>
                ) : quota && quota.totalRemaining <= 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAdModal(true)}
                    disabled={busyAction === "unlock"}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    <span>Unlock +1 Round (Watch Short Ad)</span>
                  </button>
                ) : (
                  <div className="text-right text-xs text-slate-600">
                    <p className="font-bold text-slate-950">
                      {quota ? `${quota.freeRemaining} Free + ${quota.adBonusRemaining} Bonus` : "2 Free Daily Rounds"}
                    </p>
                    <p>4 Questions per training round</p>
                  </div>
                )}
              </div>
            </section>

            {/* 4 Tracks Grid */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {TRACKS.map((track) => {
                const Icon = track.icon;
                const isSelected = selectedTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      setSelectedTrack(track.id);
                      if (!topicInput.trim()) {
                        setTopicInput(track.sampleTopics[0]);
                      }
                    }}
                    className={`text-left p-5 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-4 ${
                      isSelected
                        ? "bg-white border-slate-950 ring-1 ring-slate-950 shadow-sm"
                        : "bg-white border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                              isSelected
                                ? "bg-slate-950 text-amber-400 border-slate-950"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-950">{track.title}</h3>
                            <p className="text-[11px] text-slate-500">{track.audience}</p>
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-600 shrink-0" />}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{track.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </section>

            {/* Configuration & Launch Row */}
            <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Difficulty Level */}
                <div className="lg:col-span-5 space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Examiner Strictness
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                    {LEVEL_OPTIONS.map((lvl) => {
                      const active = selectedLevel === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setSelectedLevel(lvl.id)}
                          className={`py-2 px-2 rounded-lg text-center transition cursor-pointer ${
                            active
                              ? "bg-white text-slate-950 shadow-xs font-bold"
                              : "text-slate-600 hover:text-slate-900 font-medium"
                          }`}
                        >
                          <span className="block text-xs">{lvl.label}</span>
                          <span className="block text-[10px] text-slate-500 font-normal">{lvl.hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Focus Topic Input */}
                <div className="lg:col-span-7 space-y-2">
                  <label htmlFor="training-topic" className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Topic / Subject / Role Focus (Optional)
                  </label>
                  <input
                    id="training-topic"
                    type="text"
                    maxLength={120}
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder={`e.g. ${activeTrackObj.sampleTopics[0]}`}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:bg-white"
                  />
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] text-slate-500">Quick picks:</span>
                    {activeTrackObj.sampleTopics.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setTopicInput(sample)}
                        className="text-[11px] font-medium text-amber-800 hover:text-amber-950 underline underline-offset-2 cursor-pointer"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Voice mic works alongside keyboard editing so you are never stuck.</span>
                </div>

                {quota && quota.totalRemaining <= 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAdModal(true)}
                    disabled={busyAction === "unlock"}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    <span>Watch Short Ad &amp; Start Next Round</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartSession}
                    disabled={busyAction === "start"}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === "start" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Preparing Examiner...</span>
                      </>
                    ) : (
                      <>
                        <span>Start Live Training Round</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </section>

            {/* Recent Training History */}
            {historyRecords.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-950">Your Recent Training Progress</h3>
                  <span className="text-xs text-slate-500">Saved on this device</span>
                </div>
                <div className="divide-y divide-slate-200 rounded-2xl bg-white border border-slate-200">
                  {historyRecords.slice(0, 5).map((item) => {
                    const tr = TRACKS.find((t) => t.id === item.track);
                    return (
                      <div key={item.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{item.topic}</p>
                          <p className="text-slate-500">
                            {tr?.title || item.track} · {item.level} · {item.completedAt}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-sm text-amber-800">{item.averageScore}/10</span>
                          <p className="text-[11px] text-slate-500">{item.readinessLabel}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        ) : stage === "practice" ? (
          /* PRACTICE ARENA: Live Q&A + Instant Coach Evaluation */
          <div className="max-w-3xl mx-auto space-y-6">
            {/* Progress Row */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-bold text-slate-950">
                  Question {currentTurn} of {totalTurns}
                </span>
                <span>
                  {activeTrackObj.title} · {LEVEL_OPTIONS.find((l) => l.id === selectedLevel)?.label}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${Math.round((currentTurn / totalTurns) * 100)}%` }}
                />
              </div>
            </div>

            {/* Examiner Question Box */}
            <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Examiner Question
                  </p>
                  <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-950 leading-relaxed">
                    {currentQuestion}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => speakEnglishText(currentQuestion, "question")}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                    speakingTag === "question"
                      ? "bg-slate-950 text-amber-400 border-slate-950"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300"
                  }`}
                >
                  {speakingTag === "question" ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{speakingTag === "question" ? "Stop Audio" : "Listen"}</span>
                </button>
              </div>

              {warmTip && !latestEvaluation && (
                <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <span className="font-bold text-slate-900">Coach Hint:</span> {warmTip}
                </p>
              )}
            </section>

            {/* Answer Form OR Evaluation Card */}
            {!latestEvaluation ? (
              <form onSubmit={handleEvaluateAnswer} className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="training-answer-input" className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Your Spoken or Typed Response (in English)
                  </label>
                  <button
                    type="button"
                    onClick={toggleMicInput}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      isListening
                        ? "bg-red-600 text-white animate-pulse"
                        : "bg-slate-900 hover:bg-slate-800 text-amber-400"
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    <span>{isListening ? "Listening... Tap to Stop" : "Speak via Mic"}</span>
                  </button>
                </div>

                {voiceNote && <p className="text-xs text-amber-800">{voiceNote}</p>}

                <textarea
                  id="training-answer-input"
                  rows={4}
                  maxLength={1500}
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  placeholder="Tap 'Speak via Mic' and speak your answer aloud, or type 2–4 clear English sentences here..."
                  className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm leading-relaxed placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:bg-white"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAudio();
                      stopMicListening();
                      setStage("lobby");
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                  >
                    Exit Session
                  </button>

                  <button
                    type="submit"
                    disabled={busyAction === "evaluate" || answerDraft.trim().length < 2}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === "evaluate" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Checking Answer...</span>
                      </>
                    ) : (
                      <>
                        <span>Submit for Coach Review</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              /* Instant Structured Evaluation Feedback */
              <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                      Coach Evaluation · Question {currentTurn}
                    </p>
                    <h3 className="text-xl font-bold text-slate-950">
                      Turn Score: {latestEvaluation.overallScore} / 10
                    </h3>
                  </div>

                  <div className="flex items-center gap-5 text-xs">
                    <div>
                      <span className="block text-slate-500">Confidence</span>
                      <span className="font-bold text-slate-950">{latestEvaluation.confidenceScore}/10</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Grammar</span>
                      <span className="font-bold text-slate-950">{latestEvaluation.grammarScore}/10</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Clarity</span>
                      <span className="font-bold text-slate-950">{latestEvaluation.clarityScore}/10</span>
                    </div>
                  </div>
                </div>

                {/* Comparison: What you said vs Better Version */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">What You Said</p>
                    <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                      {latestEvaluation.whatYouSaid}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                        Better / Interview-Ready Version
                      </p>
                      <button
                        type="button"
                        onClick={() => speakEnglishText(latestEvaluation.betterVersion, "better")}
                        className="text-xs font-bold text-amber-800 hover:text-amber-950 flex items-center gap-1 cursor-pointer"
                      >
                        {speakingTag === "better" ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>{speakingTag === "better" ? "Stop" : "Hear Pronunciation"}</span>
                      </button>
                    </div>
                    <p className="text-sm text-slate-950 font-medium leading-relaxed bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
                      {latestEvaluation.betterVersion}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100 text-xs sm:text-sm">
                  <p className="text-slate-800 leading-relaxed">
                    <span className="font-bold text-slate-950">Key Correction: </span>
                    {latestEvaluation.keyCorrection}
                  </p>
                  <p className="text-slate-700 leading-relaxed">
                    <span className="font-bold text-amber-800">Coach Tip: </span>
                    {latestEvaluation.coachTip}
                  </p>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleAdvanceNext}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-400 font-bold text-sm flex items-center gap-2 transition cursor-pointer"
                  >
                    <span>
                      {currentTurn >= totalTurns || !latestEvaluation.nextQuestion
                        ? "View Final Report Card"
                        : `Next Question (${currentTurn + 1}/${totalTurns})`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}
          </div>
        ) : (
          /* FINAL REPORT CARD */
          <div className="max-w-3xl mx-auto space-y-6">
            <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                      Training Session Complete
                    </p>
                    <h2 className="font-serif text-2xl font-bold text-slate-950">
                      {activeTrackObj.title}
                    </h2>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-2xl font-black text-slate-950">{sessionAvgScore} / 10</p>
                  <p className="text-xs font-semibold text-emerald-700">
                    {finalTurnSummary?.readinessLabel || "Session Evaluated"}
                  </p>
                </div>
              </div>

              {finalTurnSummary && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm">
                  <div className="space-y-2">
                    <h3 className="font-bold text-slate-950 uppercase tracking-wide text-xs">
                      Your Strong Points
                    </h3>
                    <ul className="space-y-1.5 text-slate-700 list-disc pl-4">
                      {finalTurnSummary.strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-bold text-slate-950 uppercase tracking-wide text-xs">
                      Areas to Improve Next
                    </h3>
                    <ul className="space-y-1.5 text-slate-700 list-disc pl-4">
                      {finalTurnSummary.focusAreas.map((f, idx) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {finalTurnSummary?.nextActionTip && (
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs sm:text-sm text-slate-800">
                  <span className="font-bold text-slate-950">Coach Plan for Tomorrow: </span>
                  {finalTurnSummary.nextActionTip}
                </div>
              )}

              {/* Question-by-question Recap */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Question Breakdown ({completedTurns.length} Answered)
                </h3>
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {completedTurns.map((t) => (
                    <div key={t.turnNumber} className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-950">
                          Q{t.turnNumber}. {t.question}
                        </span>
                        <span className="font-bold text-amber-800 shrink-0">{t.evaluation.overallScore}/10</span>
                      </div>
                      <p className="text-slate-600">
                        <span className="font-semibold text-slate-800">Pro Line:</span> {t.evaluation.betterVersion}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedReport ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedReport ? "Report Copied" : "Copy Report Card"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStage("lobby")}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Practice Another Round</span>
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-3.5 px-4 text-center text-xs text-slate-500">
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <span className="font-semibold text-slate-800">S.S AI Training Arena</span>
          <span aria-hidden="true">·</span>
          <span>Founded by Shahid Ahmad Sheikh</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onReturnToStudyApp}
            className="text-amber-700 hover:underline font-semibold cursor-pointer"
          >
            Back to Study App
          </button>
          {onOpenCompany && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenCompany}
                className="text-slate-600 hover:text-amber-700 hover:underline cursor-pointer"
              >
                Company Website
              </button>
            </>
          )}
        </div>
      </footer>

      {/* Rewarded Ad Modal to Unlock Extra Training Rounds */}
      <RewardedAdModal
        isOpen={showAdModal}
        onClose={() => setShowAdModal(false)}
        onRewardEarned={handleRewardedUnlock}
        rewardTitle="Unlock +1 AI Training Round"
        description="Watch a brief ad to keep S.S AI Training Arena free and unlock your next live coaching round."
      />
    </div>
  );
};

export default TrainingPortal;
