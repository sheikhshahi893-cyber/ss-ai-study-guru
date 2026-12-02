import { Type, type GoogleGenAI } from "@google/genai";

export type TrainingTrackId =
  | "spoken_english"
  | "college_viva"
  | "govt_interview"
  | "job_interview";

export type TrainingLevelId = "beginner" | "intermediate" | "strict";
export type CoachLanguageId = "hinglish" | "urdu" | "hindi" | "kashmiri" | "english";

export interface TrainingQuotaStatus {
  date: string;
  freeLimit: number;
  freeRemaining: number;
  adBonusRemaining: number;
  adUnlocksUsed: number;
  maxAdUnlocksPerDay: number;
  totalRemaining: number;
  evaluationsUsed: number;
  maxEvaluationsPerDay: number;
}

export interface TrainingStartResult {
  question: string;
  warmTip: string;
  totalTurns: number;
  quota: TrainingQuotaStatus;
}

export interface TrainingEvaluationResult {
  confidenceScore: number;
  grammarScore: number;
  clarityScore: number;
  overallScore: number;
  whatYouSaid: string;
  betterVersion: string;
  keyCorrection: string;
  coachTip: string;
  nextQuestion: string | null;
  finalSummary: {
    readinessLabel: string;
    strengths: string[];
    focusAreas: string[];
    nextActionTip: string;
  } | null;
  quota: TrainingQuotaStatus;
}

interface DailyUsageRecord {
  date: string;
  startedSessions: number;
  adBonusCredits: number;
  adUnlocksUsed: number;
  evaluationsUsed: number;
}

const FREE_DAILY_ROUNDS = 2;
const MAX_AD_UNLOCKS_PER_DAY = 6;
const MAX_DAILY_EVALUATIONS = 40;
const TOTAL_TURNS_PER_SESSION = 4;

const dailyUsageByUid = new Map<string, DailyUsageRecord>();

