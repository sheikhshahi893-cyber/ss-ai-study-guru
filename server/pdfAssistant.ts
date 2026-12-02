import fs from "fs";
import path from "path";
import type { Request, Response, NextFunction } from "express";
import type { GoogleGenAI } from "@google/genai";
import firebaseAppletConfig from "../firebase-applet-config.json";

export interface PdfPageText {
  pageNumber: number;
  text: string;
}

export interface PdfChunkRecord {
  chunkIndex: number;
  pageStart: number;
  pageEnd: number;
  text: string;
}

export interface PdfCitation {
  page: number;
  quote: string;
}

export interface PdfAskResult {
  foundInDocument: boolean;
  answer: string;
  stepByStep: string[];
  example: string;
  referencedPages: number[];
  citations: PdfCitation[];
}

export interface PdfSummaryResult {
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

export interface PdfQuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  pageRef: number;
}

export interface PdfQuizResult {
  questions: PdfQuizQuestion[];
}

export interface AuthenticatedFirebaseUser {
  uid: string;
  email: string | null;
}

let cachedFirebaseApiKey: string | null = null;

function getFirebaseWebApiKey(): string {
  if (cachedFirebaseApiKey !== null) return cachedFirebaseApiKey;
  if (typeof firebaseAppletConfig?.apiKey === "string" && firebaseAppletConfig.apiKey.trim()) {
    cachedFirebaseApiKey = firebaseAppletConfig.apiKey.trim();
    return cachedFirebaseApiKey;
  }
  if (typeof process.env.FIREBASE_WEB_API_KEY === "string" && process.env.FIREBASE_WEB_API_KEY.trim()) {
    cachedFirebaseApiKey = process.env.FIREBASE_WEB_API_KEY.trim();
    return cachedFirebaseApiKey;
  }
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      cachedFirebaseApiKey = typeof parsed?.apiKey === "string" ? parsed.apiKey.trim() : "";
      return cachedFirebaseApiKey;
    }
  } catch {
    // Ignore config read error
  }
  cachedFirebaseApiKey = "";
  return "";
}

/**
 * Verifies a Firebase Auth ID token via Google Identity Toolkit accounts:lookup.
 * Enforces real server-side authentication on all protected PDF routes.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<AuthenticatedFirebaseUser | null> {
  const cleanToken = idToken.trim();
  if (!cleanToken) return null;

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: cleanToken }),
      }
    );

    if (!response.ok) return null;
    const data = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; disabled?: boolean }>;
    };
    const user = data?.users?.[0];
    if (!user?.localId || user.disabled) return null;

    return {
      uid: user.localId,
      email: user.email || null,
    };
  } catch {
    return null;
  }
}

export async function requireFirebaseAuth(
  req: Request & { firebaseUser?: AuthenticatedFirebaseUser },
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    const featureName = req.path.startsWith("/api/training")
      ? "S.S AI Training Arena"
      : "AI PDF Study Assistant";
    res.status(401).json({ error: `Authentication required. Please sign in to use ${featureName}.` });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const user = await verifyFirebaseIdToken(token);
  if (!user) {
    res.status(401).json({ error: "Your session expired or is invalid. Please sign in again." });
    return;
  }

  req.firebaseUser = user;
  next();
}

export function isPdfMagicHeader(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

function normalizePageText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts per-page text from a PDF buffer using unpdf (serverless PDF.js),
 * with an optional Gemini multimodal fallback for short scanned PDFs.
 */
