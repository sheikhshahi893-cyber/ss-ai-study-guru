import {
  collection,
  doc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { auth, db } from "./firebaseService";
import { getApiUrl } from "../utils/apiUrl";

export interface PdfChunkItem {
  chunkIndex: number;
  pageStart: number;
  pageEnd: number;
  text: string;
}

export interface PdfCitationItem {
  page: number;
  quote: string;
}

export interface PdfAskResponse {
  foundInDocument: boolean;
  answer: string;
  stepByStep: string[];
  example: string;
  referencedPages: number[];
  citations: PdfCitationItem[];
}

export interface PdfSummaryData {
  chapterSummary: string;
  importantConcepts: Array<{
    title: string;
    explanation: string;
    pages: number[];
  }>;
  shortRevisionNotes: Array<{
    note: string;
    page: number;
  }>;
  detailedStudyNotes: Array<{
    heading: string;
    content: string;
    example: string;
    pages: number[];
  }>;
}

export interface PdfQuizQuestionItem {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  pageRef: number;
}

export interface PdfQuizData {
  questions: PdfQuizQuestionItem[];
}

export interface PdfDocumentRecord {
  docId: string;
  userId: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  chunkCount: number;
  previewText: string;
  summaryData?: PdfSummaryData;
  quizData?: PdfQuizData;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PdfStudyMessageRecord {
  messageId: string;
  docId: string;
  userId: string;
  role: "user" | "assistant";
  mode: "qa" | "explain";
  content: string;
  foundInDocument: boolean;
  pageRefs: number[];
  citations: PdfCitationItem[];
  createdAtMs: number;
  // Ephemeral UI enrichment for structured step-by-step explanations
  stepByStep?: string[];
  example?: string;
}

export interface PdfUploadExtractionResult {
  fileName: string;
  fileSize: number;
  pageCount: number;
  chunkCount: number;
  usedOcrFallback?: boolean;
  previewText: string;
  chunks: PdfChunkItem[];
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof (val as { toMillis?: () => number }).toMillis === "function") {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }
  if (typeof val === "number") return val;
  return Date.now();
}

async function getBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please sign in to access your private AI PDF Study Assistant.");
  }
  return await user.getIdToken();
}

export const MAX_PDF_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export function validatePdfFile(file: File): string | null {
  const nameLower = file.name.toLowerCase();
  const isPdfType = file.type === "application/pdf" || file.type === "application/x-pdf" || nameLower.endsWith(".pdf");
  if (!isPdfType) {
    return "Invalid file format. Please select a PDF (.pdf) textbook, syllabus, or lecture notes file.";
  }
  if (file.size <= 0) {
    return "The selected PDF file appears to be empty.";
  }
  if (file.size > MAX_PDF_SIZE_BYTES) {
    return "PDF size exceeds 20 MB. Please upload a smaller chapter or compressed PDF.";
  }
  return null;
}

/**
 * Uploads a PDF to the authenticated Express backend with real upload progress
 * and extracts page-indexed chunks.
 */
export async function uploadAndExtractPdf(
  file: File,
  onProgress: (percent: number, stage: string) => void
): Promise<PdfUploadExtractionResult> {
  const validationError = validatePdfFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const token = await getBearerToken();
  const formData = new FormData();
  formData.append("file", file);

  return await new Promise<PdfUploadExtractionResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", getApiUrl("/api/pdf/upload"), true);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        const pct = Math.min(80, Math.round((evt.loaded / evt.total) * 80));
        onProgress(pct, "Uploading PDF securely...");
      }
    };

    xhr.upload.onload = () => {
      onProgress(85, "Extracting pages & building study index...");
    };

    xhr.onreadystatechange = () => {
      if (xhr.readyState !== XMLHttpRequest.DONE) return;
      try {
        const json = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        if (xhr.status >= 200 && xhr.status < 300 && json?.chunks) {
          onProgress(95, "Saving privately to your study library...");
          resolve(json as PdfUploadExtractionResult);
        } else {
          reject(new Error(json?.error || `Upload failed (status ${xhr.status}).`));
        }
      } catch {
        if (xhr.status === 404) {
          reject(
            new Error(
              "PDF backend endpoint not found (404). Please redeploy the Cloud Run backend server."
            )
          );
        } else {
          reject(
            new Error(
              `Server returned an unexpected response (HTTP ${xhr.status || "error"}) while processing this PDF.`
            )
          );
        }
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error during upload. Please check your internet connection."));
    };

    xhr.send(formData);
  });
}