function getTodayDateKey(): string {
  // IST-aligned daily reset key (UTC+05:30)
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

function getOrResetUserUsage(uid: string): DailyUsageRecord {
  const today = getTodayDateKey();
  const existing = dailyUsageByUid.get(uid);
  if (existing && existing.date === today) {
    return existing;
  }

  // Prevent unbounded memory growth across days
  if (dailyUsageByUid.size > 5000) {
    for (const [k, v] of dailyUsageByUid.entries()) {
      if (v.date !== today) dailyUsageByUid.delete(k);
    }
  }

  const fresh: DailyUsageRecord = {
    date: today,
    startedSessions: 0,
    adBonusCredits: 0,
    adUnlocksUsed: 0,
    evaluationsUsed: 0,
  };
  dailyUsageByUid.set(uid, fresh);
  return fresh;
}

export function getTrainingQuota(uid: string): TrainingQuotaStatus {
  const rec = getOrResetUserUsage(uid);
  const freeRemaining = Math.max(0, FREE_DAILY_ROUNDS - rec.startedSessions);
  const adBonusRemaining = Math.max(0, rec.adBonusCredits);
  return {
    date: rec.date,
    freeLimit: FREE_DAILY_ROUNDS,
    freeRemaining,
    adBonusRemaining,
    adUnlocksUsed: rec.adUnlocksUsed,
    maxAdUnlocksPerDay: MAX_AD_UNLOCKS_PER_DAY,
    totalRemaining: freeRemaining + adBonusRemaining,
    evaluationsUsed: rec.evaluationsUsed,
    maxEvaluationsPerDay: MAX_DAILY_EVALUATIONS,
  };
}

export function grantAdTrainingUnlock(uid: string): { granted: boolean; quota: TrainingQuotaStatus; error?: string } {
  const rec = getOrResetUserUsage(uid);
  if (rec.adUnlocksUsed >= MAX_AD_UNLOCKS_PER_DAY) {
    return {
      granted: false,
      quota: getTrainingQuota(uid),
      error: "Daily rewarded unlock limit reached. Come back tomorrow for fresh free sessions!",
    };
  }
  rec.adUnlocksUsed += 1;
  rec.adBonusCredits += 1;
  return { granted: true, quota: getTrainingQuota(uid) };
}

export function consumeTrainingSessionCredit(uid: string): { allowed: boolean; quota: TrainingQuotaStatus } {
  const rec = getOrResetUserUsage(uid);
  if (rec.startedSessions < FREE_DAILY_ROUNDS) {
    rec.startedSessions += 1;
    return { allowed: true, quota: getTrainingQuota(uid) };
  }
  if (rec.adBonusCredits > 0) {
    rec.adBonusCredits -= 1;
    return { allowed: true, quota: getTrainingQuota(uid) };
  }
  return { allowed: false, quota: getTrainingQuota(uid) };
}

export function consumeEvaluationTurn(uid: string): boolean {
  const rec = getOrResetUserUsage(uid);
  if (rec.evaluationsUsed >= MAX_DAILY_EVALUATIONS) {
    return false;
  }
  rec.evaluationsUsed += 1;
  return true;
}

const TRACK_LABELS: Record<TrainingTrackId, { title: string; examinerRole: string }> = {
  spoken_english: {
    title: "Spoken English & Confidence Coach",
    examinerRole: "Friendly Spoken English Coach helping the learner speak natural, fluent, confident English",
  },
  college_viva: {
    title: "College & Board Practical Viva Simulator",
    examinerRole: "External Academic Viva Examiner testing conceptual clarity and concise oral explanation",
  },
  govt_interview: {
    title: "Govt / JKSSB / UPSC Interview Panel",
    examinerRole: "Senior Civil Services / Govt Recruitment Interview Board Member assessing clarity, integrity, and awareness",
  },
  job_interview: {
    title: "Private Job & HR Interview Prep",
    examinerRole: "Hiring Manager & HR Lead evaluating communication, problem solving, and career readiness",
  },
};

const LEVEL_RULES: Record<TrainingLevelId, string> = {
  beginner: "Warm, encouraging tone. Ask clear, everyday questions suitable for beginners building basic fluency.",
  intermediate: "Balanced realistic examiner tone. Ask standard practical questions expecting structured 2–4 sentence answers.",
  strict: "Strict, high-standard panel examiner tone. Ask probing follow-up questions and grade precision rigorously.",
};

const LANGUAGE_RULES: Record<CoachLanguageId, string> = {
  hinglish: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in friendly, clear Roman Urdu / Hinglish.",
  urdu: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in clean standard Urdu script (اردو).",
  hindi: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in clean standard Hindi script (हिन्दी).",
  kashmiri: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in respectful Kashmiri/Urdu script.",
  english: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in crisp, encouraging English.",
};

export function normalizeTrack(raw: unknown): TrainingTrackId {
  const val = String(raw || "");
  if (val === "spoken_english" || val === "college_viva" || val === "govt_interview" || val === "job_interview") {
    return val;
  }
  return "spoken_english";
}

export function normalizeLevel(raw: unknown): TrainingLevelId {
  const val = String(raw || "");
  if (val === "beginner" || val === "intermediate" || val === "strict") {
    return val;
  }
  return "intermediate";
}

export function normalizeCoachLanguage(raw: unknown): CoachLanguageId {
  const val = String(raw || "").toLowerCase();
  if (val === "hinglish" || val === "urdu" || val === "hindi" || val === "kashmiri" || val === "english") {
    return val;
  }
  return "hinglish";
}

function parseJsonSafe<T>(rawText: string): T | null {
  try {
    return JSON.parse(rawText) as T;
  } catch {
    try {
      const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
      return JSON.parse(cleaned) as T;
    } catch {
      return null;
    }
  }
}

function clampScore(val: unknown, fallback: number = 6): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(10, Math.max(1, Math.round(num * 10) / 10));
}

async function generateStructuredWithFallback<T>(params: {
  getAi: () => GoogleGenAI | null;
  rotateKey: () => void;
  models: string[];
  prompt: string;
  systemInstruction: string;
  responseSchema: any;
  maxOutputTokens?: number;
}): Promise<T> {
  const uniqueModels = Array.from(new Set([...params.models, "gemini-4-hydrogen"]));
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const ai = params.getAi();
    if (!ai) {
      throw new Error("AI service is temporarily unavailable.");
    }

    for (const modelName of uniqueModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            temperature: 0.3,
            maxOutputTokens: params.maxOutputTokens || 1400,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema,
          },
        });

        const parsed = parseJsonSafe<T>(response.text || "");
        if (parsed) return parsed;
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        const msg = lastError.message.toLowerCase();
        if (msg.includes("429") || msg.includes("quota") || msg.includes("rate")) {
          params.rotateKey();
          break;
        }
      }
    }
  }

  throw lastError || new Error("Unable to generate training response right now. Please try again.");
}