export async function extractPdfPagesFromBuffer(
  buffer: Buffer,
  aiClient?: GoogleGenAI | null
): Promise<{ pageCount: number; pages: PdfPageText[]; usedOcrFallback: boolean }> {
  if (!isPdfMagicHeader(buffer)) {
    throw new Error("Invalid PDF file. Please upload a valid .pdf document.");
  }

  const { extractText } = await import("unpdf");
  const result = await extractText(new Uint8Array(buffer), { mergePages: false });

  const rawPages = Array.isArray(result.text)
    ? result.text
    : [String(result.text || "")];
  const totalPages = Math.max(result.totalPages || rawPages.length || 1, 1);

  const pages: PdfPageText[] = rawPages.map((txt, idx) => ({
    pageNumber: idx + 1,
    text: normalizePageText(String(txt || "")),
  }));

  const combinedLength = pages.reduce((sum, p) => sum + p.text.length, 0);
  if (combinedLength >= 40) {
    return {
      pageCount: totalPages,
      pages: pages.filter((p) => p.text.length > 0),
      usedOcrFallback: false,
    };
  }

  // Fallback for small scanned PDFs (up to 8 MB) via Gemini PDF understanding
  if (aiClient && buffer.length <= 8 * 1024 * 1024) {
    try {
      const response = await aiClient.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: buffer.toString("base64"),
            },
          },
          {
            text: "Extract the readable academic text from this PDF page by page. Format strictly with [Page 1], [Page 2], etc. headings before each page's text. Output ONLY the extracted text.",
          },
        ],
        config: { maxOutputTokens: 6000, temperature: 0.1 },
      });

      const ocrText = (response.text || "").trim();
      if (ocrText.length >= 40) {
        const parsedPages = parsePageMarkers(ocrText);
        if (parsedPages.length > 0) {
          return {
            pageCount: Math.max(totalPages, parsedPages.length),
            pages: parsedPages,
            usedOcrFallback: true,
          };
        }
      }
    } catch {
      // Fall through to helpful error below
    }
  }

  throw new Error(
    "This PDF appears to be an unreadable image-only scan or encrypted document. Please upload a text-selectable PDF textbook or lecture notes."
  );
}

function parsePageMarkers(text: string): PdfPageText[] {
  const regex = /\[Page\s+(\d+)\]/gi;
  const matches: Array<{ pageNumber: number; index: number; endIndex: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    matches.push({
      pageNumber: Number(match[1]),
      index: match.index,
      endIndex: regex.lastIndex,
    });
  }
  if (matches.length === 0) {
    return [{ pageNumber: 1, text: normalizePageText(text) }];
  }
  const pages: PdfPageText[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].endIndex;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const slice = normalizePageText(text.slice(start, end));
    if (slice) {
      pages.push({ pageNumber: matches[i].pageNumber, text: slice });
    }
  }
  return pages;
}

/**
 * Splits extracted PDF pages into bounded Firestore-friendly chunks (~12KB–24KB each)
 * while preserving exact [Page N] markers inside every chunk.
 */
export function chunkPdfPages(
  pages: PdfPageText[],
  maxChunkChars: number = 14000
): PdfChunkRecord[] {
  const chunks: PdfChunkRecord[] = [];
  let currentText = "";
  let currentStartPage: number | null = null;
  let currentEndPage = 1;

  const pushChunk = () => {
    const trimmed = currentText.trim();
    if (!trimmed || currentStartPage === null) return;
    chunks.push({
      chunkIndex: chunks.length,
      pageStart: currentStartPage,
      pageEnd: currentEndPage,
      text: trimmed.slice(0, 34000),
    });
    currentText = "";
    currentStartPage = null;
  };

  for (const page of pages) {
    if (!page.text) continue;
    const pageHeader = `[Page ${page.pageNumber}]\n`;

    // If a single page is very large, split it cleanly across multiple chunks
    if (pageHeader.length + page.text.length > maxChunkChars) {
      pushChunk();
      const sliceLimit = Math.max(maxChunkChars - pageHeader.length, 4000);
      for (let offset = 0; offset < page.text.length; offset += sliceLimit) {
        const segment = page.text.slice(offset, offset + sliceLimit).trim();
        if (segment) {
          chunks.push({
            chunkIndex: chunks.length,
            pageStart: page.pageNumber,
            pageEnd: page.pageNumber,
            text: `${pageHeader}${segment}`.slice(0, 34000),
          });
        }
      }
      continue;
    }

    const block = `${pageHeader}${page.text}\n\n`;
    if (currentText.length + block.length > maxChunkChars && currentText.length > 0) {
      pushChunk();
    }

    if (currentStartPage === null) {
      currentStartPage = page.pageNumber;
    }
    currentEndPage = page.pageNumber;
    currentText += block;
  }

  pushChunk();
  return chunks;
}

