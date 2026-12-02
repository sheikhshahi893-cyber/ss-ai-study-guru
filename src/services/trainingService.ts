import { auth } from "./firebaseService";
import { getApiUrl } from "../utils/apiUrl";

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

export interface TrainingStartResponse {
  question: string;
  warmTip: string;
  totalTurns: number;
  quota: TrainingQuotaStatus;
}

export interface TrainingEvaluationResponse {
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

export interface SavedTrainingRecord {
  id: string;
  track: TrainingTrackId;
  level: TrainingLevelId;
  topic: string;
  averageScore: number;
  readinessLabel: string;
  completedAt: string;
}

export class TrainingApiError extends Error {
  code?: string;
  status: number;
  quota?: TrainingQuotaStatus;

  constructor(message: string, status: number, code?: string, quota?: TrainingQuotaStatus) {
    super(message);
    this.status = status;
    this.code = code;
    this.quota = quota;
  }
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new TrainingApiError("Please sign in to access S.S AI Training Arena.", 401, "AUTH_REQUIRED");
  }
  const token = await currentUser.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function parseTrainingResponse<T>(res: Response): Promise<T> {
  const raw = await res.text();
  let parsed: any = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    if (res.status === 404) {
      throw new TrainingApiError(
        "Training Arena server route is not live yet on the backend. Please redeploy the server.",
        404,
        "ROUTE_NOT_DEPLOYED"
      );
    }
    throw new TrainingApiError(
      parsed?.error || "Unable to complete training request right now.",
      res.status,
      parsed?.code,
      parsed?.quota
    );
  }

  if (!parsed || typeof parsed !== "object") {
    throw new TrainingApiError("Unexpected response from training server.", res.status);
  }
  return parsed as T;
}

export async function fetchTrainingQuota(): Promise<TrainingQuotaStatus> {
  const headers = await getBearerHeaders();
  const res = await fetch(getApiUrl("/api/training/quota"), {
    method: "GET",
    headers,
  });
  const data = await parseTrainingResponse<{ quota: TrainingQuotaStatus }>(res);
  return data.quota;
}

export async function unlockTrainingWithAd(): Promise<TrainingQuotaStatus> {
  const headers = await getBearerHeaders();
  const res = await fetch(getApiUrl("/api/training/unlock-ad"), {
    method: "POST",
    headers,
    body: JSON.stringify({}),
  });
  const data = await parseTrainingResponse<{ granted: boolean; quota: TrainingQuotaStatus }>(res);
  return data.quota;
}

export async function startTrainingSession(params: {
  track: TrainingTrackId;
  level: TrainingLevelId;
  coachLang: CoachLanguageId;
  topic: string;
}): Promise<TrainingStartResponse> {
  const headers = await getBearerHeaders();
  const res = await fetch(getApiUrl("/api/training/start"), {
    method: "POST",
    headers,
    body: JSON.stringify(params),
  });
  return parseTrainingResponse<TrainingStartResponse>(res);
}

export async function submitTrainingAnswer(params: {
  track: TrainingTrackId;
  level: TrainingLevelId;
  coachLang: CoachLanguageId;
  topic: string;
  question: string;
  studentAnswer: string;
  turnNumber: number;
  totalTurns: number;
  history: Array<{ question: string; answer: string; score: number }>;
}): Promise<TrainingEvaluationResponse> {
  const headers = await getBearerHeaders();
  const res = await fetch(getApiUrl("/api/training/evaluate"), {
    method: "POST",
    headers,
    body: JSON.stringify(params),
  });
  return parseTrainingResponse<TrainingEvaluationResponse>(res);
}

const HISTORY_KEY_PREFIX = "ss_training_history_v1_";

export function loadTrainingHistory(uid: string): SavedTrainingRecord[] {
  if (!uid || typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${HISTORY_KEY_PREFIX}${uid}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function saveTrainingRecord(uid: string, record: SavedTrainingRecord): SavedTrainingRecord[] {
  if (!uid || typeof window === "undefined") return [];
  const current = loadTrainingHistory(uid);
  const updated = [record, ...current].slice(0, 12);
  try {
    localStorage.setItem(`${HISTORY_KEY_PREFIX}${uid}`, JSON.stringify(updated));
  } catch {}
  return updated;
}
