// Universal HD Studio Voice (TTS) & Native Android/Web Speech Mic Helper
// Tier 1: Chunked + Prefetched /api/tts Studio Audio (MP3) — works on Web + Android APK
// Tier 2: Android Native TextToSpeech (SSNativeVoice) with Highest-Quality Voice selection (Offline/Fallback)
// Tier 3: Web SpeechSynthesis with Google/Natural/Neural Voice selection
// Mic: Android SSNativeVoice -> Web SpeechRecognition -> MediaRecorder (/api/transcribe-audio) — ZERO popups

import { getApiUrl } from "./apiUrl";

interface SSNativeVoiceBridge {
  isAvailable?: () => boolean;
  speakText?: (text: string, langTag: string, rate: number, sessionId: string) => string;
  stopSpeaking?: () => void;
  startVoiceRecognition?: (langTag: string) => void;
  stopVoiceRecognition?: () => void;
}

declare global {
  interface Window {
    SSNativeVoice?: SSNativeVoiceBridge;
  }
}

export interface SpeakHdOptions {
  text: string;
  language?: string;
  speechCode?: string;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export interface VoiceListenOptions {
  speechCode?: string;
  onStart?: () => void;
  onResult: (transcript: string) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

let activePlaybackToken = 0;
let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeFetchController: AbortController | null = null;
let activeNativeTtsListener: ((ev: Event) => void) | null = null;

let activeWebRecognition: any = null;
let activeNativeVoiceCleanup: (() => void) | null = null;
let activeMediaRecorder: MediaRecorder | null = null;
let activeMediaStream: MediaStream | null = null;
let activeRecordTimer: ReturnType<typeof setTimeout> | null = null;
let speechRecBlockedInBrowser = false;

export function cleanTextForSpeech(rawText: string): string {
  if (!rawText) return "";
  return rawText
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/\$\$?/g, " ")
    .replace(/\\([a-zA-Z]+)/g, " $1 ")
    .replace(/[*#_~`>•|]/g, " ")
    .replace(/Answer\s*:\s*/gi, "Jawab: ")
    .replace(/Explain\s*:\s*/gi, "Wazahat: ")
    .replace(/Scoring \/ Exam Tip\s*:\s*/gi, "Exam Tip: ")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitSpeechChunks(text: string, maxLen = 175): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks: string[] = [];
  let remaining = clean;

  while (remaining.length > maxLen && chunks.length < 24) {
    const windowStr = remaining.slice(0, maxLen);
    let splitIdx = -1;

    for (let i = windowStr.length - 1; i >= Math.floor(maxLen * 0.45); i--) {
      const ch = windowStr[i];
      if (ch === "." || ch === "?" || ch === "!" || ch === "।" || ch === "۔" || ch === "\n") {
        splitIdx = i + 1;
        break;
      }
    }

    if (splitIdx === -1) {
      for (let i = windowStr.length - 1; i >= Math.floor(maxLen * 0.45); i--) {
        const ch = windowStr[i];
        if (ch === "," || ch === ";" || ch === "،" || ch === ":") {
          splitIdx = i + 1;
          break;
        }
      }
    }

    if (splitIdx === -1) {
      const lastSpace = windowStr.lastIndexOf(" ");
      splitIdx = lastSpace > 40 ? lastSpace + 1 : maxLen;
    }

    const piece = remaining.slice(0, splitIdx).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining && chunks.length < 24) {
    chunks.push(remaining.slice(0, maxLen).trim());
  }

  return chunks;
}

export function resolveSpeechLocale(language?: string, explicitSpeechCode?: string): string {
  if (explicitSpeechCode && explicitSpeechCode.trim()) {
    return explicitSpeechCode.trim();
  }
  const lower = String(language || "hinglish").toLowerCase();
  if (lower.includes("arabic")) return "ar-SA";
  if (lower.includes("hindi")) return "hi-IN";
  if (lower.includes("urdu") || lower.includes("kashmiri") || lower.includes("sindhi") || lower.includes("pashto")) {
    return "ur-PK";
  }
  if (lower.includes("bengali")) return "bn-IN";
  if (lower.includes("tamil")) return "ta-IN";
  if (lower.includes("telugu")) return "te-IN";
  if (lower.includes("gujarati")) return "gu-IN";
  if (lower.includes("marathi")) return "mr-IN";
  if (lower.includes("punjabi")) return "pa-IN";
  if (lower.includes("spanish")) return "es-ES";
  if (lower.includes("german")) return "de-DE";
  if (lower.includes("french")) return "fr-FR";
  if (lower.includes("hinglish")) return "hi-IN";
  return "en-IN";
}

function cleanupCurrentAudioElement(): void {
  if (activeAudioElement) {
    try {
      activeAudioElement.onended = null;
      activeAudioElement.onerror = null;
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioElement = null;
  }
  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {
      // ignore
    }
    activeAudioUrl = null;
  }
}

export function stopAllSpeech(): void {
  activePlaybackToken += 1;

  if (activeFetchController) {
    try {
      activeFetchController.abort();
    } catch {
      // ignore
    }
    activeFetchController = null;
  }

  cleanupCurrentAudioElement();

  if (typeof window !== "undefined") {
    if (activeNativeTtsListener) {
      window.removeEventListener("ss-tts-end", activeNativeTtsListener);
      activeNativeTtsListener = null;
    }

    try {
      window.SSNativeVoice?.stopSpeaking?.();
    } catch {
      // ignore
    }

    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

async function fetchHdTtsAudioBlob(
  chunk: string,
  language: string,
  speechCode: string,
  signal: AbortSignal
): Promise<Blob> {
  const res = await fetch(getApiUrl("/api/tts"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: chunk, language, speechCode }),
    signal,
  });
  if (!res.ok || !res.headers.get("content-type")?.includes("audio/")) {
    throw new Error("HD TTS unavailable");
  }
  const blob = await res.blob();
  if (!blob || blob.size === 0) {
    throw new Error("Empty HD audio");
  }
  return blob;
}

function playBlobOnce(blob: Blob, token: number, rate: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (token !== activePlaybackToken) {
      reject(new Error("aborted"));
      return;
    }
    cleanupCurrentAudioElement();

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = rate >= 0.7 && rate <= 1.4 ? rate : 1.0;
    activeAudioUrl = url;
    activeAudioElement = audio;

    audio.onended = () => {
      cleanupCurrentAudioElement();
      resolve();
    };
    audio.onerror = () => {
      cleanupCurrentAudioElement();
      reject(new Error("Audio playback failed"));
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((err) => {
        cleanupCurrentAudioElement();
        reject(err);
      });
    }
  });
}

function speakWithAndroidNativeBridge(
  text: string,
  speechCode: string,
  rate: number,
  token: number,
  onEnd?: () => void
): boolean {
  if (typeof window === "undefined" || !window.SSNativeVoice?.speakText) {
    return false;
  }

  const sessionId = `tts_${Date.now()}_${token}`;
  if (activeNativeTtsListener) {
    window.removeEventListener("ss-tts-end", activeNativeTtsListener);
    activeNativeTtsListener = null;
  }

  const handleEnd = (ev: Event) => {
    const customEv = ev as CustomEvent<{ sessionId?: string }>;
    if (customEv?.detail?.sessionId && customEv.detail.sessionId !== sessionId) return;
    window.removeEventListener("ss-tts-end", handleEnd);
    activeNativeTtsListener = null;
    if (token === activePlaybackToken) {
      onEnd?.();
    }
  };

  activeNativeTtsListener = handleEnd;
  window.addEventListener("ss-tts-end", handleEnd);

  const status = window.SSNativeVoice.speakText(text, speechCode, rate, sessionId);
  if (status && status.startsWith("ERR")) {
    window.removeEventListener("ss-tts-end", handleEnd);
    activeNativeTtsListener = null;
    return false;
  }
  return true;
}

function speakWithBrowserSynthesis(
  text: string,
  speechCode: string,
  rate: number,
  token: number,
  onEnd?: () => void
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate >= 0.6 && rate <= 1.5 ? rate : 0.96;
    utterance.pitch = 1.02;
    utterance.lang = speechCode;

    const voices = window.speechSynthesis.getVoices();
    const shortLang = speechCode.toLowerCase().slice(0, 2);

    let bestVoice = voices.find(
      (v) =>
        (v.name.includes("Google") ||
          v.name.includes("Natural") ||
          v.name.includes("Neural") ||
          v.name.includes("Online")) &&
        v.lang.toLowerCase().startsWith(shortLang)
    );
    if (!bestVoice) {
      bestVoice = voices.find((v) => v.lang.toLowerCase().startsWith(shortLang));
    }
    if (!bestVoice && (shortLang === "ur" || shortLang === "hi")) {
      bestVoice = voices.find(
        (v) => v.lang.toLowerCase().includes("hi") || v.lang.toLowerCase().includes("ur")
      );
    }
    if (bestVoice) {
      utterance.voice = bestVoice;
    }

    utterance.onend = () => {
      if (token === activePlaybackToken) onEnd?.();
    };
    utterance.onerror = () => {
      if (token === activePlaybackToken) onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays crisp HD Studio Voice across Web & Android APK with automatic
 * chunking, background lookahead prefetching, and native offline fallback.
 */
export async function speakWithHdVoice(options: SpeakHdOptions): Promise<void> {
  const {
    text,
    language = "hinglish",
    speechCode,
    rate = 0.98,
    onStart,
    onEnd,
    onError,
  } = options;

  stopAllSpeech();
  const token = ++activePlaybackToken;
  const cleanText = cleanTextForSpeech(text);
  if (!cleanText) {
    onEnd?.();
    return;
  }

  const locale = resolveSpeechLocale(language, speechCode);
  const chunks = splitSpeechChunks(cleanText, 175);
  const controller = new AbortController();
  activeFetchController = controller;

  onStart?.();

  try {
    let nextPromise: Promise<Blob> | null = fetchHdTtsAudioBlob(
      chunks[0],
      language,
      locale,
      controller.signal
    );

    for (let i = 0; i < chunks.length; i++) {
      if (token !== activePlaybackToken) return;

      const currentBlob = await nextPromise!;
      if (token !== activePlaybackToken) return;

      if (i + 1 < chunks.length) {
        nextPromise = fetchHdTtsAudioBlob(
          chunks[i + 1],
          language,
          locale,
          controller.signal
        );
      } else {
        nextPromise = null;
      }

      await playBlobOnce(currentBlob, token, rate);
    }

    if (token === activePlaybackToken) {
      onEnd?.();
    }
    return;
  } catch (err: any) {
    if (token !== activePlaybackToken || err?.name === "AbortError" || err?.message === "aborted") {
      return;
    }
    const handledNative = speakWithAndroidNativeBridge(cleanText, locale, rate, token, onEnd);
    if (handledNative) return;

    const handledBrowser = speakWithBrowserSynthesis(cleanText, locale, rate, token, onEnd);
    if (handledBrowser) return;

    onError?.("Voice playback unavailable on this device.");
    onEnd?.();
  }
}

function cleanupMediaStreams(): void {
  if (activeRecordTimer) {
    clearTimeout(activeRecordTimer);
    activeRecordTimer = null;
  }
  if (activeMediaStream) {
    try {
      activeMediaStream.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    activeMediaStream = null;
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(blob);
  });
}

async function startMediaRecorderFallback(options: VoiceListenOptions): Promise<void> {
  const { speechCode = "en-IN", onStart, onResult, onEnd } = options;

  if (
    typeof window === "undefined" ||
    typeof MediaRecorder === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    onEnd?.();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    activeMediaStream = stream;

    const candidateMimes = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "",
    ];
    const selectedMime = candidateMimes.find((m) => !m || MediaRecorder.isTypeSupported(m)) || "";
    const recorder = selectedMime
      ? new MediaRecorder(stream, { mimeType: selectedMime })
      : new MediaRecorder(stream);

    const chunks: BlobPart[] = [];
    activeMediaRecorder = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    recorder.onstop = async () => {
      activeMediaRecorder = null;
      cleanupMediaStreams();
      try {
        if (chunks.length > 0) {
          const mime = recorder.mimeType || selectedMime || "audio/webm";
          const audioBlob = new Blob(chunks, { type: mime });
          if (audioBlob.size > 400) {
            const base64 = await blobToBase64(audioBlob);
            const res = await fetch(getApiUrl("/api/transcribe-audio"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: mime,
                speechCode,
              }),
            });
            if (res.ok) {
              const data = await res.json();
              const text = String(data?.transcript || "").trim();
              if (text) {
                onResult(text);
              }
            }
          }
        }
      } catch {
        // Silent failure — never show intrusive popups
      } finally {
        onEnd?.();
      }
    };

    recorder.onerror = () => {
      activeMediaRecorder = null;
      cleanupMediaStreams();
      onEnd?.();
    };

    onStart?.();
    recorder.start();

    // Auto-finish after 10 seconds if user doesn't tap stop first
    activeRecordTimer = setTimeout(() => {
      try {
        if (activeMediaRecorder && activeMediaRecorder.state !== "inactive") {
          activeMediaRecorder.stop();
        }
      } catch {
        // ignore
      }
    }, 10000);
  } catch {
    cleanupMediaStreams();
    onEnd?.();
  }
}