const STOP_WORDS = new Set([
  "the", "is", "at", "which", "on", "a", "an", "and", "or", "for", "of", "to",
  "in", "with", "from", "by", "about", "what", "why", "how", "when", "where",
  "who", "this", "that", "these", "those", "are", "was", "were", "be", "been",
  "can", "could", "should", "would", "do", "does", "did", "explain", "summary",
  "pdf", "document", "page", "pages", "please", "tell", "me", "give"
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function expandChunksToPages(chunks: PdfChunkRecord[]): PdfPageText[] {
  const pageMap = new Map<number, string>();
  for (const chunk of chunks) {
    const parsed = parsePageMarkers(chunk.text);
    for (const p of parsed) {
      const existing = pageMap.get(p.pageNumber);
      pageMap.set(p.pageNumber, existing ? `${existing}\n${p.text}` : p.text);
    }
  }
  return Array.from(pageMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([pageNumber, text]) => ({ pageNumber, text }));
}

/**
 * Retrieves the most relevant pages from chunked PDF content for a student's question.
 */
export function retrieveRelevantPages(
  chunks: PdfChunkRecord[],
  query: string,
  maxContextChars: number = 40000
): { contextText: string; candidatePages: number[] } {
  const pages = expandChunksToPages(chunks);
  if (pages.length === 0) {
    return { contextText: "", candidatePages: [] };
  }

  const queryTokens = tokenize(query);
  const queryLower = query.toLowerCase().trim();

  // Check if user explicitly asked about a specific page number (e.g., "page 5")
  const explicitPageMatches = Array.from(queryLower.matchAll(/\bpage\s*(\d+)\b/g)).map((m) =>
    Number(m[1])
  );

  const scored = pages.map((p, idx) => {
    const lower = p.text.toLowerCase();
    let score = 0;

    if (explicitPageMatches.includes(p.pageNumber)) {
      score += 100;
    }
    if (queryLower.length >= 6 && lower.includes(queryLower)) {
      score += 30;
    }
    for (const tok of queryTokens) {
      if (lower.includes(tok)) {
        const occurrences = lower.split(tok).length - 1;
        score += Math.min(occurrences, 5) * 3 + 2;
      }
    }
    return { ...p, idx, score };
  });

  const hasMatches = scored.some((s) => s.score > 0);
  let selectedIndices = new Set<number>();

  if (hasMatches) {
    const ranked = [...scored].sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber);
    for (const item of ranked.slice(0, 8)) {
      if (item.score <= 0) break;
      selectedIndices.add(item.idx);
      if (item.idx + 1 < pages.length) selectedIndices.add(item.idx + 1);
    }
  }

  // Always add broad coverage if little was selected (e.g., general overview query)
  if (selectedIndices.size === 0) {
    const step = Math.max(1, Math.floor(pages.length / 8));
    for (let i = 0; i < pages.length && selectedIndices.size < 10; i += step) {
      selectedIndices.add(i);
    }
  }

  const ordered = Array.from(selectedIndices)
    .sort((a, b) => a - b)
    .map((idx) => pages[idx]);

  let contextText = "";
  const candidatePages: number[] = [];
  for (const p of ordered) {
    const block = `[Page ${p.pageNumber}]\n${p.text}\n\n`;
    if (contextText.length + block.length > maxContextChars && contextText.length > 0) {
      break;
    }
    contextText += block;
    candidatePages.push(p.pageNumber);
  }

  return { contextText: contextText.trim(), candidatePages };
}

/**
 * Samples representative pages across beginning, middle, and end for Summaries & Quizzes.
 */
export function sampleRepresentativePages(
  chunks: PdfChunkRecord[],
  maxContextChars: number = 48000
): { contextText: string; sampledPages: number[] } {
  const pages = expandChunksToPages(chunks);
  if (pages.length === 0) {
    return { contextText: "", sampledPages: [] };
  }

  const totalChars = pages.reduce((acc, p) => acc + p.text.length, 0);
  let selected: PdfPageText[];

  if (totalChars <= maxContextChars) {
    selected = pages;
  } else {
    const step = Math.max(1, Math.ceil(pages.length / 16));
    selected = pages.filter((_, idx) => idx === 0 || idx === pages.length - 1 || idx % step === 0);
  }

  let contextText = "";
  const sampledPages: number[] = [];
  for (const p of selected) {
    const block = `[Page ${p.pageNumber}]\n${p.text}\n\n`;
    if (contextText.length + block.length > maxContextChars && contextText.length > 0) {
      break;
    }
    contextText += block;
    sampledPages.push(p.pageNumber);
  }

  return { contextText: contextText.trim(), sampledPages };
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

export async function runPdfQaWithAi(params: {
  getAi: () => GoogleGenAI | null;
  rotateKey: () => void;
  models: string[];
  fileName: string;
  pageCount: number;
  chunks: PdfChunkRecord[];
  question: string;
  mode: "qa" | "explain";
  history?: Array<{ role: string; content: string }>;
}): Promise<PdfAskResult> {
  const { getAi, rotateKey, models, fileName, pageCount, chunks, question, mode, history = [] } = params;

  const historyKeywords = history.slice(-2).map((h) => h.content).join(" ");
  const { contextText } = retrieveRelevantPages(chunks, `${question} ${historyKeywords}`);

  if (!contextText) {
    return {
      foundInDocument: false,
      answer: `No readable text was extracted from "${fileName}". Please re-upload a text-based PDF.`,
      stepByStep: [],
      example: "",
      referencedPages: [],
      citations: [],
    };
  }

  const recentHistory = history
    .slice(-6)
    .map((m) => `${m.role === "user" ? "Student" : "Assistant"}: ${m.content.slice(0, 600)}`)
    .join("\n");

  const modeInstruction =
    mode === "explain"
      ? `MODE: SIMPLE STEP-BY-STEP EXPLANATION FOR USA COLLEGE STUDENTS.
Explain the requested concept from the PDF in clear, plain English.
Provide numbered step-by-step reasoning in "stepByStep" and a concrete, relatable academic/real-world example in "example" grounded in the PDF.`
      : `MODE: DIRECT DOCUMENT Q&A FOR USA COLLEGE STUDENTS.
Answer accurately and concisely using ONLY facts present in the provided PDF excerpts. You may include key steps in "stepByStep" or a helpful "example" if present in the PDF.`;

  const systemInstruction = `You are "S.S AI Study Guru — AI PDF Study Assistant", built for USA college and university students.
${modeInstruction}

CRITICAL GROUNDING & CITATION MANDATES:
1. Base your answer STRICTLY on the provided excerpts from "${fileName}" (${pageCount} pages total).
2. Cite the exact page numbers using the [Page N] markers present in the excerpts.
3. If the answer is NOT contained in the provided PDF excerpts, set "foundInDocument": false, keep "referencedPages": [], "citations": [], and clearly state in "answer": "This answer is not available in the uploaded PDF (${fileName}). Try asking about topics covered inside this document."
4. NEVER fabricate page numbers or invent quotes not in the text.

Return ONLY valid JSON matching this schema:
{
  "foundInDocument": true,
  "answer": "Clear academic answer grounded in the PDF",
  "stepByStep": ["Step 1: ...", "Step 2: ..."],
  "example": "Concrete example illustrating the concept (or empty string if none)",
  "referencedPages": [1, 3],
  "citations": [
    { "page": 1, "quote": "Short exact phrase or sentence from that page" }
  ]
}`;

  const prompt = `Document: "${fileName}" (${pageCount} pages)

${recentHistory ? `Recent Conversation:\n${recentHistory}\n\n` : ""}Relevant PDF Excerpts:
${contextText}

Student Question: "${question}"

Respond ONLY with valid JSON.`;

  for (const modelName of models) {
    const ai = getAi();
    if (!ai) break;
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.2,
          maxOutputTokens: 2000,
        },
      });
      if (response.text) {
        const parsed = parseJsonSafe<Partial<PdfAskResult>>(response.text);
        if (parsed && typeof parsed.answer === "string" && parsed.answer.trim()) {
          const validPages = Array.isArray(parsed.referencedPages)
            ? Array.from(
                new Set(
                  parsed.referencedPages
                    .map((n) => Number(n))
                    .filter((n) => Number.isInteger(n) && n >= 1 && n <= pageCount)
                )
              ).slice(0, 15)
            : [];

          const validCitations = Array.isArray(parsed.citations)
            ? parsed.citations
                .filter((c) => c && typeof c.quote === "string" && Number(c.page) >= 1)
                .map((c) => ({
                  page: Math.min(Math.max(1, Math.round(Number(c.page))), pageCount),
                  quote: String(c.quote).slice(0, 320),
                }))
                .slice(0, 6)
            : [];

          return {
            foundInDocument: parsed.foundInDocument !== false,
            answer: parsed.answer.trim(),
            stepByStep: Array.isArray(parsed.stepByStep)
              ? parsed.stepByStep.map((s) => String(s)).filter(Boolean).slice(0, 10)
              : [],
            example: typeof parsed.example === "string" ? parsed.example.trim() : "",
            referencedPages: parsed.foundInDocument === false ? [] : validPages,
            citations: parsed.foundInDocument === false ? [] : validCitations,
          };
        }
      }
    } catch (err: any) {
      const isRateLimit = err?.status === 429 || String(err?.message || "").includes("429");
      if (isRateLimit) rotateKey();
    }
  }

  throw new Error("AI PDF analysis is temporarily busy. Please try again in a few seconds.");
}