export async function startTrainingWithAi(params: {
  getAi: () => GoogleGenAI | null;
  rotateKey: () => void;
  models: string[];
  track: TrainingTrackId;
  level: TrainingLevelId;
  coachLang: CoachLanguageId;
  topic: string;
  quota: TrainingQuotaStatus;
}): Promise<TrainingStartResult> {
  const trackMeta = TRACK_LABELS[params.track];
  const topicText = params.topic.trim().slice(0, 120) || "General Practice";

  const systemInstruction = `You are ${trackMeta.examinerRole} inside "S.S AI Training Arena" (created by Shahid Ahmad Sheikh).
Difficulty policy: ${LEVEL_RULES[params.level]}
Language policy for warmTip ONLY: ${LANGUAGE_RULES[params.coachLang]}
Question language: Always write the Examiner's "question" in clean, clear spoken English so the student can practice answering in English.`;

  const prompt = `Start Question 1 of a ${TOTAL_TURNS_PER_SESSION}-question live training round.
Track: ${trackMeta.title}
Level: ${params.level}
Student focus topic: "${topicText}"

Return:
1. "question": One crisp, natural spoken opening question (1–2 sentences) in English appropriate for this track and topic.
2. "warmTip": One encouraging, practical hint (1–2 sentences) in ${params.coachLang} telling the student how to structure their answer confidently.`;

  const schema = {
    type: Type.OBJECT,
    properties: {
      question: { type: Type.STRING },
      warmTip: { type: Type.STRING },
    },
    required: ["question", "warmTip"],
  };

  const data = await generateStructuredWithFallback<{ question: string; warmTip: string }>({
    getAi: params.getAi,
    rotateKey: params.rotateKey,
    models: params.models,
    prompt,
    systemInstruction,
    responseSchema: schema,
    maxOutputTokens: 500,
  });

  return {
    question: (data.question || "Tell me briefly about yourself and why this topic matters to your goals.").trim(),
    warmTip: (data.warmTip || "Confident awaz mein 2–3 clear sentences bolein.").trim(),
    totalTurns: TOTAL_TURNS_PER_SESSION,
    quota: params.quota,
  };
}