export function stopVoiceListening(): void {
  if (activeNativeVoiceCleanup) {
    try {
      activeNativeVoiceCleanup();
    } catch {
      // ignore
    }
    activeNativeVoiceCleanup = null;
  }

  if (typeof window !== "undefined") {
    try {
      window.SSNativeVoice?.stopVoiceRecognition?.();
    } catch {
      // ignore
    }
  }

  if (activeWebRecognition) {
    try {
      activeWebRecognition.stop();
    } catch {
      // ignore
    }
    activeWebRecognition = null;
  }

  if (activeMediaRecorder) {
    try {
      if (activeMediaRecorder.state !== "inactive") {
        // Stopping triggers onstop -> transcribes captured speech -> calls onEnd
        activeMediaRecorder.stop();
        return;
      }
    } catch {
      // ignore
    }
    activeMediaRecorder = null;
  }
  cleanupMediaStreams();
}

export function startVoiceListening(options: VoiceListenOptions): void {
  const { speechCode = "en-IN", onStart, onResult, onEnd } = options;

  stopVoiceListening();

  // Path 1: Native Android APK Bridge (uses SpeechRecognizer + Runtime Mic Permission + Google Dialog fallback)
  if (typeof window !== "undefined" && window.SSNativeVoice?.startVoiceRecognition) {
    let finished = false;

    const cleanup = () => {
      window.removeEventListener("ss-voice-start", handleStart);
      window.removeEventListener("ss-voice-result", handleResult);
      window.removeEventListener("ss-voice-error", handleError);
      window.removeEventListener("ss-voice-end", handleEnd);
      if (activeNativeVoiceCleanup === cleanup) {
        activeNativeVoiceCleanup = null;
      }
    };

    const handleStart = () => {
      if (!finished) onStart?.();
    };

    const handleResult = (ev: Event) => {
      const detail = (ev as CustomEvent<{ text?: string }>)?.detail;
      const transcript = detail?.text?.trim();
      if (transcript && !finished) {
        onResult(transcript);
      }
    };

    const handleError = () => {
      // Silent end on cancel/error — zero annoying popups
    };

    const handleEnd = () => {
      if (finished) return;
      finished = true;
      cleanup();
      onEnd?.();
    };

    activeNativeVoiceCleanup = cleanup;
    window.addEventListener("ss-voice-start", handleStart);
    window.addEventListener("ss-voice-result", handleResult);
    window.addEventListener("ss-voice-error", handleError);
    window.addEventListener("ss-voice-end", handleEnd);

    window.SSNativeVoice.startVoiceRecognition(speechCode);
    return;
  }

  // Path 2: Browser Web Speech API (Chrome / Edge / Mobile Chrome), with automatic MediaRecorder fallback
  const SpeechRec =
    typeof window !== "undefined"
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  if (!SpeechRec || speechRecBlockedInBrowser) {
    void startMediaRecorderFallback(options);
    return;
  }

  try {
    const rec = new SpeechRec();
    rec.lang = speechCode;
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    let gotResult = false;
    let switchingToMediaFallback = false;

    rec.onstart = () => onStart?.();
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim() || "";
      if (transcript) {
        gotResult = true;
        onResult(transcript);
      }
    };
    rec.onerror = (event: any) => {
      activeWebRecognition = null;
      const errType = String(event?.error || "");
      if (
        !gotResult &&
        (errType === "service-not-allowed" ||
          errType === "not-allowed" ||
          errType === "audio-capture" ||
          errType === "network")
      ) {
        speechRecBlockedInBrowser = true;
        switchingToMediaFallback = true;
        void startMediaRecorderFallback(options);
      }
    };
    rec.onend = () => {
      activeWebRecognition = null;
      if (!switchingToMediaFallback) {
        onEnd?.();
      }
    };

    activeWebRecognition = rec;
    rec.start();
  } catch {
    activeWebRecognition = null;
    speechRecBlockedInBrowser = true;
    void startMediaRecorderFallback(options);
  }
}