export async function runPdfSummaryWithAi(params: {
  getAi: () => GoogleGenAI | null;
  rotateKey: () => void;
  models: string[];
  fileName: string;
  pageCount: number;
  chunks: PdfChunkRecord[];
}): Promise<PdfSummaryResult> {
  const { getAi, rotateKey, models, fileName, pageCount, chunks } = params;
  const { contextText } = sampleRepresentativePages(chunks);

  if (!contextText) {
    throw new Error("No extracted PDF text available to summarize.");
  }

  const systemInstruction = `You are a USA College & University Study Architect for "S.S AI Study Guru".
Analyze the provided excerpts from "${fileName}" (${pageCount} pages) and generate structured college-grade revision materials in clear English.
Every concept, revision bullet, and study note must be strictly grounded in the document with accurate page references from [Page N].

Return ONLY valid JSON matching this schema:
{
  "chapterSummary": "Cohesive 1-2 paragraph executive summary of the document/chapter",
  "importantConcepts": [
    {
      "title": "Concept Name",
      "explanation": "Clear explanation with key definitions",
      "pages": [1, 2]
    }
  ],
  "shortRevisionNotes": [
    {
      "note": "High-yield bullet takeaway for quick exam review",
      "page": 3
    }
  ],
  "detailedStudyNotes": [
    {
      "heading": "Major Section / Topic Heading",
      "content": "Detailed, structured college-level notes explaining mechanisms, formulas, or arguments",
      "example": "Concrete example or application from the material",
      "pages": [4, 5]
    }
  ]
}`;

  const prompt = `Document: "${fileName}" (${pageCount} pages)

Document Excerpts:
${contextText}

Generate the complete Summary, Important Concepts, Short Revision Notes, and Detailed Study Notes. Respond ONLY with valid JSON.`;

  for (const modelName of models) {
    const ai = getAi();
    if (!ai) break;
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.25,
          maxOutputTokens: 3000,
        },
      });
      if (response.text) {
        const parsed = parseJsonSafe<Partial<PdfSummaryResult>>(response.text);
        if (parsed && typeof parsed.chapterSummary === "string" && parsed.chapterSummary.trim()) {
          return {
            chapterSummary: parsed.chapterSummary.trim(),
            importantConcepts: Array.isArray(parsed.importantConcepts)
              ? parsed.importantConcepts.slice(0, 12).map((c) => ({
                  title: String(c?.title || "Key Concept").slice(0, 140),
                  explanation: String(c?.explanation || "").slice(0, 800),
                  pages: Array.isArray(c?.pages)
                    ? c.pages.map(Number).filter((n) => n >= 1 && n <= pageCount).slice(0, 6)
                    : [],
                }))
              : [],
            shortRevisionNotes: Array.isArray(parsed.shortRevisionNotes)
              ? parsed.shortRevisionNotes.slice(0, 15).map((n) => ({
                  note: String(n?.note || "").slice(0, 400),
                  page: Math.min(Math.max(1, Number(n?.page) || 1), pageCount),
                }))
              : [],
            detailedStudyNotes: Array.isArray(parsed.detailedStudyNotes)
              ? parsed.detailedStudyNotes.slice(0, 10).map((d) => ({
                  heading: String(d?.heading || "Section Notes").slice(0, 140),
                  content: String(d?.content || "").slice(0, 1600),
                  example: String(d?.example || "").slice(0, 600),
                  pages: Array.isArray(d?.pages)
                    ? d.pages.map(Number).filter((n) => n >= 1 && n <= pageCount).slice(0, 6)
                    : [],
                }))
              : [],
          };
        }
      }
    } catch (err: any) {
      const isRateLimit = err?.status === 429 || String(err?.message || "").includes("429");
      if (isRateLimit) rotateKey();
    }
  }

  throw new Error("Could not generate PDF summary right now. Please try again.");
}