export async function savePdfDocumentToFirestore(
  uid: string,
  extracted: PdfUploadExtractionResult
): Promise<PdfDocumentRecord> {
  const docId = `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docRef = doc(db, "users", uid, "pdf_documents", docId);

  const safeName = extracted.fileName.slice(0, 200) || "Study_Document.pdf";
  const safePreview = (extracted.previewText || "Uploaded PDF document").slice(0, 2000);

  await setDoc(docRef, {
    docId,
    userId: uid,
    fileName: safeName,
    fileSize: extracted.fileSize,
    pageCount: extracted.pageCount,
    chunkCount: extracted.chunks.length,
    previewText: safePreview,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Store chunks under the newly created parent document (satisfies Master Gate rule)
  for (let i = 0; i < extracted.chunks.length; i += 10) {
    const batch = extracted.chunks.slice(i, i + 10);
    await Promise.all(
      batch.map((c) => {
        const chunkId = `chunk_${c.chunkIndex}`;
        const chunkRef = doc(db, "users", uid, "pdf_documents", docId, "chunks", chunkId);
        return setDoc(chunkRef, {
          chunkId,
          docId,
          userId: uid,
          chunkIndex: c.chunkIndex,
          pageStart: c.pageStart,
          pageEnd: c.pageEnd,
          text: c.text.slice(0, 35000),
        });
      })
    );
  }

  const now = Date.now();
  return {
    docId,
    userId: uid,
    fileName: safeName,
    fileSize: extracted.fileSize,
    pageCount: extracted.pageCount,
    chunkCount: extracted.chunks.length,
    previewText: safePreview,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function listUserPdfDocuments(uid: string): Promise<PdfDocumentRecord[]> {
  const q = query(
    collection(db, "users", uid, "pdf_documents"),
    where("userId", "==", uid)
  );
  const snap = await getDocs(q);
  const docs: PdfDocumentRecord[] = snap.docs.map((d) => {
    const data = d.data();
    return {
      docId: String(data.docId || d.id),
      userId: String(data.userId || uid),
      fileName: String(data.fileName || "Document.pdf"),
      fileSize: Number(data.fileSize || 0),
      pageCount: Number(data.pageCount || 1),
      chunkCount: Number(data.chunkCount || 1),
      previewText: String(data.previewText || ""),
      summaryData: data.summaryData as PdfSummaryData | undefined,
      quizData: data.quizData as PdfQuizData | undefined,
      createdAtMs: toMillis(data.createdAt),
      updatedAtMs: toMillis(data.updatedAt),
    };
  });
  return docs.sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function loadPdfChunks(uid: string, docId: string): Promise<PdfChunkItem[]> {
  const q = query(
    collection(db, "users", uid, "pdf_documents", docId, "chunks"),
    where("userId", "==", uid)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        chunkIndex: Number(data.chunkIndex || 0),
        pageStart: Number(data.pageStart || 1),
        pageEnd: Number(data.pageEnd || 1),
        text: String(data.text || ""),
      };
    })
    .sort((a, b) => a.chunkIndex - b.chunkIndex);
}

export async function loadPdfMessages(uid: string, docId: string): Promise<PdfStudyMessageRecord[]> {
  const q = query(
    collection(db, "users", uid, "pdf_documents", docId, "messages"),
    where("userId", "==", uid)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        messageId: String(data.messageId || d.id),
        docId: String(data.docId || docId),
        userId: String(data.userId || uid),
        role: (data.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        mode: (data.mode === "explain" ? "explain" : "qa") as "qa" | "explain",
        content: String(data.content || ""),
        foundInDocument: data.foundInDocument !== false,
        pageRefs: Array.isArray(data.pageRefs) ? data.pageRefs.map(Number) : [],
        citations: Array.isArray(data.citations)
          ? data.citations.map((c: any) => ({
              page: Number(c?.page || 1),
              quote: String(c?.quote || ""),
            }))
          : [],
        createdAtMs: toMillis(data.createdAt),
      };
    })
    .sort((a, b) => a.createdAtMs - b.createdAtMs);
}

export async function savePdfMessage(
  uid: string,
  docId: string,
  params: {
    role: "user" | "assistant";
    mode: "qa" | "explain";
    content: string;
    foundInDocument: boolean;
    pageRefs: number[];
    citations: PdfCitationItem[];
  }
): Promise<PdfStudyMessageRecord> {
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const msgRef = doc(db, "users", uid, "pdf_documents", docId, "messages", messageId);
  const cleanPageRefs = Array.from(new Set(params.pageRefs.map(Number).filter((n) => n >= 1))).slice(0, 30);
  const cleanCitations = params.citations.slice(0, 15).map((c) => ({
    page: Number(c.page) || 1,
    quote: String(c.quote || "").slice(0, 320),
  }));
  const cleanContent = params.content.slice(0, 25000);

  await setDoc(msgRef, {
    messageId,
    docId,
    userId: uid,
    role: params.role,
    mode: params.mode,
    content: cleanContent,
    foundInDocument: params.foundInDocument,
    pageRefs: cleanPageRefs,
    citations: cleanCitations,
    createdAt: serverTimestamp(),
  });

  return {
    messageId,
    docId,
    userId: uid,
    role: params.role,
    mode: params.mode,
    content: cleanContent,
    foundInDocument: params.foundInDocument,
    pageRefs: cleanPageRefs,
    citations: cleanCitations,
    createdAtMs: Date.now(),
  };
}

export async function savePdfSummaryToFirestore(
  uid: string,
  docId: string,
  summaryData: PdfSummaryData
): Promise<void> {
  const docRef = doc(db, "users", uid, "pdf_documents", docId);
  await updateDoc(docRef, {
    summaryData,
    updatedAt: serverTimestamp(),
  });
}

export async function savePdfQuizToFirestore(
  uid: string,
  docId: string,
  quizData: PdfQuizData
): Promise<void> {
  const docRef = doc(db, "users", uid, "pdf_documents", docId);
  await updateDoc(docRef, {
    quizData,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePdfDocumentFromFirestore(uid: string, docId: string): Promise<void> {
  const chunksSnap = await getDocs(
    query(collection(db, "users", uid, "pdf_documents", docId, "chunks"), where("userId", "==", uid))
  );
  await Promise.all(chunksSnap.docs.map((d) => deleteDoc(d.ref)));

  const messagesSnap = await getDocs(
    query(collection(db, "users", uid, "pdf_documents", docId, "messages"), where("userId", "==", uid))
  );
  await Promise.all(messagesSnap.docs.map((d) => deleteDoc(d.ref)));

  await deleteDoc(doc(db, "users", uid, "pdf_documents", docId));
}

export async function askPdfQuestionApi(params: {
  fileName: string;
  pageCount: number;
  chunks: PdfChunkItem[];
  question: string;
  mode: "qa" | "explain";
  history: Array<{ role: string; content: string }>;
}): Promise<PdfAskResponse> {
  const token = await getBearerToken();
  const res = await fetch(getApiUrl("/api/pdf/ask"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "Failed to analyze PDF.");
  }
  return data as PdfAskResponse;
}

export async function generatePdfSummaryApi(params: {
  fileName: string;
  pageCount: number;
  chunks: PdfChunkItem[];
}): Promise<PdfSummaryData> {
  const token = await getBearerToken();
  const res = await fetch(getApiUrl("/api/pdf/summary"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "Failed to generate PDF summary.");
  }
  return data as PdfSummaryData;
}

export async function generatePdfQuizApi(params: {
  fileName: string;
  pageCount: number;
  chunks: PdfChunkItem[];
  numQuestions?: number;
  difficulty?: "intro" | "exam";
}): Promise<PdfQuizData> {
  const token = await getBearerToken();
  const res = await fetch(getApiUrl("/api/pdf/quiz"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || "Failed to generate practice quiz.");
  }
  return data as PdfQuizData;
}