export async function evaluateTrainingWithAi(params: {
  getAi: () => GoogleGenAI | null;
  rotateKey: () => void;
  models: string[];
  track: TrainingTrackId;
  level: TrainingLevelId;
  coachLang: CoachLanguageId;
  topic: string;
  question: string;
  studentAnswer: string;
  turnNumber: number;
  totalTurns: number;
  history: Array<{ question: string; answer: string; score: number }>;
  quota: TrainingQuotaStatus;
}): Promise<TrainingEvaluationResult> {
  const trackMeta = TRACK_LABELS[params.track];
  const isFinalTurn = params.turnNumber >= params.totalTurns;
  const cleanAnswer = params.studentAnswer.trim().slice(0, 1500);

  const historySummary =
    params.history.length > 0
      ? params.history
          .slice(-4)
          .map((h, i) => `Q${i + 1}: ${h.question}\nStudent (${h.score}/10): ${h.answer}`)
          .join("\n---\n")
      : "No earlier turns yet.";

  const systemInstruction = `You are ${trackMeta.examinerRole} inside "S.S AI Training Arena" (created by Shahid Ahmad Sheikh).
Evaluate the student's spoken/written answer honestly, constructively, and accurately — never invent praise for empty or irrelevant answers, and never insult the student.
Difficulty policy: ${LEVEL_RULES[params.level]}
Coaching feedback language policy: ${LANGUAGE_RULES[params.coachLang]}
Always keep "betterVersion" in polished, natural spoken English (2–4 sentences) that the student can repeat aloud to improve.`;

  const prompt = `Evaluate Turn ${params.turnNumber} of ${params.totalTurns}.
Track: ${trackMeta.title} | Topic: ${params.topic || "General"} | Level: ${params.level}
Examiner Question: "${params.question}"
Student Answer: "${cleanAnswer}"

Previous turns in this round:
${historySummary}

Tasks:
1. Score out of 10 (realistic integer or .5): confidenceScore, grammarScore, clarityScore, overallScore.
2. "betterVersion": Rewrite the student's answer into a strong, natural, interview-ready 2–4 sentence English response they can practice aloud.
3. "keyCorrection": Pinpoint the single biggest grammar, phrasing, or content gap (or praise if nearly perfect) in ${params.coachLang}.
4. "coachTip": Give actionable advice in ${params.coachLang} on how to sound sharper next time.
5. ${
    isFinalTurn
      ? 'Set "hasNextQuestion" to false, "nextQuestion" to "", and provide a full "finalSummary" with readinessLabel, 2 strengths, 2 focusAreas, and 1 nextActionTip in ' +
        params.coachLang +
        "."
      : 'Set "hasNextQuestion" to true, generate a natural adaptive follow-up "nextQuestion" (Question ' +
        (params.turnNumber + 1) +
        " of " +
        params.totalTurns +
        ') in English based on what the student just answered, and set "finalSummary" to empty strings/arrays.'
  }`;

  const schema = {
    type: Type.OBJECT,
    properties: {
      confidenceScore: { type: Type.NUMBER },
      grammarScore: { type: Type.NUMBER },
      clarityScore: { type: Type.NUMBER },
      overallScore: { type: Type.NUMBER },
      betterVersion: { type: Type.STRING },
      keyCorrection: { type: Type.STRING },
      coachTip: { type: Type.STRING },
      hasNextQuestion: { type: Type.BOOLEAN },
      nextQuestion: { type: Type.STRING },
      finalSummary: {
        type: Type.OBJECT,
        properties: {
          readinessLabel: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          focusAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
          nextActionTip: { type: Type.STRING },
        },
        required: ["readinessLabel", "strengths", "focusAreas", "nextActionTip"],
      },
    },
    required: [
      "confidenceScore",
      "grammarScore",
      "clarityScore",
      "overallScore",
      "betterVersion",
      "keyCorrection",
      "coachTip",
      "hasNextQuestion",
      "nextQuestion",
      "finalSummary",
    ],
  };

  const data = await generateStructuredWithFallback<{
    confidenceScore: number;
    grammarScore: number;
    clarityScore: number;
    overallScore: number;
    betterVersion: string;
    keyCorrection: string;
    coachTip: string;
    hasNextQuestion: boolean;
    nextQuestion: string;
    finalSummary: {
      readinessLabel: string;
      strengths: string[];
      focusAreas: string[];
      nextActionTip: string;
    };
  }>({
    getAi: params.getAi,
    rotateKey: params.rotateKey,
    models: params.models,
    prompt,
    systemInstruction,
    responseSchema: schema,
    maxOutputTokens: 1600,
  });

  const confidenceScore = clampScore(data.confidenceScore, 6);
  const grammarScore = clampScore(data.grammarScore, 6);
  const clarityScore = clampScore(data.clarityScore, 6);
  const computedAvg = Math.round(((confidenceScore + grammarScore + clarityScore) / 3) * 10) / 10;
  const overallScore = clampScore(data.overallScore, computedAvg);

  return {
    confidenceScore,
    grammarScore,
    clarityScore,
    overallScore,
    whatYouSaid: cleanAnswer,
    betterVersion: (data.betterVersion || cleanAnswer).trim(),
    keyCorrection: (data.keyCorrection || "").trim(),
    coachTip: (data.coachTip || "").trim(),
    nextQuestion: isFinalTurn ? null : (data.nextQuestion || "").trim() || null,
    finalSummary: isFinalTurn
      ? {
          readinessLabel: (data.finalSummary?.readinessLabel || "Good Progress").trim(),
          strengths: Array.isArray(data.finalSummary?.strengths)
            ? data.finalSummary.strengths.slice(0, 3).map(String)
            : [],
          focusAreas: Array.isArray(data.finalSummary?.focusAreas)
            ? data.finalSummary.focusAreas.slice(0, 3).map(String)
            : [],
          nextActionTip: (data.finalSummary?.nextActionTip || "").trim(),
        }
      : null,
    quota: params.quota,
  };
}