export async function runPdfQuizWithAi(params: {
  getAi: () => GoogleGenAI | null;
  rotateKey: () => void;
  models: string[];
  fileName: string;
  pageCount: number;
  chunks: PdfChunkRecord[];
  numQuestions?: number;
  difficulty?: "intro" | "exam";
}): Promise<PdfQuizResult> {
  const {
    getAi,
    rotateKey,
    models,
    fileName,
    pageCount,
    chunks,
    numQuestions = 5,
    difficulty = "exam",
  } = params;
  const safeCount = Math.min(Math.max(Number(numQuestions) || 5, 3), 10);
  const { contextText } = sampleRepresentativePages(chunks);

  if (!contextText) {
    throw new Error("No extracted PDF text available to create a quiz.");
  }

  const systemInstruction = `You are a USA College & University Exam Question Designer for "S.S AI Study Guru".
Create ${safeCount} high-quality Multiple-Choice Questions (${difficulty === "intro" ? "Foundational Comprehension" : "College Exam Level"}) strictly from the provided PDF excerpts of "${fileName}".
Each question MUST have exactly 4 distinct options, a valid correctIndex (0..3), a clear explanation citing why the answer is right, and the exact pageRef integer from [Page N].

Return ONLY valid JSON:
{
  "questions": [
    {
      "id": 1,
      "question": "Clear academic question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why Option A is correct based on the PDF",
      "pageRef": 2
    }
  ]
}`;

  const prompt = `Document: "${fileName}" (${pageCount} pages)

Document Excerpts:
${contextText}

Create ${safeCount} MCQ questions grounded strictly in these pages. Respond ONLY with valid JSON.`;

  for (const modelName of models) {
    const ai = getAi();
    if (!ai) break;
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.3,
          maxOutputTokens: 2800,
        },
      });
      if (response.text) {
        const parsed = parseJsonSafe<Partial<PdfQuizResult>>(response.text);
        if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          const cleanQuestions: PdfQuizQuestion[] = parsed.questions
            .filter((q) => q && typeof q.question === "string" && Array.isArray(q.options) && q.options.length >= 2)
            .slice(0, safeCount)
            .map((q, idx) => {
              const opts = q.options.slice(0, 4).map((o) => String(o).slice(0, 300));
              while (opts.length < 4) opts.push("None of the above");
              const cIdx = Number(q.correctIndex);
              return {
                id: idx + 1,
                question: String(q.question).slice(0, 500),
                options: opts,
                correctIndex: Number.isInteger(cIdx) && cIdx >= 0 && cIdx < 4 ? cIdx : 0,
                explanation: String(q.explanation || "Verified from uploaded document.").slice(0, 700),
                pageRef: Math.min(Math.max(1, Math.round(Number(q.pageRef) || 1)), pageCount),
              };
            });

          if (cleanQuestions.length > 0) {
            return { questions: cleanQuestions };
          }
        }
      }
    } catch (err: any) {
      const isRateLimit = err?.status === 429 || String(err?.message || "").includes("429");
      if (isRateLimit) rotateKey();
    }
  }

  throw new Error("Could not generate practice quiz right now. Please try again.");
}
