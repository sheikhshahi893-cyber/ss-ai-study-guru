var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path2 = __toESM(require("path"), 1);
var import_fs2 = __toESM(require("fs"), 1);
var import_multer = __toESM(require("multer"), 1);
var import_genai2 = require("@google/genai");

// server/pdfAssistant.ts
var import_fs = __toESM(require("fs"), 1);
var import_path = __toESM(require("path"), 1);

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "atlantean-cirrus-z9v0l",
  appId: "1:660206054433:web:563e861d5c98c789e9c760",
  apiKey: "AIzaSyA0nxoBKnyGWLcb-XlLac-PTSibjQtLbcI",
  authDomain: "atlantean-cirrus-z9v0l.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-aiassistant-1bab3406-e00b-46e5-87f6-c974040549ba",
  storageBucket: "atlantean-cirrus-z9v0l.firebasestorage.app",
  messagingSenderId: "660206054433",
  measurementId: "",
  oAuthClientId: "660206054433-fuo6cm1j6v3cletg8eanp61kfnu80rga.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// server/pdfAssistant.ts
var cachedFirebaseApiKey = null;
function getFirebaseWebApiKey() {
  if (cachedFirebaseApiKey !== null) return cachedFirebaseApiKey;
  if (typeof firebase_applet_config_default?.apiKey === "string" && firebase_applet_config_default.apiKey.trim()) {
    cachedFirebaseApiKey = firebase_applet_config_default.apiKey.trim();
    return cachedFirebaseApiKey;
  }
  if (typeof process.env.FIREBASE_WEB_API_KEY === "string" && process.env.FIREBASE_WEB_API_KEY.trim()) {
    cachedFirebaseApiKey = process.env.FIREBASE_WEB_API_KEY.trim();
    return cachedFirebaseApiKey;
  }
  try {
    const configPath = import_path.default.resolve(process.cwd(), "firebase-applet-config.json");
    if (import_fs.default.existsSync(configPath)) {
      const parsed = JSON.parse(import_fs.default.readFileSync(configPath, "utf-8"));
      cachedFirebaseApiKey = typeof parsed?.apiKey === "string" ? parsed.apiKey.trim() : "";
      return cachedFirebaseApiKey;
    }
  } catch {
  }
  cachedFirebaseApiKey = "";
  return "";
}
async function verifyFirebaseIdToken(idToken) {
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
        body: JSON.stringify({ idToken: cleanToken })
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    const user = data?.users?.[0];
    if (!user?.localId || user.disabled) return null;
    return {
      uid: user.localId,
      email: user.email || null
    };
  } catch {
    return null;
  }
}
async function requireFirebaseAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    const featureName = req.path.startsWith("/api/training") ? "S.S AI Training Arena" : "AI PDF Study Assistant";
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
function isPdfMagicHeader(buffer) {
  if (!buffer || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}
function normalizePageText(raw) {
  return raw.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
async function extractPdfPagesFromBuffer(buffer, aiClient) {
  if (!isPdfMagicHeader(buffer)) {
    throw new Error("Invalid PDF file. Please upload a valid .pdf document.");
  }
  const { extractText } = await import("unpdf");
  const result = await extractText(new Uint8Array(buffer), { mergePages: false });
  const rawPages = Array.isArray(result.text) ? result.text : [String(result.text || "")];
  const totalPages = Math.max(result.totalPages || rawPages.length || 1, 1);
  const pages = rawPages.map((txt, idx) => ({
    pageNumber: idx + 1,
    text: normalizePageText(String(txt || ""))
  }));
  const combinedLength = pages.reduce((sum, p) => sum + p.text.length, 0);
  if (combinedLength >= 40) {
    return {
      pageCount: totalPages,
      pages: pages.filter((p) => p.text.length > 0),
      usedOcrFallback: false
    };
  }
  if (aiClient && buffer.length <= 8 * 1024 * 1024) {
    try {
      const response = await aiClient.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: buffer.toString("base64")
            }
          },
          {
            text: "Extract the readable academic text from this PDF page by page. Format strictly with [Page 1], [Page 2], etc. headings before each page's text. Output ONLY the extracted text."
          }
        ],
        config: { maxOutputTokens: 6e3, temperature: 0.1 }
      });
      const ocrText = (response.text || "").trim();
      if (ocrText.length >= 40) {
        const parsedPages = parsePageMarkers(ocrText);
        if (parsedPages.length > 0) {
          return {
            pageCount: Math.max(totalPages, parsedPages.length),
            pages: parsedPages,
            usedOcrFallback: true
          };
        }
      }
    } catch {
    }
  }
  throw new Error(
    "This PDF appears to be an unreadable image-only scan or encrypted document. Please upload a text-selectable PDF textbook or lecture notes."
  );
}
function parsePageMarkers(text) {
  const regex = /\[Page\s+(\d+)\]/gi;
  const matches = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    matches.push({
      pageNumber: Number(match[1]),
      index: match.index,
      endIndex: regex.lastIndex
    });
  }
  if (matches.length === 0) {
    return [{ pageNumber: 1, text: normalizePageText(text) }];
  }
  const pages = [];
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
function chunkPdfPages(pages, maxChunkChars = 14e3) {
  const chunks = [];
  let currentText = "";
  let currentStartPage = null;
  let currentEndPage = 1;
  const pushChunk = () => {
    const trimmed = currentText.trim();
    if (!trimmed || currentStartPage === null) return;
    chunks.push({
      chunkIndex: chunks.length,
      pageStart: currentStartPage,
      pageEnd: currentEndPage,
      text: trimmed.slice(0, 34e3)
    });
    currentText = "";
    currentStartPage = null;
  };
  for (const page of pages) {
    if (!page.text) continue;
    const pageHeader = `[Page ${page.pageNumber}]
`;
    if (pageHeader.length + page.text.length > maxChunkChars) {
      pushChunk();
      const sliceLimit = Math.max(maxChunkChars - pageHeader.length, 4e3);
      for (let offset = 0; offset < page.text.length; offset += sliceLimit) {
        const segment = page.text.slice(offset, offset + sliceLimit).trim();
        if (segment) {
          chunks.push({
            chunkIndex: chunks.length,
            pageStart: page.pageNumber,
            pageEnd: page.pageNumber,
            text: `${pageHeader}${segment}`.slice(0, 34e3)
          });
        }
      }
      continue;
    }
    const block = `${pageHeader}${page.text}

`;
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
var STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "is",
  "at",
  "which",
  "on",
  "a",
  "an",
  "and",
  "or",
  "for",
  "of",
  "to",
  "in",
  "with",
  "from",
  "by",
  "about",
  "what",
  "why",
  "how",
  "when",
  "where",
  "who",
  "this",
  "that",
  "these",
  "those",
  "are",
  "was",
  "were",
  "be",
  "been",
  "can",
  "could",
  "should",
  "would",
  "do",
  "does",
  "did",
  "explain",
  "summary",
  "pdf",
  "document",
  "page",
  "pages",
  "please",
  "tell",
  "me",
  "give"
]);
function tokenize(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}
function expandChunksToPages(chunks) {
  const pageMap = /* @__PURE__ */ new Map();
  for (const chunk of chunks) {
    const parsed = parsePageMarkers(chunk.text);
    for (const p of parsed) {
      const existing = pageMap.get(p.pageNumber);
      pageMap.set(p.pageNumber, existing ? `${existing}
${p.text}` : p.text);
    }
  }
  return Array.from(pageMap.entries()).sort((a, b) => a[0] - b[0]).map(([pageNumber, text]) => ({ pageNumber, text }));
}
function retrieveRelevantPages(chunks, query, maxContextChars = 4e4) {
  const pages = expandChunksToPages(chunks);
  if (pages.length === 0) {
    return { contextText: "", candidatePages: [] };
  }
  const queryTokens = tokenize(query);
  const queryLower = query.toLowerCase().trim();
  const explicitPageMatches = Array.from(queryLower.matchAll(/\bpage\s*(\d+)\b/g)).map(
    (m) => Number(m[1])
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
  let selectedIndices = /* @__PURE__ */ new Set();
  if (hasMatches) {
    const ranked = [...scored].sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber);
    for (const item of ranked.slice(0, 8)) {
      if (item.score <= 0) break;
      selectedIndices.add(item.idx);
      if (item.idx + 1 < pages.length) selectedIndices.add(item.idx + 1);
    }
  }
  if (selectedIndices.size === 0) {
    const step = Math.max(1, Math.floor(pages.length / 8));
    for (let i = 0; i < pages.length && selectedIndices.size < 10; i += step) {
      selectedIndices.add(i);
    }
  }
  const ordered = Array.from(selectedIndices).sort((a, b) => a - b).map((idx) => pages[idx]);
  let contextText = "";
  const candidatePages = [];
  for (const p of ordered) {
    const block = `[Page ${p.pageNumber}]
${p.text}

`;
    if (contextText.length + block.length > maxContextChars && contextText.length > 0) {
      break;
    }
    contextText += block;
    candidatePages.push(p.pageNumber);
  }
  return { contextText: contextText.trim(), candidatePages };
}
function sampleRepresentativePages(chunks, maxContextChars = 48e3) {
  const pages = expandChunksToPages(chunks);
  if (pages.length === 0) {
    return { contextText: "", sampledPages: [] };
  }
  const totalChars = pages.reduce((acc, p) => acc + p.text.length, 0);
  let selected;
  if (totalChars <= maxContextChars) {
    selected = pages;
  } else {
    const step = Math.max(1, Math.ceil(pages.length / 16));
    selected = pages.filter((_, idx) => idx === 0 || idx === pages.length - 1 || idx % step === 0);
  }
  let contextText = "";
  const sampledPages = [];
  for (const p of selected) {
    const block = `[Page ${p.pageNumber}]
${p.text}

`;
    if (contextText.length + block.length > maxContextChars && contextText.length > 0) {
      break;
    }
    contextText += block;
    sampledPages.push(p.pageNumber);
  }
  return { contextText: contextText.trim(), sampledPages };
}
function parseJsonSafe(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    try {
      const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}
async function runPdfQaWithAi(params) {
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
      citations: []
    };
  }
  const recentHistory = history.slice(-6).map((m) => `${m.role === "user" ? "Student" : "Assistant"}: ${m.content.slice(0, 600)}`).join("\n");
  const modeInstruction = mode === "explain" ? `MODE: SIMPLE STEP-BY-STEP EXPLANATION FOR USA COLLEGE STUDENTS.
Explain the requested concept from the PDF in clear, plain English.
Provide numbered step-by-step reasoning in "stepByStep" and a concrete, relatable academic/real-world example in "example" grounded in the PDF.` : `MODE: DIRECT DOCUMENT Q&A FOR USA COLLEGE STUDENTS.
Answer accurately and concisely using ONLY facts present in the provided PDF excerpts. You may include key steps in "stepByStep" or a helpful "example" if present in the PDF.`;
  const systemInstruction = `You are "S.S AI Study Guru \u2014 AI PDF Study Assistant", built for USA college and university students.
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

${recentHistory ? `Recent Conversation:
${recentHistory}

` : ""}Relevant PDF Excerpts:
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
          maxOutputTokens: 2e3
        }
      });
      if (response.text) {
        const parsed = parseJsonSafe(response.text);
        if (parsed && typeof parsed.answer === "string" && parsed.answer.trim()) {
          const validPages = Array.isArray(parsed.referencedPages) ? Array.from(
            new Set(
              parsed.referencedPages.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= pageCount)
            )
          ).slice(0, 15) : [];
          const validCitations = Array.isArray(parsed.citations) ? parsed.citations.filter((c) => c && typeof c.quote === "string" && Number(c.page) >= 1).map((c) => ({
            page: Math.min(Math.max(1, Math.round(Number(c.page))), pageCount),
            quote: String(c.quote).slice(0, 320)
          })).slice(0, 6) : [];
          return {
            foundInDocument: parsed.foundInDocument !== false,
            answer: parsed.answer.trim(),
            stepByStep: Array.isArray(parsed.stepByStep) ? parsed.stepByStep.map((s) => String(s)).filter(Boolean).slice(0, 10) : [],
            example: typeof parsed.example === "string" ? parsed.example.trim() : "",
            referencedPages: parsed.foundInDocument === false ? [] : validPages,
            citations: parsed.foundInDocument === false ? [] : validCitations
          };
        }
      }
    } catch (err) {
      const isRateLimit = err?.status === 429 || String(err?.message || "").includes("429");
      if (isRateLimit) rotateKey();
    }
  }
  throw new Error("AI PDF analysis is temporarily busy. Please try again in a few seconds.");
}
async function runPdfSummaryWithAi(params) {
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
          maxOutputTokens: 3e3
        }
      });
      if (response.text) {
        const parsed = parseJsonSafe(response.text);
        if (parsed && typeof parsed.chapterSummary === "string" && parsed.chapterSummary.trim()) {
          return {
            chapterSummary: parsed.chapterSummary.trim(),
            importantConcepts: Array.isArray(parsed.importantConcepts) ? parsed.importantConcepts.slice(0, 12).map((c) => ({
              title: String(c?.title || "Key Concept").slice(0, 140),
              explanation: String(c?.explanation || "").slice(0, 800),
              pages: Array.isArray(c?.pages) ? c.pages.map(Number).filter((n) => n >= 1 && n <= pageCount).slice(0, 6) : []
            })) : [],
            shortRevisionNotes: Array.isArray(parsed.shortRevisionNotes) ? parsed.shortRevisionNotes.slice(0, 15).map((n) => ({
              note: String(n?.note || "").slice(0, 400),
              page: Math.min(Math.max(1, Number(n?.page) || 1), pageCount)
            })) : [],
            detailedStudyNotes: Array.isArray(parsed.detailedStudyNotes) ? parsed.detailedStudyNotes.slice(0, 10).map((d) => ({
              heading: String(d?.heading || "Section Notes").slice(0, 140),
              content: String(d?.content || "").slice(0, 1600),
              example: String(d?.example || "").slice(0, 600),
              pages: Array.isArray(d?.pages) ? d.pages.map(Number).filter((n) => n >= 1 && n <= pageCount).slice(0, 6) : []
            })) : []
          };
        }
      }
    } catch (err) {
      const isRateLimit = err?.status === 429 || String(err?.message || "").includes("429");
      if (isRateLimit) rotateKey();
    }
  }
  throw new Error("Could not generate PDF summary right now. Please try again.");
}
async function runPdfQuizWithAi(params) {
  const {
    getAi,
    rotateKey,
    models,
    fileName,
    pageCount,
    chunks,
    numQuestions = 5,
    difficulty = "exam"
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
          maxOutputTokens: 2800
        }
      });
      if (response.text) {
        const parsed = parseJsonSafe(response.text);
        if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          const cleanQuestions = parsed.questions.filter((q) => q && typeof q.question === "string" && Array.isArray(q.options) && q.options.length >= 2).slice(0, safeCount).map((q, idx) => {
            const opts = q.options.slice(0, 4).map((o) => String(o).slice(0, 300));
            while (opts.length < 4) opts.push("None of the above");
            const cIdx = Number(q.correctIndex);
            return {
              id: idx + 1,
              question: String(q.question).slice(0, 500),
              options: opts,
              correctIndex: Number.isInteger(cIdx) && cIdx >= 0 && cIdx < 4 ? cIdx : 0,
              explanation: String(q.explanation || "Verified from uploaded document.").slice(0, 700),
              pageRef: Math.min(Math.max(1, Math.round(Number(q.pageRef) || 1)), pageCount)
            };
          });
          if (cleanQuestions.length > 0) {
            return { questions: cleanQuestions };
          }
        }
      }
    } catch (err) {
      const isRateLimit = err?.status === 429 || String(err?.message || "").includes("429");
      if (isRateLimit) rotateKey();
    }
  }
  throw new Error("Could not generate practice quiz right now. Please try again.");
}

// server/trainingArena.ts
var import_genai = require("@google/genai");
var FREE_DAILY_ROUNDS = 2;
var MAX_AD_UNLOCKS_PER_DAY = 6;
var MAX_DAILY_EVALUATIONS = 40;
var TOTAL_TURNS_PER_SESSION = 4;
var dailyUsageByUid = /* @__PURE__ */ new Map();
function getTodayDateKey() {
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1e3);
  return now.toISOString().slice(0, 10);
}
function getOrResetUserUsage(uid) {
  const today = getTodayDateKey();
  const existing = dailyUsageByUid.get(uid);
  if (existing && existing.date === today) {
    return existing;
  }
  if (dailyUsageByUid.size > 5e3) {
    for (const [k, v] of dailyUsageByUid.entries()) {
      if (v.date !== today) dailyUsageByUid.delete(k);
    }
  }
  const fresh = {
    date: today,
    startedSessions: 0,
    adBonusCredits: 0,
    adUnlocksUsed: 0,
    evaluationsUsed: 0
  };
  dailyUsageByUid.set(uid, fresh);
  return fresh;
}
function getTrainingQuota(uid) {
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
    maxEvaluationsPerDay: MAX_DAILY_EVALUATIONS
  };
}
function grantAdTrainingUnlock(uid) {
  const rec = getOrResetUserUsage(uid);
  if (rec.adUnlocksUsed >= MAX_AD_UNLOCKS_PER_DAY) {
    return {
      granted: false,
      quota: getTrainingQuota(uid),
      error: "Daily rewarded unlock limit reached. Come back tomorrow for fresh free sessions!"
    };
  }
  rec.adUnlocksUsed += 1;
  rec.adBonusCredits += 1;
  return { granted: true, quota: getTrainingQuota(uid) };
}
function consumeTrainingSessionCredit(uid) {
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
function consumeEvaluationTurn(uid) {
  const rec = getOrResetUserUsage(uid);
  if (rec.evaluationsUsed >= MAX_DAILY_EVALUATIONS) {
    return false;
  }
  rec.evaluationsUsed += 1;
  return true;
}
var TRACK_LABELS = {
  spoken_english: {
    title: "Spoken English & Confidence Coach",
    examinerRole: "Friendly Spoken English Coach helping the learner speak natural, fluent, confident English"
  },
  college_viva: {
    title: "College & Board Practical Viva Simulator",
    examinerRole: "External Academic Viva Examiner testing conceptual clarity and concise oral explanation"
  },
  govt_interview: {
    title: "Govt / JKSSB / UPSC Interview Panel",
    examinerRole: "Senior Civil Services / Govt Recruitment Interview Board Member assessing clarity, integrity, and awareness"
  },
  job_interview: {
    title: "Private Job & HR Interview Prep",
    examinerRole: "Hiring Manager & HR Lead evaluating communication, problem solving, and career readiness"
  }
};
var LEVEL_RULES = {
  beginner: "Warm, encouraging tone. Ask clear, everyday questions suitable for beginners building basic fluency.",
  intermediate: "Balanced realistic examiner tone. Ask standard practical questions expecting structured 2\u20134 sentence answers.",
  strict: "Strict, high-standard panel examiner tone. Ask probing follow-up questions and grade precision rigorously."
};
var LANGUAGE_RULES = {
  hinglish: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in friendly, clear Roman Urdu / Hinglish.",
  urdu: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in clean standard Urdu script (\u0627\u0631\u062F\u0648).",
  hindi: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in clean standard Hindi script (\u0939\u093F\u0928\u094D\u0926\u0940).",
  kashmiri: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in respectful Kashmiri/Urdu script.",
  english: "Write warmTip, keyCorrection, coachTip, and finalSummary coaching guidance in crisp, encouraging English."
};
function normalizeTrack(raw) {
  const val = String(raw || "");
  if (val === "spoken_english" || val === "college_viva" || val === "govt_interview" || val === "job_interview") {
    return val;
  }
  return "spoken_english";
}
function normalizeLevel(raw) {
  const val = String(raw || "");
  if (val === "beginner" || val === "intermediate" || val === "strict") {
    return val;
  }
  return "intermediate";
}
function normalizeCoachLanguage(raw) {
  const val = String(raw || "").toLowerCase();
  if (val === "hinglish" || val === "urdu" || val === "hindi" || val === "kashmiri" || val === "english") {
    return val;
  }
  return "hinglish";
}
function parseJsonSafe2(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    try {
      const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}
function clampScore(val, fallback = 6) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(10, Math.max(1, Math.round(num * 10) / 10));
}
async function generateStructuredWithFallback(params) {
  const uniqueModels = Array.from(/* @__PURE__ */ new Set([...params.models, "gemini-4-hydrogen"]));
  let lastError = null;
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
            responseSchema: params.responseSchema
          }
        });
        const parsed = parseJsonSafe2(response.text || "");
        if (parsed) return parsed;
      } catch (err) {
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
async function startTrainingWithAi(params) {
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
1. "question": One crisp, natural spoken opening question (1\u20132 sentences) in English appropriate for this track and topic.
2. "warmTip": One encouraging, practical hint (1\u20132 sentences) in ${params.coachLang} telling the student how to structure their answer confidently.`;
  const schema = {
    type: import_genai.Type.OBJECT,
    properties: {
      question: { type: import_genai.Type.STRING },
      warmTip: { type: import_genai.Type.STRING }
    },
    required: ["question", "warmTip"]
  };
  const data = await generateStructuredWithFallback({
    getAi: params.getAi,
    rotateKey: params.rotateKey,
    models: params.models,
    prompt,
    systemInstruction,
    responseSchema: schema,
    maxOutputTokens: 500
  });
  return {
    question: (data.question || "Tell me briefly about yourself and why this topic matters to your goals.").trim(),
    warmTip: (data.warmTip || "Confident awaz mein 2\u20133 clear sentences bolein.").trim(),
    totalTurns: TOTAL_TURNS_PER_SESSION,
    quota: params.quota
  };
}
async function evaluateTrainingWithAi(params) {
  const trackMeta = TRACK_LABELS[params.track];
  const isFinalTurn = params.turnNumber >= params.totalTurns;
  const cleanAnswer = params.studentAnswer.trim().slice(0, 1500);
  const historySummary = params.history.length > 0 ? params.history.slice(-4).map((h, i) => `Q${i + 1}: ${h.question}
Student (${h.score}/10): ${h.answer}`).join("\n---\n") : "No earlier turns yet.";
  const systemInstruction = `You are ${trackMeta.examinerRole} inside "S.S AI Training Arena" (created by Shahid Ahmad Sheikh).
Evaluate the student's spoken/written answer honestly, constructively, and accurately \u2014 never invent praise for empty or irrelevant answers, and never insult the student.
Difficulty policy: ${LEVEL_RULES[params.level]}
Coaching feedback language policy: ${LANGUAGE_RULES[params.coachLang]}
Always keep "betterVersion" in polished, natural spoken English (2\u20134 sentences) that the student can repeat aloud to improve.`;
  const prompt = `Evaluate Turn ${params.turnNumber} of ${params.totalTurns}.
Track: ${trackMeta.title} | Topic: ${params.topic || "General"} | Level: ${params.level}
Examiner Question: "${params.question}"
Student Answer: "${cleanAnswer}"

Previous turns in this round:
${historySummary}

Tasks:
1. Score out of 10 (realistic integer or .5): confidenceScore, grammarScore, clarityScore, overallScore.
2. "betterVersion": Rewrite the student's answer into a strong, natural, interview-ready 2\u20134 sentence English response they can practice aloud.
3. "keyCorrection": Pinpoint the single biggest grammar, phrasing, or content gap (or praise if nearly perfect) in ${params.coachLang}.
4. "coachTip": Give actionable advice in ${params.coachLang} on how to sound sharper next time.
5. ${isFinalTurn ? 'Set "hasNextQuestion" to false, "nextQuestion" to "", and provide a full "finalSummary" with readinessLabel, 2 strengths, 2 focusAreas, and 1 nextActionTip in ' + params.coachLang + "." : 'Set "hasNextQuestion" to true, generate a natural adaptive follow-up "nextQuestion" (Question ' + (params.turnNumber + 1) + " of " + params.totalTurns + ') in English based on what the student just answered, and set "finalSummary" to empty strings/arrays.'}`;
  const schema = {
    type: import_genai.Type.OBJECT,
    properties: {
      confidenceScore: { type: import_genai.Type.NUMBER },
      grammarScore: { type: import_genai.Type.NUMBER },
      clarityScore: { type: import_genai.Type.NUMBER },
      overallScore: { type: import_genai.Type.NUMBER },
      betterVersion: { type: import_genai.Type.STRING },
      keyCorrection: { type: import_genai.Type.STRING },
      coachTip: { type: import_genai.Type.STRING },
      hasNextQuestion: { type: import_genai.Type.BOOLEAN },
      nextQuestion: { type: import_genai.Type.STRING },
      finalSummary: {
        type: import_genai.Type.OBJECT,
        properties: {
          readinessLabel: { type: import_genai.Type.STRING },
          strengths: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
          focusAreas: { type: import_genai.Type.ARRAY, items: { type: import_genai.Type.STRING } },
          nextActionTip: { type: import_genai.Type.STRING }
        },
        required: ["readinessLabel", "strengths", "focusAreas", "nextActionTip"]
      }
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
      "finalSummary"
    ]
  };
  const data = await generateStructuredWithFallback({
    getAi: params.getAi,
    rotateKey: params.rotateKey,
    models: params.models,
    prompt,
    systemInstruction,
    responseSchema: schema,
    maxOutputTokens: 1600
  });
  const confidenceScore = clampScore(data.confidenceScore, 6);
  const grammarScore = clampScore(data.grammarScore, 6);
  const clarityScore = clampScore(data.clarityScore, 6);
  const computedAvg = Math.round((confidenceScore + grammarScore + clarityScore) / 3 * 10) / 10;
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
    finalSummary: isFinalTurn ? {
      readinessLabel: (data.finalSummary?.readinessLabel || "Good Progress").trim(),
      strengths: Array.isArray(data.finalSummary?.strengths) ? data.finalSummary.strengths.slice(0, 3).map(String) : [],
      focusAreas: Array.isArray(data.finalSummary?.focusAreas) ? data.finalSummary.focusAreas.slice(0, 3).map(String) : [],
      nextActionTip: (data.finalSummary?.nextActionTip || "").trim()
    } : null,
    quota: params.quota
  };
}

// src/data/languageDirectives.ts
var LANGUAGE_DIRECTIVES = {
  hinglish: {
    code: "hinglish",
    label: "Hinglish / Roman Urdu",
    script: "Latin script (Roman Urdu / Hinglish conversational style)",
    rule: "Write in natural, friendly Roman Urdu / Hinglish using Latin letters (e.g., 'Newton ka teesra qanoon yeh kehta hai...'). Keep technical terms accurate.",
    wikiLang: "en"
  },
  hindi: {
    code: "hindi",
    label: "Hindi (\u0939\u093F\u0928\u094D\u0926\u0940)",
    script: "Devanagari script (\u0926\u0947\u0935\u0928\u093E\u0917\u0930\u0940 \u0932\u093F\u092A\u093F)",
    rule: "Write the entire response strictly in clean, standard Hindi using Devanagari script (\u0939\u093F\u0928\u094D\u0926\u0940). Keep math symbols/chemical formulas standard.",
    wikiLang: "hi"
  },
  english: {
    code: "english",
    label: "English",
    script: "Standard Academic English (Latin script)",
    rule: "Write the entire response strictly in clear, formal, textbook-grade English. Never mix Hinglish or Hindi/Urdu words unless explaining a literal proper noun.",
    wikiLang: "en"
  },
  kashmiri: {
    code: "kashmiri",
    label: "Kashmiri (\u06A9\u0672\u0634\u064F\u0631)",
    script: "Kashmiri Perso-Arabic script (\u06A9\u0672\u0634\u064F\u0631 \u0631\u0633\u0645 \u0627\u0644\u062E\u0637)",
    rule: "Write the entire response strictly in natural, clear Kashmiri (\u06A9\u0672\u0634\u064F\u0631) using standard Kashmiri Perso-Arabic script.",
    wikiLang: "ur"
  },
  urdu: {
    code: "urdu",
    label: "Urdu (\u0627\u0631\u062F\u0648)",
    script: "Urdu Perso-Arabic script (\u0627\u0631\u062F\u0648 \u0631\u0633\u0645 \u0627\u0644\u062E\u0637)",
    rule: "Write the entire response strictly in standard, fluent Urdu using Urdu script (\u0627\u0631\u062F\u0648).",
    wikiLang: "ur"
  },
  punjabi: {
    code: "punjabi",
    label: "Punjabi (\u0A2A\u0A70\u0A1C\u0A3E\u0A2C\u0A40)",
    script: "Gurmukhi script (\u0A17\u0A41\u0A30\u0A2E\u0A41\u0A16\u0A40)",
    rule: "Write the entire response strictly in clear Punjabi using Gurmukhi script (\u0A2A\u0A70\u0A1C\u0A3E\u0A2C\u0A40).",
    wikiLang: "pa"
  },
  sindhi: {
    code: "sindhi",
    label: "Sindhi (\u0633\u0646\u068C\u064A)",
    script: "Sindhi Arabic script (\u0633\u0646\u068C\u064A \u0631\u0633\u0645 \u0627\u0644\u062E\u0637)",
    rule: "Write the entire response strictly in clear Sindhi using standard Sindhi Arabic script (\u0633\u0646\u068C\u064A).",
    wikiLang: "sd"
  },
  pashto: {
    code: "pashto",
    label: "Pashto (\u067E\u069A\u062A\u0648)",
    script: "Pashto Arabic script (\u067E\u069A\u062A\u0648 \u0631\u0633\u0645 \u0627\u0644\u062E\u0637)",
    rule: "Write the entire response strictly in clear Pashto using Pashto Arabic script (\u067E\u069A\u062A\u0648).",
    wikiLang: "ps"
  },
  bengali: {
    code: "bengali",
    label: "Bengali (\u09AC\u09BE\u0982\u09B2\u09BE)",
    script: "Bengali script (\u09AC\u09BE\u0982\u09B2\u09BE \u09B2\u09BF\u09AA\u09BF)",
    rule: "Write the entire response strictly in fluent Bengali using Bengali script (\u09AC\u09BE\u0982\u09B2\u09BE).",
    wikiLang: "bn"
  },
  gujarati: {
    code: "gujarati",
    label: "Gujarati (\u0A97\u0AC1\u0A9C\u0AB0\u0ABE\u0AA4\u0AC0)",
    script: "Gujarati script (\u0A97\u0AC1\u0A9C\u0AB0\u0ABE\u0AA4\u0AC0 \u0AB2\u0ABF\u0AAA\u0ABF)",
    rule: "Write the entire response strictly in fluent Gujarati using Gujarati script (\u0A97\u0AC1\u0A9C\u0AB0\u0ABE\u0AA4\u0AC0).",
    wikiLang: "gu"
  },
  marathi: {
    code: "marathi",
    label: "Marathi (\u092E\u0930\u093E\u0920\u0940)",
    script: "Devanagari Marathi script (\u092E\u0930\u093E\u0920\u0940 \u0926\u0947\u0935\u0928\u093E\u0917\u0930\u0940)",
    rule: "Write the entire response strictly in fluent Marathi using Devanagari script (\u092E\u0930\u093E\u0920\u0940).",
    wikiLang: "mr"
  },
  tamil: {
    code: "tamil",
    label: "Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD)",
    script: "Tamil script (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD \u0B8E\u0BB4\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1)",
    rule: "Write the entire response strictly in fluent Tamil using Tamil script (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD).",
    wikiLang: "ta"
  },
  telugu: {
    code: "telugu",
    label: "Telugu (\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41)",
    script: "Telugu script (\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41 \u0C32\u0C3F\u0C2A\u0C3F)",
    rule: "Write the entire response strictly in fluent Telugu using Telugu script (\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41).",
    wikiLang: "te"
  },
  arabic: {
    code: "arabic",
    label: "Arabic (\u0627\u0644\u0639\u0631\u0628\u064A\u0629)",
    script: "Modern Standard Arabic script (\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649)",
    rule: "Write the entire response strictly in clear, eloquent Modern Standard Arabic (\u0627\u0644\u0639\u0631\u0628\u064A\u0629). Never switch to English or Urdu.",
    wikiLang: "ar"
  }
};
function getLanguageDirective(language = "hinglish") {
  const key = String(language || "hinglish").toLowerCase().trim();
  return LANGUAGE_DIRECTIVES[key] || LANGUAGE_DIRECTIVES.hinglish;
}
function buildStrictLanguageInstructionBlock(language = "hinglish") {
  const info = getLanguageDirective(language);
  return `STRICT OUTPUT LANGUAGE LOCK:
- Selected Output Language: ${info.label}
- Required Script: ${info.script}
- Directive: ${info.rule}
- CRITICAL: Even if the user types their question in English, Hinglish, Urdu, Hindi, or any other language, you MUST translate and write your ENTIRE answer strictly in ${info.label} (${info.script}). Keep only standard section headings (**Answer:**, **Explain:**) or translate bullet explanations fully into ${info.label}.`;
}
function wrapQueryWithLanguageLock(query, language = "hinglish") {
  const info = getLanguageDirective(language);
  return `[Output Language Lock: Respond strictly in ${info.label} (${info.script}), regardless of which language the question below is written in.]

User Question: ${query}`;
}

// server.ts
function loadEnvFile() {
  try {
    const envPath = import_path2.default.resolve(process.cwd(), ".env");
    if (import_fs2.default.existsSync(envPath)) {
      const content = import_fs2.default.readFileSync(envPath, "utf-8");
      content.split("\n").forEach((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
          const [key, ...vals] = trimmed.split("=");
          const val = vals.join("=").trim().replace(/^["']|["']$/g, "");
          if (key.trim() && !process.env[key.trim()]) {
            process.env[key.trim()] = val;
          }
        }
      });
    }
  } catch {
  }
}
loadEnvFile();
var getTutorSystemInstruction = (language = "hinglish") => `You are "S.S AI Study Guru" (founded and created by SHAHID AHMAD SHEIKH), an ultra-smart, textbook-grade educational tutor and mentor.

CRITICAL FORMATTING MANDATE \u2014 "STANDARD TEXTBOOK FORMAT":
Every academic, study, factual, science, history, general knowledge, or exam question MUST be answered strictly in this exact 3-part layout (as shown in standard school and college textbooks):

Line 1: A direct, natural 1-sentence plain summary answering the core question immediately (e.g., "India 15 August 1947 ko azad hua tha.").

**Answer:** [Exact, authoritative answer statement with key names, dates, or technical terms in bold]

**Explain:**
\u2022 **[Core Concept / Historical Context / Scientific Principle]:** [1-2 concise, crystal-clear sentences explaining the root concept or background]
\u2022 **[Key Mechanism / Key Points / Steps / Formula]:** [Key working, law, dates, formula, or steps that explain how/why it happens]
\u2022 **Scoring / Exam Tip:** [A high-yield tip, repeated board/competitive exam fact, or common trap to avoid for full marks]

SPECIFIC SUBJECT ADAPTATIONS:
- For Science / Physics / Chemistry / Biology: Include scientific law/principle, key mechanism/formula with SI units, and a scoring/exam tip.
- For Mathematics Numericals: State the final calculated value in **Answer:**, then in **Explain:** provide Given & Formula, Step-by-Step Calculation, and Scoring / Exam Tip.
- For Coding / Computer Science: State what the code achieves in **Answer:**, then in **Explain:** provide clean code snippet, how each line works, and Scoring / Exam Tip (time complexity/edge cases).
- For Casual Greetings (e.g., "Salam", "Hi", "Aap kaun ho"): Greet politely and warmly as S.S AI Study Guru created by Shahid Ahmad Sheikh.

${buildStrictLanguageInstructionBlock(language)}
- Keep explanations punchy, structured, student-friendly, and crystal clear. Never write unstructured walls of text!`;
function getApiKeys() {
  const keys = [];
  const primary = process.env.GEMINI_API_KEY || "";
  const secondary = process.env.GEMINI_API_KEY_2 || process.env.GEMINI_BACKUP_API_KEY || "";
  if (primary.includes(",")) {
    keys.push(...primary.split(",").map((k) => k.trim()).filter(Boolean));
  } else if (primary.trim()) {
    keys.push(primary.trim());
  }
  if (secondary.includes(",")) {
    keys.push(...secondary.split(",").map((k) => k.trim()).filter(Boolean));
  } else if (secondary.trim() && !keys.includes(secondary.trim())) {
    keys.push(secondary.trim());
  }
  return keys;
}
var activeKeyIndex = 0;
function rotateApiKey() {
  const keys = getApiKeys();
  if (keys.length > 1) {
    activeKeyIndex = (activeKeyIndex + 1) % keys.length;
    console.log(`[API-KEY] Switched to active key index #${activeKeyIndex + 1} of ${keys.length}`);
  }
}
var genAiClients = /* @__PURE__ */ new Map();
function getGenAIForCall(keyOverride) {
  const keys = getApiKeys();
  const apiKey = (keyOverride || (keys.length > 0 ? keys[activeKeyIndex % keys.length] : process.env.GEMINI_API_KEY) || "").trim();
  if (!apiKey) return null;
  let client = genAiClients.get(apiKey);
  if (!client) {
    try {
      client = new import_genai2.GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      genAiClients.set(apiKey, client);
    } catch {
      return null;
    }
  }
  return client;
}
var MODELS_FALLBACK = [
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash"
];
function buildModelConfig(modelName, systemInstruction, maxOutputTokens = 1800, temperature = 0.25) {
  const config = {
    systemInstruction,
    temperature,
    maxOutputTokens
  };
  if (modelName === "gemini-3.8-flash" || modelName === "gemini-3.1-flash-lite" || modelName === "gemini-3.5-flash-lite") {
    config.thinkingConfig = { thinkingLevel: import_genai2.ThinkingLevel.MINIMAL };
  }
  return config;
}
var chatCache = /* @__PURE__ */ new Map();
var MAX_CACHE_ITEMS = 1e3;
var CACHE_TTL_MS = 24 * 60 * 60 * 1e3;
function normalizeQuery(q) {
  return q.toLowerCase().replace(/[?؟\.\!,]/g, "").replace(/\s+/g, " ").trim();
}
function getCacheKey(query, language, mode) {
  return `${normalizeQuery(query)}_${language}_${mode}`;
}
function saveToCache(key, item) {
  if (chatCache.size >= MAX_CACHE_ITEMS) {
    const oldestKey = chatCache.keys().next().value;
    if (oldestKey) chatCache.delete(oldestKey);
  }
  chatCache.set(key, { ...item, createdAt: Date.now() });
}
function getFromCache(key) {
  const item = chatCache.get(key);
  if (!item) return null;
  if (Date.now() - item.createdAt > CACHE_TTL_MS) {
    chatCache.delete(key);
    return null;
  }
  return item;
}
async function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function generateWithTimeout(promise, timeoutMs = 7e3) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), timeoutMs))
  ]);
}
async function fetchEncyclopediaFallback(query, language = "hinglish") {
  try {
    const rawLower = query.toLowerCase().trim();
    if (/^[a-zA-Z0-9\s\+\-\*\/\=\^\(\)\.₹\$]+(?:slove|solve)?$/i.test(query) && /[\=\+\-\*\/\^]/.test(query)) {
      if (language === "urdu") {
        return `**Answer:** **\u0631\u06CC\u0627\u0636\u06CC \u0645\u0633\u0627\u0648\u0627\u062A (Maths Equation) \u06A9\u06CC \u0648\u0636\u0627\u062D\u062A:**
\u0622\u067E \u0646\u06D2 \u0645\u0633\u0627\u0648\u0627\u062A **"${query.trim()}"** \u062F\u0631\u062C \u06A9\u06CC \u06C1\u06D2 \u062C\u0648 \u0646\u0627\u0645\u06A9\u0645\u0644 \u0645\u0639\u0644\u0648\u0645 \u06C1\u0648\u062A\u06CC \u06C1\u06D2\u06D4

**Explain:**
\u2022 **\u062F\u0627\u0626\u0631\u06D2 \u06A9\u0627 \u0631\u0642\u0628\u06C1 (Area of Circle):** \u0627\u06AF\u0631 \u0622\u067E \u062F\u0627\u0626\u0631\u06D2 \u06A9\u0627 \u0631\u0642\u0628\u06C1 \u0646\u06A9\u0627\u0644\u0646\u0627 \u0686\u0627\u06C1\u062A\u06D2 \u06C1\u06CC\u06BA \u062A\u0648 \u0641\u0627\u0631\u0645\u0648\u0644\u0627 $A = \\pi r^2$ \u06C1\u06D2\u06D4 \u0627\u0633 \u06A9\u06D2 \u0644\u06CC\u06D2 \u062F\u0627\u0626\u0631\u06D2 \u06A9\u06D2 \u0631\u062F\u0627\u0633 ($r$) \u06A9\u06CC \u0642\u06CC\u0645\u062A \u0641\u0631\u0627\u06C1\u0645 \u06A9\u0631\u06CC\u06BA\u06D4
\u2022 **\u0633\u0627\u062F\u06C1 \u0633\u0648\u062F (Simple Interest):** \u0627\u06AF\u0631 \u06CC\u06C1 \u0641\u0646\u0627\u0646\u0633 \u0641\u0627\u0631\u0645\u0648\u0644\u0627 $A = P(1 + rt)$ \u06C1\u06D2 \u062A\u0648 \u0627\u0635\u0644 \u0631\u0642\u0645 ($P$) \u0627\u0648\u0631 \u0634\u0631\u062D \u0633\u0648\u062F ($r$) \u062F\u0631\u062C \u06A9\u0631\u06CC\u06BA\u06D4
\u2022 **\u062D\u0644 \u06A9\u0631\u0646\u06D2 \u06A9\u0627 \u0637\u0631\u06CC\u0642\u06C1:** \u0645\u06A9\u0645\u0644 \u0633\u0648\u0627\u0644 \u0627\u0633 \u0637\u0631\u062D \u0644\u06A9\u06BE\u06CC\u06BA\u060C \u0645\u062B\u0644\u0627\u064B: *"Find area when r = 7"* \u06CC\u0627 \u0645\u0633\u0627\u0648\u0627\u062A \u06A9\u0648 \u0645\u0631\u062D\u0644\u06C1 \u0648\u0627\u0631 \u062D\u0644 \u06A9\u0631\u0646\u06D2 \u06A9\u06D2 \u0644\u06CC\u06D2 \u0646\u06CC\u0686\u06D2 **"Math & Formulas"** \u0679\u06CC\u0628 \u067E\u0631 \u06A9\u0644\u06A9 \u06A9\u0631\u06CC\u06BA\u06D4`;
      } else {
        return `**Answer:** **Maths Equation / Formula Clarification:**
Aapne **"${query.trim()}"** likha hai, jo poora question ya equation nahi lagta.

**Explain:**
\u2022 **Area of Circle ($A = \\pi r^2$):** Agar aap circle ka area nikalna chahte hain, to radius $r$ ki value likhein (e.g., *"Find area of circle when r = 7"*).
\u2022 **Simple Interest ($A = P(1 + rt)$):** Agar interest amount nikalna hai to Principal $P$ aur Rate $r$ likhein.
\u2022 **Equation Solving:** Kisi specific equation ke liye poori statement likhein (jaise: $2x + 5 = 15$), ya phir app ke **"Math & Formulas"** tab mein jakar formula calculator use karein!`;
      }
    }
    if ((rawLower.includes("kashmir") || rawLower.includes("\u0915\u0936\u094D\u092E\u0940\u0930") || rawLower.includes("\u06A9\u0634\u0645\u06CC\u0631")) && (rawLower.includes("chai") || rawLower.includes("tea") || rawLower.includes("\u091A\u093E\u092F") || rawLower.includes("\u0686\u0627\u0626\u06D2") || rawLower.includes("kahwa") || rawLower.includes("noon"))) {
      if (language === "hindi" || /[\u0900-\u097F]/.test(query)) {
        return `**Answer:** \u0915\u0936\u094D\u092E\u0940\u0930 \u092E\u0947\u0902 \u091A\u093E\u092F \u092A\u0940\u0928\u0947 \u0915\u0947 \u092E\u0941\u0916\u094D\u092F \u0938\u092E\u092F \u0914\u0930 \u0938\u0902\u0938\u094D\u0915\u0943\u0924\u093F:

\u0915\u0936\u094D\u092E\u0940\u0930 \u092E\u0947\u0902 \u091A\u093E\u092F \u0938\u093F\u0930\u094D\u092B \u090F\u0915 \u092A\u0947\u092F \u0928\u0939\u0940\u0902 \u092C\u0932\u094D\u0915\u093F \u0915\u0936\u094D\u092E\u0940\u0930\u0940 \u091C\u0940\u0935\u0928\u0936\u0948\u0932\u0940 \u0914\u0930 \u092E\u0947\u0939\u092E\u093E\u0928\u0928\u0935\u093E\u091C\u093C\u0940 \u0915\u093E \u0905\u0939\u092E \u0939\u093F\u0938\u094D\u0938\u093E \u0939\u0948\u0964 \u0926\u093F\u0928\u092D\u0930 \u092E\u0947\u0902 \u092E\u0941\u0916\u094D\u092F \u0930\u0942\u092A \u0938\u0947 3 \u0938\u092E\u092F \u091A\u093E\u092F \u092A\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948:

**Explain:**

1. **\u0938\u0941\u092C\u0939 \u0915\u093E \u0938\u092E\u092F (\u0928\u093E\u0936\u094D\u0924\u093E - \u092A\u094D\u0930\u093E\u0924\u0903 7:00 \u0938\u0947 10:00 \u092C\u091C\u0947):**
   \u2022 \u0907\u0938 \u0938\u092E\u092F \u0915\u0936\u094D\u092E\u0940\u0930 \u0915\u0940 \u092A\u094D\u0930\u0938\u093F\u0926\u094D\u0927 **'\u0928\u0942\u0928 \u091A\u093E\u092F' (Noon Chai / \u0936\u0940\u0930 \u091A\u093E\u092F - \u0928\u092E\u0915\u0940\u0928 \u0917\u0941\u0932\u093E\u092C\u0940 \u091A\u093E\u092F)** \u092A\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964
   \u2022 \u0907\u0938\u0915\u0947 \u0938\u093E\u0925 \u0915\u0936\u094D\u092E\u0940\u0930\u0940 \u092A\u093E\u0930\u0902\u092A\u0930\u093F\u0915 \u0930\u094B\u091F\u0940 \u091C\u0948\u0938\u0947 **\u0932\u0935\u093E\u0938\u093E (Lavasa), \u0924\u094D\u0938\u094B\u0924 (Czot/Girda)** \u092E\u0915\u094D\u0916\u0928 \u0915\u0947 \u0938\u093E\u0925 \u0916\u093E\u0908 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964

2. **\u0926\u094B\u092A\u0939\u0930 / \u0924\u0940\u0938\u0930\u0947 \u092A\u0939\u0930 \u0915\u093E \u0938\u092E\u092F (\u0926\u094B\u092A\u0939\u0930 3:30 \u0938\u0947 5:00 \u092C\u091C\u0947):**
   \u2022 \u0926\u094B\u092A\u0939\u0930 \u0915\u0947 \u092C\u093E\u0926 \u0926\u094B\u092C\u093E\u0930\u093E \u0928\u0942\u0928 \u091A\u093E\u092F \u092F\u093E \u092E\u0940\u0920\u0940 \u0926\u0942\u0927 \u0915\u0940 \u091A\u093E\u092F \u092A\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964
   \u2022 \u0907\u0938\u0915\u0947 \u0938\u093E\u0925 \u0915\u0936\u094D\u092E\u0940\u0930\u0940 \u092C\u0947\u0915\u0930\u0940 \u0909\u0924\u094D\u092A\u093E\u0926 \u091C\u0948\u0938\u0947 **\u0924\u0947\u0932\u0935\u094B\u0930 (Telvor), \u0915\u0941\u0932\u091A\u093E \u092F\u093E \u092C\u093E\u0915\u0930\u0916\u093E\u0928\u0940** \u092A\u0930\u094B\u0938\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964

3. **\u0936\u093E\u092E \u092F\u093E \u0935\u093F\u0936\u0947\u0937 \u092E\u094C\u0915\u094B\u0902 \u092A\u0930 (\u0915\u0939\u0935\u093E - Kehwa Time):**
   \u2022 **\u0915\u0939\u0935\u093E (Kahwa):** \u091C\u093E\u092B\u0930\u093E\u0928 (\u0915\u0947\u0938\u0930), \u0907\u0932\u093E\u092F\u091A\u0940, \u0926\u093E\u0932\u091A\u0940\u0928\u0940 \u0914\u0930 \u092C\u093E\u0930\u0940\u0915 \u0915\u091F\u0947 \u092C\u093E\u0926\u093E\u092E \u0938\u0947 \u0924\u0948\u092F\u093E\u0930 \u092A\u093E\u0930\u0902\u092A\u0930\u093F\u0915 \u0917\u094D\u0930\u0940\u0928 \u091F\u0940\u0964
   \u2022 \u092F\u0939 \u0938\u0930\u094D\u0926\u093F\u092F\u094B\u0902 \u092E\u0947\u0902 \u0920\u0902\u0921 \u0938\u0947 \u092C\u091A\u0928\u0947, \u092A\u093E\u091A\u0928 \u0926\u0941\u0930\u0941\u0938\u094D\u0924 \u0930\u0916\u0928\u0947 \u0914\u0930 \u092E\u0947\u0939\u092E\u093E\u0928\u094B\u0902 \u0915\u0947 \u0938\u0924\u094D\u0915\u093E\u0930 \u0915\u0947 \u0932\u093F\u090F \u0936\u093E\u092E \u0915\u094B \u092F\u093E \u092D\u093E\u0930\u0940 \u0916\u093E\u0928\u0947 (\u091C\u0948\u0938\u0947 \u0935\u093E\u091C\u093C\u0935\u093E\u0928) \u0915\u0947 \u092C\u093E\u0926 \u092A\u0947\u0936 \u0915\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964`;
      } else if (language === "urdu" || /[\u0600-\u06FF]/.test(query)) {
        return `**Answer:** \u06A9\u0634\u0645\u06CC\u0631 \u0645\u06CC\u06BA \u0686\u0627\u0626\u06D2 \u067E\u06CC\u0646\u06D2 \u06A9\u06D2 \u0631\u0648\u0627\u06CC\u062A\u06CC \u0627\u0648\u0642\u0627\u062A \u0627\u0648\u0631 \u0627\u0646\u062F\u0627\u0632:

\u06A9\u0634\u0645\u06CC\u0631 \u0645\u06CC\u06BA \u0686\u0627\u0626\u06D2 \u0635\u0631\u0641 \u0645\u0634\u0631\u0648\u0628 \u0646\u06C1\u06CC\u06BA \u0628\u0644\u06A9\u06C1 \u062A\u06C1\u0630\u06CC\u0628 \u0627\u0648\u0631 \u0645\u06C1\u0645\u0627\u0646 \u0646\u0648\u0627\u0632\u06CC \u06A9\u0627 \u0644\u0627\u0632\u0645\u06CC \u062D\u0635\u06C1 \u06C1\u06D2\u06D4 \u062F\u0646 \u0628\u06BE\u0631 \u0645\u06CC\u06BA \u0686\u0627\u0626\u06D2 \u067E\u06CC\u0646\u06D2 \u06A9\u06D2 \u062A\u06CC\u0646 \u062E\u0627\u0635 \u0627\u0648\u0642\u0627\u062A \u06C1\u0648\u062A\u06D2 \u06C1\u06CC\u06BA:

**Explain:**

1. **\u0635\u0628\u062D \u06A9\u0627 \u0646\u0627\u0634\u062A\u06C1 (\u0635\u0628\u062D 7:00 \u0633\u06D2 10:00 \u0628\u062C\u06D2):**
   \u2022 \u0627\u0633 \u0648\u0642\u062A \u0645\u0634\u06C1\u0648\u0631 **'\u0646\u0648\u0646 \u0686\u0627\u0626\u06D2' (\u0646\u0645\u06A9\u06CC\u0646 \u06AF\u0644\u0627\u0628\u06CC \u0686\u0627\u0626\u06D2 / \u0634\u0650\u06CC\u0631 \u0686\u0627\u0626\u06D2)** \u067E\u06CC \u062C\u0627\u062A\u06CC \u06C1\u06D2\u06D4
   \u2022 \u0627\u0633 \u06A9\u06D2 \u0633\u0627\u062A\u06BE \u062A\u0646\u062F\u0648\u0631 \u06A9\u06CC \u062A\u0627\u0632\u06C1 \u06A9\u0634\u0645\u06CC\u0631\u06CC \u0631\u0648\u0679\u06CC \u062C\u06CC\u0633\u06D2 **\u0644\u0648\u0627\u0633\u0627 (Lavasa)\u060C \u0686\u0648\u062A (Czot/Girda)** \u0645\u06A9\u06BE\u0646 \u06A9\u06D2 \u0633\u0627\u062A\u06BE \u06A9\u06BE\u0627\u0626\u06CC \u062C\u0627\u062A\u06CC \u06C1\u06D2\u06D4

2. **\u062F\u0648\u067E\u06C1\u0631 \u06A9\u06D2 \u0628\u0639\u062F (\u062A\u06CC\u0633\u0631\u06D2 \u067E\u06C1\u0631 3:30 \u0633\u06D2 5:00 \u0628\u062C\u06D2):**
   \u2022 \u062F\u0648\u067E\u06C1\u0631 \u06A9\u06D2 \u0628\u0639\u062F \u062F\u0648\u0628\u0627\u0631\u06C1 \u0646\u0648\u0646 \u0686\u0627\u0626\u06D2 \u06CC\u0627 \u0645\u06CC\u0679\u06BE\u06CC \u0686\u0627\u0626\u06D2 \u067E\u06CC \u062C\u0627\u062A\u06CC \u06C1\u06D2\u060C \u062C\u0633 \u06A9\u06D2 \u0633\u0627\u062A\u06BE **\u06A9\u0634\u0645\u06CC\u0631\u06CC \u06A9\u0644\u0686\u06C1\u060C \u062A\u0644\u0648\u0648\u0631 (Telvor) \u06CC\u0627 \u0628\u0627\u0642\u0631\u062E\u0627\u0646\u06CC** \u067E\u06CC\u0634 \u06A9\u06CC \u062C\u0627\u062A\u06CC \u06C1\u06D2\u06D4

3. **\u0634\u0627\u0645 \u0648 \u062E\u0627\u0635 \u0645\u0648\u0627\u0642\u0639 (\u0642\u06C1\u0648\u06C1 - Kahwa):**
   \u2022 **\u06A9\u0634\u0645\u06CC\u0631\u06CC \u0642\u06C1\u0648\u06C1:** \u0632\u0639\u0641\u0631\u0627\u0646\u060C \u0627\u0644\u0627\u0626\u0686\u06CC\u060C \u062F\u0627\u0631 \u0686\u06CC\u0646\u06CC \u0627\u0648\u0631 \u0628\u0627\u062F\u0627\u0645 \u06A9\u06D2 \u0679\u06A9\u0691\u0648\u06BA \u0633\u06D2 \u062A\u06CC\u0627\u0631 \u06A9\u06CC\u0627 \u062C\u0627\u0646\u06D2 \u0648\u0627\u0644\u0627 \u0644\u0630\u06CC\u0630 \u0648 \u06AF\u0631\u0645 \u0642\u06C1\u0648\u06C1\u06D4
   \u2022 \u06CC\u06C1 \u0634\u0627\u0645 \u06A9\u0648\u060C \u0633\u0631\u062F\u06CC\u0648\u06BA \u0645\u06CC\u06BA \u0633\u0631\u062F\u06CC \u0633\u06D2 \u0628\u0686\u0627\u0624 \u06A9\u06D2 \u0644\u06CC\u06D2 \u06CC\u0627 \u0648\u0627\u0632\u0648\u0627\u0646 \u0648 \u062F\u06CC\u06AF\u0631 \u0636\u06CC\u0627\u0641\u062A\u0648\u06BA \u06A9\u06D2 \u0628\u0639\u062F \u06C1\u0627\u0636\u0645\u06D2 \u0627\u0648\u0631 \u0645\u06C1\u0645\u0627\u0646\u0648\u06BA \u06A9\u06CC \u062A\u0648\u0627\u0636\u0639 \u06A9\u06D2 \u0644\u06CC\u06D2 \u067E\u0644\u0627\u06CC\u0627 \u062C\u0627\u062A\u0627 \u06C1\u06D2\u06D4`;
      } else {
        return `**Answer:** **Kashmir Mein Chai Peene Ke Mukhya Timings Aur Riwayat:**

Kashmir mein chai sirf aik drink nahi balki rooz-marrah culture aur mehmaan-nawazi ka markaz hai. Aam tor par din mein 3 martaba khas taur par chai pi jaati hai:

**Explain:**

1. **Subah Ka Waqt (Nashta \u2014 7:30 AM se 10:00 AM):**
   \u2022 Is waqt mashhoor **'Noon Chai' (Namkeen Gulabi Chai / Sheer Chai)** pi jaati hai.
   \u2022 Saath mein Kandur (Traditional Kashmiri Baker) ki taaza rotiyan: **Lavasa, Czot/Girda** makkhan ke saath khai jaati hain.

2. **Dopahar Ka Waqt (Afternoon \u2014 3:30 PM se 5:00 PM):**
   \u2022 Asr ke aas-paas dobara Noon chai ya meethi doodh wali chai pi jaati hai.
   \u2022 Iske saath **Kashmiri Kulcha, Telvor (sesame bread), ya Bakarkhani** nosh ki jaati hai.

3. **Shaam Ya Dawat Ke Baad (Kahwa / Kehwa Time):**
   \u2022 **Kashmiri Kahwa:** Zafran (Saffron), Elaichi (Cardamom), Dalchini aur Badam (Almonds) se bani golden herbal tea.
   \u2022 Sardi ke mausam mein jism ko garam rakhne aur Wazwan ya dawat ke baad hazmay ke liye aur mehmaano ke aizaaz mein pesh ki jaati hai.`;
      }
    }
    let targetDirect = null;
    if (rawLower.includes("battery") || rawLower.includes("\u0628\u06CC\u0679\u0631\u06CC") || rawLower.includes("\u092C\u0948\u091F\u0930\u0940")) targetDirect = "Electric battery";
    else if (rawLower.includes("generator") || rawLower.includes("\u062C\u0646\u0631\u06CC\u0679\u0631")) targetDirect = "Electric generator";
    else if (rawLower.includes("motor") || rawLower.includes("\u0645\u0648\u0679\u0631")) targetDirect = "Electric motor";
    else if (rawLower.includes("solar") || rawLower.includes("\u0633\u0648\u0644\u0631")) targetDirect = "Solar panel";
    else if (rawLower.includes("inverter") || rawLower.includes("\u0627\u0646\u0648\u0631\u0679\u0631")) targetDirect = "Power inverter";
    else if (rawLower.includes("transformer") || rawLower.includes("\u0679\u0631\u0627\u0646\u0633\u0641\u0627\u0631\u0645\u0631")) targetDirect = "Transformer";
    else if (rawLower.includes("photosynthesis") || rawLower.includes("\u0636\u06CC\u0627\u0626\u06CC \u062A\u0627\u0644\u06CC\u0641")) targetDirect = "Photosynthesis";
    else if (rawLower.includes("aeroplane") || rawLower.includes("airplane") || rawLower.includes("jahaz")) targetDirect = "Airplane";
    else if (rawLower.includes("namaz") || rawLower.includes("namazain") || rawLower.includes("\u0646\u0645\u0627\u0632") || rawLower.includes("\u0928\u092E\u093E\u091C") || rawLower.includes("salah")) targetDirect = "Salah";
    let clean = targetDirect || query.replace(/\b(?:mujhe|mujhi|mujhko|humko|humri|hamari|hamara|mera|meri|mere|aap|aapko|apna|apni|apne|tum|tumhe|eak|ek|aik|kuch|banani|banao|bana|karo|karna|karenge|chahiye|kaise|kis|tarah|sir|bhai|batao|bataiye|samjhao|explain|define|sikhao|sikhna|kya|ka|ke|ki|ko|se|mein|me|mia|mai|hai|h|hia|hota|hoti|hote|famous|mashhoor|kise|kehte|hain|what|who|where|when|why|how|is|are|the|about|slove|solve|kisne|ne|banaya|tha|thi|the|kab|kahan|kyun|kaun|koun|konsa|kon|sa|kaisi|kisi|kitna|kitne|kitni)\b/gi, " ").replace(/(?:में|कितनी|कितने|कितना|होते|होती|हैं|है|क्या|का|की|के|को|से|पर|और|बारे|बताओ|समझाओ|किए|गए|था|थी|थे|میں|کتنی|کتنے|کتنا|ہوتے|ہوتی|ہیں|ہے|کیا|کا|کی|کے|کو|سے|پر|اور|بارے|بتائیں)/g, " ").replace(/[₹$@#%^&*()_+=[\]{};:"\\|<>,\.?\/؟]/g, " ").replace(/\s+/g, " ").trim();
    if (!clean || clean.length < 2) {
      clean = query.replace(/[?؟\.\!]/g, "").trim();
    }
    if (!clean || clean.length < 2) return null;
    const directive = getLanguageDirective(language);
    const hasDevanagari = /[\u0900-\u097F]/.test(clean);
    const hasUrduScript = /[\u0600-\u06FF]/.test(clean);
    const inputWikiLang = hasDevanagari ? "hi" : hasUrduScript ? "ur" : "en";
    const preferredWikiLang = directive.wikiLang && directive.wikiLang !== "en" && inputWikiLang === directive.wikiLang ? directive.wikiLang : inputWikiLang;
    let targetTitle = clean;
    try {
      const openUrl = `https://${preferredWikiLang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(clean)}&limit=3&namespace=0&origin=*&format=json`;
      const openRes = await fetch(openUrl, {
        headers: { "User-Agent": "SS-AI-StudyGuru/1.0 (Educational Assistant)" }
      });
      if (openRes.ok) {
        const openData = await openRes.json();
        if (openData && openData[1] && openData[1].length > 0) {
          targetTitle = openData[1][0];
        }
      }
    } catch {
    }
    let wikiUrl = `https://${preferredWikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(targetTitle)}`;
    let wikiRes = await fetch(wikiUrl, {
      headers: { "User-Agent": "SS-AI-StudyGuru/1.0 (Educational Assistant)" }
    });
    if (!wikiRes.ok && preferredWikiLang !== "en") {
      try {
        const fallbackEnUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(clean)}&limit=3&namespace=0&origin=*&format=json`;
        const fbRes = await fetch(fallbackEnUrl, { headers: { "User-Agent": "SS-AI-StudyGuru/1.0" } });
        if (fbRes.ok) {
          const fbData = await fbRes.json();
          if (fbData && fbData[1] && fbData[1].length > 0) {
            targetTitle = fbData[1][0];
            wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(targetTitle)}`;
            wikiRes = await fetch(wikiUrl, { headers: { "User-Agent": "SS-AI-StudyGuru/1.0" } });
          }
        }
      } catch {
      }
    }
    if (wikiRes.ok && preferredWikiLang === "en" && directive.wikiLang && directive.wikiLang !== "en") {
      try {
        const curData = await wikiRes.clone().json();
        const enTitle = curData?.title || targetTitle;
        const langLinkUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(enTitle)}&prop=langlinks&lllang=${encodeURIComponent(directive.wikiLang)}&format=json&origin=*`;
        const llRes = await fetch(langLinkUrl, { headers: { "User-Agent": "SS-AI-StudyGuru/1.0" } });
        if (llRes.ok) {
          const llJson = await llRes.json();
          const pages = llJson?.query?.pages || {};
          const firstPage = Object.values(pages)[0];
          const localizedTitle = firstPage?.langlinks?.[0]?.["*"];
          if (localizedTitle) {
            const locSummaryRes = await fetch(
              `https://${directive.wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(localizedTitle)}`,
              { headers: { "User-Agent": "SS-AI-StudyGuru/1.0" } }
            );
            if (locSummaryRes.ok) {
              wikiRes = locSummaryRes;
              targetTitle = localizedTitle;
            }
          }
        }
      } catch {
      }
    }
    if (wikiRes.ok) {
      const data = await wikiRes.json();
      if (data && data.extract && data.extract.length > 25) {
        const title = data.title || targetTitle;
        const extract = data.extract;
        const firstSentence = extract.split(". ")[0] + ".";
        if (language === "urdu") {
          return `**Answer:** **${title}** \u06A9\u06D2 \u0645\u062A\u0639\u0644\u0642 \u0645\u0635\u062F\u0642\u06C1 \u062A\u0639\u0644\u06CC\u0645\u06CC \u0645\u0639\u0644\u0648\u0645\u0627\u062A:
${firstSentence}

**Explain:**
\u2022 **\u0628\u0646\u06CC\u0627\u062F\u06CC \u062A\u0639\u0627\u0631\u0641:** ${extract}
\u2022 **\u0627\u06C1\u0645 \u062E\u0635\u0648\u0635\u06CC\u0627\u062A \u0648 \u062D\u0642\u0627\u0626\u0642:** \u06CC\u06C1 \u0645\u0648\u0636\u0648\u0639 \u062F\u0631\u0633\u06CC \u06A9\u062A\u0628 \u0627\u0648\u0631 \u062C\u0646\u0631\u0644 \u0646\u0627\u0644\u062C \u06A9\u0627 \u0645\u0633\u062A\u0646\u062F \u0627\u0648\u0631 \u0627\u06C1\u0645 \u062D\u0635\u06C1 \u06C1\u06D2\u06D4
\u2022 **\u0627\u0645\u062A\u062D\u0627\u0646\u06CC \u0631\u06C1\u0646\u0645\u0627\u0626\u06CC:** \u0627\u0645\u062A\u062D\u0627\u0646 \u0645\u06CC\u06BA \u0627\u06CC\u0633\u06D2 \u0633\u0648\u0627\u0644\u0627\u062A \u06A9\u06D2 \u0644\u06CC\u06D2 \u0627\u06C1\u0645 \u0646\u0627\u0645\u060C \u062A\u0648\u0627\u0631\u06CC\u062E\u060C \u0627\u0648\u0631 \u0628\u0646\u06CC\u0627\u062F\u06CC \u062D\u0642\u0627\u0626\u0642 \u06A9\u0648 \u062A\u0631\u062A\u06CC\u0628 \u0648\u0627\u0631 \u0646\u06A9\u0627\u062A \u0645\u06CC\u06BA \u0644\u06A9\u06BE\u06CC\u06BA\u06D4`;
        } else if (language === "hindi") {
          return `**Answer:** **${title}** \u0915\u0947 \u0938\u0902\u092C\u0902\u0927 \u092E\u0947\u0902 \u092A\u094D\u0930\u093E\u092E\u093E\u0923\u093F\u0915 \u0936\u0948\u0915\u094D\u0937\u0923\u093F\u0915 \u091C\u093E\u0928\u0915\u093E\u0930\u0940:
${firstSentence}

**Explain:**
\u2022 **\u092E\u0941\u0916\u094D\u092F \u092A\u0930\u093F\u091A\u092F:** ${extract}
\u2022 **\u092A\u094D\u0930\u092E\u0941\u0916 \u0924\u0925\u094D\u092F:** \u092F\u0939 \u0935\u093F\u0937\u092F \u0938\u093E\u092E\u093E\u0928\u094D\u092F \u091C\u094D\u091E\u093E\u0928 \u0914\u0930 \u092A\u093E\u0920\u094D\u092F\u0915\u094D\u0930\u092E \u0915\u0947 \u0926\u0943\u0937\u094D\u091F\u093F\u0915\u094B\u0923 \u0938\u0947 \u0905\u0924\u094D\u092F\u0902\u0924 \u092E\u0939\u0924\u094D\u0935\u092A\u0942\u0930\u094D\u0923 \u0939\u0948\u0964
\u2022 **\u092A\u0930\u0940\u0915\u094D\u0937\u093E \u092F\u0941\u0915\u094D\u0924\u093F:** \u0938\u091F\u0940\u0915 \u0924\u0925\u094D\u092F\u094B\u0902 \u0914\u0930 \u092E\u0941\u0916\u094D\u092F \u0936\u092C\u094D\u0926\u094B\u0902 (Key Terms) \u0915\u094B \u0930\u0947\u0916\u093E\u0902\u0915\u093F\u0924 \u0915\u0930\u0915\u0947 \u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u0938\u094D\u0924\u0941\u0924 \u0915\u0930\u0947\u0902\u0964`;
        } else if (language === "english") {
          return `**Answer:** **${title}** \u2014 Verified Reference Summary:
${firstSentence}

**Explain:**
\u2022 **Core Facts & Overview:** ${extract}
\u2022 **Academic Relevance:** This concept forms a foundational topic across textbook syllabi and competitive examinations.
\u2022 **Exam Tip:** Highlight key definitions, dates, and technical terms clearly under structured headings.`;
        } else if (language === "arabic") {
          return `**Answer:** **${title}** \u2014 \u0645\u0644\u062E\u0635 \u0645\u0631\u062C\u0639\u064A \u0645\u0648\u062B\u0651\u0642:
${firstSentence}

**Explain:**
\u2022 **\u0646\u0638\u0631\u0629 \u0639\u0627\u0645\u0629 \u0648\u062D\u0642\u0627\u0626\u0642 \u0623\u0633\u0627\u0633\u064A\u0629:** ${extract}
\u2022 **\u0646\u0635\u064A\u062D\u0629 \u062F\u0631\u0627\u0633\u064A\u0629:** \u0627\u0643\u062A\u0628 \u0627\u0644\u062A\u0639\u0631\u064A\u0641\u0627\u062A \u0648\u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A \u0627\u0644\u0639\u0644\u0645\u064A\u0629 \u0628\u0648\u0636\u0648\u062D \u0641\u064A \u0646\u0642\u0627\u0637 \u0645\u0646\u0638\u0645\u0629.`;
        } else {
          return `**Answer:** **${title}** \u2014 Complete Knowledge Guide:
${firstSentence}

**Explain:**
\u2022 **Core Facts & Overview:** ${extract}
\u2022 **Practical Working & Usage:** Yeh real-world application aur academic syllabus ka bunyadi concept hai.
\u2022 **Exam & Practical Tip:** Key mechanisms aur scientific terminologies ko clear headings mein likhein.`;
        }
      }
    }
  } catch (err) {
  }
  return null;
}
function detectTopicSubject(topic, grade = "") {
  const lower = topic.toLowerCase();
  const gradeLower = grade.toLowerCase();
  const isPhysics = /\b(physics|ohm|volt|voltage|current|resistance|newton|motion|gravity|gravitation|force|acceleration|momentum|inertia|friction|light|optics|mirror|lens|refraction|reflection|electricity|magnet|magnetic|circuit|thermodynamics|entropy|heat|work|energy|power|wave|sound|electrostatics|coulomb|faraday|kirchhoff|hooke|boyle|charles|bernoulli|snell|quantum|relativity|capacitor|inductor|transformer)\b/i.test(lower);
  if (isPhysics) return "physics";
  const isChemistry = /\b(chemistry|chemical|atom|molecule|mole|periodic|acid|base|ph|salt|reaction|oxidation|reduction|redox|covalent|ionic|bond|valency|hydrocarbon|alkane|alkene|organic|inorganic|polymer|electrolysis|solution|molarity|stoichiometry|enthalpy|catalyst|isotopes)\b/i.test(lower);
  if (isChemistry) return "chemistry";
  const isBiology = /\b(biology|cell|mitochondria|photosynthesis|respiration|dna|rna|gene|genetics|evolution|ecosystem|human heart|brain|kidney|digestion|blood|plant|animal|bacteria|virus|enzyme|hormone|nervous system|reproduction|osmosis|diffusion|chlorophyll)\b/i.test(lower);
  if (isBiology) return "biology";
  const isMath = /\b(math|maths|algebra|geometry|trigonometry|calculus|derivative|differentiation|integration|integral|matrix|matrices|determinant|probability|statistics|quadratic|polynomial|pythagoras|triangle|circle|theorem|logarithm|permutation|combination|vector|equation|arithmetic|progression|fraction|percentage)\b/i.test(lower);
  if (isMath) return "math";
  const isHistory = /\b(history|mughal|indus valley|harappa|freedom struggle|independence|1857|gandhi|nehru|ashoka|maurya|gupta|world war|revolution|constitution|article|fundamental rights|parliament|president|governor|democracy|civics|polity|jkssb|upsc|ancient|medieval|modern india)\b/i.test(lower);
  if (isHistory) return "history";
  const isGenuineLaw = gradeLower.includes("law") || gradeLower.includes("bns") || gradeLower.includes("legal") || /\b(bns|bnss|bsa|ipc|crpc|cpc|section\s+\d+|article\s+\d+|penal code|evidence act|contract act|tort|bail|fir|affidavit|plaint|written statement|injunction|stay order|decree|summons|jurisdiction|judiciary|supreme court|high court|magistrate|advocate|legal notice|criminal law|civil law|family law|constitutional law)\b/i.test(lower);
  if (isGenuineLaw) return "law";
  return "general";
}
function generateLocalCheatSheet(topic, grade, language) {
  const cleanTopic = topic.trim() || "General Study";
  const subject = detectTopicSubject(cleanTopic, grade);
  const lower = cleanTopic.toLowerCase();
  if (lower.includes("ohm")) {
    return {
      topicTitle: `Ohm's Law & Electric Circuits (${subject.toUpperCase()})`,
      quickSummary: "1. Statement: At constant temperature, electric current (I) flowing through a metallic conductor is directly proportional to the potential difference (V) across its ends (V \u221D I).\n2. Mathematical Form: V = I \xD7 R, where R is Resistance measured in Ohms (\u03A9).\n3. Graph: A V\u2013I graph for an Ohmic conductor is always a straight line passing through the origin; its slope gives Resistance (R = V/I).",
      guaranteedQuestions: [
        {
          question: "State Ohm's Law and draw/describe the V\u2013I graph for an Ohmic conductor.",
          highYieldAnswer: "\u2022 Statement: Current (I) \u221D Potential Difference (V) provided temperature and physical conditions remain constant.\n\u2022 Derivation: V = I \xB7 R (where R is constant of proportionality called Resistance).\n\u2022 V\u2013I Graph: Straight line passing through origin (0, 0). Slope = \u0394V / \u0394I = R.",
          marksWeightage: "3 Marks (99% Repeated)"
        },
        {
          question: "What is 1 Ohm resistance? Calculate current if V = 12 V and R = 4 \u03A9.",
          highYieldAnswer: "\u2022 1 Ohm: Resistance is 1 \u03A9 when 1 A current flows under a potential difference of 1 V (1 \u03A9 = 1 V / 1 A).\n\u2022 Numerical: Given V = 12 V, R = 4 \u03A9 \u2192 I = V / R = 12 / 4 = 3 A.",
          marksWeightage: "2\u20133 Marks"
        }
      ],
      formulaVault: [
        {
          name: "Ohm's Law",
          formula: "V = I \xD7 R",
          variables: "V = Voltage (Volt, V), I = Current (Ampere, A), R = Resistance (Ohm, \u03A9)",
          tip: "Triangle trick: Cover what you want to find \u2014 V on top, I and R at bottom."
        },
        {
          name: "Resistance of a Wire",
          formula: "R = \u03C1 \xD7 (L / A)",
          variables: "\u03C1 = Resistivity (\u03A9\xB7m), L = Length (m), A = Cross-sectional area (m\xB2)",
          tip: "Resistance increases with length (R \u221D L) and decreases with thickness (R \u221D 1/A)."
        }
      ],
      examinerTraps: [
        {
          trap: "Forgetting the condition 'at constant temperature'",
          howToAvoid: "Ohm's law is only valid when temperature remains constant. Always write 'at constant temperature' in the definition!"
        },
        {
          trap: "Writing mA or k\u03A9 without converting to Ampere / Ohm",
          howToAvoid: "Convert milliamperes (1 mA = 10\u207B\xB3 A) and kilo-ohms (1 k\u03A9 = 10\xB3 \u03A9) before substituting into V = IR."
        }
      ],
      oneLineMemoryTrick: "VIR = 'Very Important Rule' \u2192 V = I \xD7 R (and R doesn't change when V or I changes at constant temp!)",
      disclaimer: "S.S AI Study Guru \u2022 Physics Revision Sheet"
    };
  }
  if (lower.includes("newton")) {
    return {
      topicTitle: `Newton's Laws of Motion (Physics)`,
      quickSummary: "1. First Law (Law of Inertia): An object remains at rest or in uniform straight-line motion unless acted upon by an external unbalanced force.\n2. Second Law: Rate of change of momentum is directly proportional to applied force \u2192 F = m \xD7 a (SI unit: Newton, N).\n3. Third Law: Every action has an equal and opposite reaction acting on two different bodies (F\u2081\u2082 = -F\u2082\u2081).",
      guaranteedQuestions: [
        {
          question: "Derive F = m \xD7 a from Newton's Second Law of Motion.",
          highYieldAnswer: "\u2022 Initial momentum p\u2081 = m\xB7u, Final momentum p\u2082 = m\xB7v in time t.\n\u2022 Rate of change of momentum = (m\xB7v - m\xB7u) / t = m\xB7(v - u)/t = m\xB7a.\n\u2022 By 2nd Law: F \u221D m\xB7a \u2192 F = k\xB7m\xB7a (with k = 1 in SI units, F = m\xB7a).",
          marksWeightage: "3\u20135 Marks"
        },
        {
          question: "Why do passengers jerk forward when a moving bus suddenly stops?",
          highYieldAnswer: "\u2022 Due to Inertia of Motion (Newton's 1st Law): Lower body stops with the bus seat, while upper body tends to stay in forward motion.",
          marksWeightage: "2 Marks"
        }
      ],
      formulaVault: [
        {
          name: "Force (Second Law)",
          formula: "F = m \xD7 a = \u0394p / \u0394t",
          variables: "F = Force (N), m = Mass (kg), a = Acceleration (m/s\xB2), p = Momentum (kg\xB7m/s)",
          tip: "1 Newton = 1 kg\xB7m/s\xB2."
        },
        {
          name: "Conservation of Momentum",
          formula: "m\u2081u\u2081 + m\u2082u\u2082 = m\u2081v\u2081 + m\u2082v\u2082",
          variables: "u = initial velocity, v = final velocity",
          tip: "Always take opposite directions with opposite signs (+ and -)."
        }
      ],
      examinerTraps: [
        {
          trap: "Thinking action and reaction cancel each other out",
          howToAvoid: "Action and reaction NEVER cancel because they act on TWO DIFFERENT objects!"
        }
      ],
      oneLineMemoryTrick: "1-2-3 = I-F-AR \u2192 1st: Inertia, 2nd: F = ma, 3rd: Action-Reaction!",
      disclaimer: "S.S AI Study Guru \u2022 Physics Revision Sheet"
    };
  }
  const subjectLabels = {
    physics: "Physics",
    chemistry: "Chemistry",
    biology: "Biology",
    math: "Mathematics",
    history: "History & Civics",
    law: "Law & Legal Studies",
    general: grade || "Academic Study"
  };
  const subjectLabel = subjectLabels[subject];
  const subjectFormulaDefault = subject === "physics" || subject === "chemistry" ? {
    name: `${cleanTopic} \u2014 Core Equation / Law`,
    formula: "Identify Governing Equation & SI Units",
    variables: "List each physical quantity, symbol, and standard SI unit clearly.",
    tip: "Write 'Given \u2192 Formula \u2192 Substitution \u2192 Unit' in every numerical answer."
  } : subject === "math" ? {
    name: `${cleanTopic} \u2014 Key Formula / Identity`,
    formula: "State Theorem / Standard Algebraic Expression",
    variables: "Define every variable, domain constraint, and step transformation.",
    tip: "Show intermediate steps clearly; box the final simplified result."
  } : subject === "biology" ? {
    name: `${cleanTopic} \u2014 Biological Process / Pathway`,
    formula: "Input / Reactants \u2192 Key Organelle / Mechanism \u2192 Output",
    variables: "Label key enzymes, cell structures, and biological functions.",
    tip: "Include a neat labeled diagram whenever possible for extra marks."
  } : subject === "history" ? {
    name: `${cleanTopic} \u2014 Timeline & Key Milestones`,
    formula: "Background Cause \u2192 Turning Point / Date \u2192 Historical Impact",
    variables: "Key dates, personalities, places, and constitutional/historical outcomes.",
    tip: "Highlight exact years, names, and primary causes in bullet points."
  } : subject === "law" ? {
    name: `${cleanTopic} \u2014 Statutory Provision & Elements`,
    formula: "Relevant Act & Section \u2192 Essential Elements \u2192 Legal Consequence",
    variables: "Applicable statutory section, landmark precedent, and jurisdiction.",
    tip: "Cite exact Act/Section numbers and essential ingredients clearly."
  } : {
    name: `${cleanTopic} \u2014 Core Principle & Key Takeaways`,
    formula: "Definition \u2192 Core Mechanism / Rule \u2192 Real-World Application",
    variables: "Primary terms, key facts, and subject-specific examples.",
    tip: "Keep answers crisp with bold headings and 3 structured points."
  };
  return {
    topicTitle: `${cleanTopic} \u2022 ${subjectLabel} Revision Sheet`,
    quickSummary: `1. Core Concept (${subjectLabel}): Understand the exact textbook definition and primary rule governing "${cleanTopic}".
2. Key Mechanism / Facts: Break "${cleanTopic}" into clear cause-and-effect points, formulas, or key characteristics.
3. Exam Presentation: Write answers in crisp numbered points with highlighted keywords and accurate examples.`,
    guaranteedQuestions: [
      {
        question: subject === "law" ? `Explain the key legal provisions and essential elements of ${cleanTopic}.` : `Define ${cleanTopic} and explain its main principles, working, or key features.`,
        highYieldAnswer: subject === "law" ? `\u2022 State the exact Act, Section, or constitutional provision.
\u2022 List essential legal ingredients and exceptions.
\u2022 Give a brief landmark case or practical illustration.` : `\u2022 Start with a precise 1\u20132 line textbook definition.
\u2022 Explain the core rule, equation, or mechanism step by step.
\u2022 Include a clear example or labeled diagram for full marks.`,
        marksWeightage: "3\u20135 Marks (High Probability)"
      },
      {
        question: `What are the important applications or significance of ${cleanTopic}?`,
        highYieldAnswer: `\u2022 Write 2 real-world or syllabus-based applications.
\u2022 Mention any key condition, exception, or boundary limit.`,
        marksWeightage: "2\u20133 Marks"
      }
    ],
    formulaVault: [subjectFormulaDefault],
    examinerTraps: [
      {
        trap: subject === "physics" || subject === "chemistry" || subject === "math" ? `Missing units, sign errors, or skipping intermediate steps in ${cleanTopic}` : `Writing vague paragraphs without key terms in ${cleanTopic}`,
        howToAvoid: subject === "physics" || subject === "chemistry" || subject === "math" ? "Convert all values to standard SI units first, check +/- signs carefully, and underline the final unit." : "Use clear subheadings, exact technical terms/dates, and concise bullet points."
      }
    ],
    oneLineMemoryTrick: `Break "${cleanTopic.slice(0, 28)}" into 3 steps: Define \u2192 Key Rule/Fact \u2192 Example!`,
    disclaimer: `S.S AI Study Guru \u2022 ${subjectLabel} Revision Sheet`
  };
}
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = process.env.NODE_ENV === "production" ? process.env.PORT ? parseInt(process.env.PORT, 10) : 3e3 : 3e3;
  app.use((req, res, next) => {
    const reqOrigin = String(req.headers.origin || "");
    if (req.path.startsWith("/api/pdf") || req.path.startsWith("/api/training")) {
      const isAllowedStrictOrigin = reqOrigin === "https://localhost" || reqOrigin === "capacitor://localhost" || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqOrigin) || /^https:\/\/[a-z0-9-]+\.(?:asia-southeast1\.)?run\.app$/i.test(reqOrigin);
      if (isAllowedStrictOrigin) {
        res.setHeader("Access-Control-Allow-Origin", reqOrigin);
        res.setHeader("Vary", "Origin");
      }
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
      if (req.method === "OPTIONS") {
        return res.sendStatus(isAllowedStrictOrigin || !reqOrigin ? 204 : 403);
      }
      return next();
    }
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
  const resolveCanonicalBaseUrl = (req) => {
    const CANONICAL_PROD_URL = "https://ai-assistant-660206054433.asia-southeast1.run.app";
    const proto = req.headers["x-forwarded-proto"]?.split(",")[0] || req.protocol || "https";
    const host = (req.get("host") || "").trim();
    const envUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1") && !host.includes("ais-dev-") && !host.includes("ais-pre-")) {
      return `${proto}://${host}`.replace(/\/$/, "");
    }
    if (envUrl && !envUrl.includes("ais-dev-") && !envUrl.includes("ais-pre-")) {
      return envUrl;
    }
    return CANONICAL_PROD_URL;
  };
  app.get("/robots.txt", (req, res) => {
    const baseUrl = resolveCanonicalBaseUrl(req);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(`# S.S AI Study Guru Robots.txt
# Founded by Shahid Ahmad Sheikh

User-agent: *
Allow: /
Allow: /privacy.html
Allow: /privacy-policy
Allow: /offline.html
Allow: /manifest.json

Sitemap: ${baseUrl}/sitemap.xml
`);
  });
  app.get("/sitemap.xml", (req, res) => {
    const baseUrl = resolveCanonicalBaseUrl(req);
    const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=home</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=about</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=founder</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=products</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=solutions</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=technology</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=partnerships</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=investors</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=careers</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=company&amp;page=contact</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=training</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=training&amp;lab=interview</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=training&amp;lab=car</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/?view=training&amp;lab=medical</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/privacy-policy</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
  <url>
    <loc>${baseUrl}/privacy.html</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
</urlset>`);
  });
  const publicPath = import_path2.default.join(process.cwd(), "public");
  app.use(import_express.default.static(publicPath, {
    dotfiles: "allow",
    setHeaders: (res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "public, max-age=3600");
    }
  }));
  const sendAssetlinks = (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=3600");
    const assetlinksPath = import_path2.default.join(publicPath, ".well-known", "assetlinks.json");
    if (import_fs2.default.existsSync(assetlinksPath)) {
      try {
        const content = import_fs2.default.readFileSync(assetlinksPath, "utf-8");
        return res.send(content);
      } catch (err) {
        console.error("Error reading assetlinks.json:", err);
      }
    }
    return res.json([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.ss.aistudyguruapp",
          sha256_cert_fingerprints: [
            "E6:63:E1:53:6D:F8:EC:4D:2C:BD:B5:A2:3D:57:2F:90:42:82:64:37:12:91:2C:5B:1B:C6:E0:43:85:3D:7C:22",
            "14:6D:E9:7F:0F:52:EA:CB:58:3B:56:88:51:7A:B7:AE:E3:6B:4C:BA:FE:0C:44:8D:19:D4:56:32:0A:79:BD:05"
          ]
        }
      },
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.ssstudyguru.app",
          sha256_cert_fingerprints: [
            "E6:63:E1:53:6D:F8:EC:4D:2C:BD:B5:A2:3D:57:2F:90:42:82:64:37:12:91:2C:5B:1B:C6:E0:43:85:3D:7C:22",
            "14:6D:E9:7F:0F:52:EA:CB:58:3B:56:88:51:7A:B7:AE:E3:6B:4C:BA:FE:0C:44:8D:19:D4:56:32:0A:79:BD:05"
          ]
        }
      }
    ]);
  };
  app.get("/.well-known/assetlinks.json", sendAssetlinks);
  app.get("/assetlinks.json", sendAssetlinks);
  app.get("/manifest.json", (req, res) => {
    res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.sendFile(import_path2.default.join(publicPath, "manifest.json"));
  });
  app.use(import_express.default.json({ limit: "50mb" }));
  app.use(import_express.default.urlencoded({ limit: "50mb", extended: true }));
  app.use((err, req, res, next) => {
    if (err) {
      console.error("Payload/Middleware error:", err?.message || err);
      return res.status(err.status || 400).json({
        error: err.message || "Invalid payload or payload too large.",
        status: "error"
      });
    }
    next();
  });
  app.post("/api/tts", async (req, res) => {
    try {
      const { text, language = "hinglish", speechCode } = req.body || {};
      if (!text || typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text is required." });
      }
      const sanitized = text.replace(/```[\s\S]*?```/g, " ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/https?:\/\/\S+/gi, " ").replace(/[*#_~`>•|]/g, " ").replace(/\$\$?/g, " ").replace(/\\([a-zA-Z]+)/g, " $1 ").replace(/\s+/g, " ").trim();
      if (!sanitized) {
        return res.status(400).json({ error: "Speakable text is empty." });
      }
      let chunk = sanitized;
      if (chunk.length > 195) {
        const sliced = chunk.slice(0, 195);
        const lastSpace = sliced.lastIndexOf(" ");
        chunk = (lastSpace > 100 ? sliced.slice(0, lastSpace) : sliced).trim();
      }
      const lowerLang = String(language || "").toLowerCase();
      const lowerCode = String(speechCode || "").toLowerCase();
      const hasArabicScript = /[\u0600-\u06FF]/.test(chunk);
      const hasDevanagariScript = /[\u0900-\u097F]/.test(chunk);
      let langCode = "hi";
      if (lowerLang.includes("arabic") || lowerCode.startsWith("ar")) {
        langCode = "ar";
      } else if (lowerLang.includes("kashmiri") || lowerLang.includes("urdu") || lowerLang.includes("sindhi") || lowerLang.includes("pashto") || lowerCode.startsWith("ur")) {
        langCode = hasArabicScript ? "ur" : hasDevanagariScript ? "hi" : "hi";
      } else if (lowerLang.includes("hindi") || lowerCode.startsWith("hi")) {
        langCode = "hi";
      } else if (lowerLang.includes("hinglish")) {
        langCode = hasArabicScript ? "ur" : "hi";
      } else if (lowerLang.includes("bengali") || lowerCode.startsWith("bn")) {
        langCode = "bn";
      } else if (lowerLang.includes("tamil") || lowerCode.startsWith("ta")) {
        langCode = "ta";
      } else if (lowerLang.includes("telugu") || lowerCode.startsWith("te")) {
        langCode = "te";
      } else if (lowerLang.includes("gujarati") || lowerCode.startsWith("gu")) {
        langCode = "gu";
      } else if (lowerLang.includes("marathi") || lowerCode.startsWith("mr")) {
        langCode = "mr";
      } else if (lowerLang.includes("punjabi") || lowerCode.startsWith("pa")) {
        langCode = "pa";
      } else if (lowerLang.includes("spanish") || lowerCode.startsWith("es")) {
        langCode = "es";
      } else if (lowerLang.includes("german") || lowerCode.startsWith("de")) {
        langCode = "de";
      } else if (lowerLang.includes("french") || lowerCode.startsWith("fr")) {
        langCode = "fr";
      } else if (lowerLang.includes("english") || lowerCode.startsWith("en")) {
        langCode = lowerCode === "en-us" || lowerCode === "en-gb" ? lowerCode : "en-IN";
      } else if (hasArabicScript) {
        langCode = "ur";
      } else if (hasDevanagariScript) {
        langCode = "hi";
      } else {
        langCode = "en-IN";
      }
      const googleTtsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${encodeURIComponent(langCode)}&ttsspeed=1&client=tw-ob`;
      const response = await fetch(googleTtsUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Referer": "https://translate.google.com/"
        }
      });
      if (response.ok) {
        const audioBuffer = await response.arrayBuffer();
        if (audioBuffer.byteLength > 0) {
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Cache-Control", "public, max-age=86400");
          return res.send(Buffer.from(audioBuffer));
        }
      }
      return res.status(502).json({ error: "TTS service unavailable", fallback: true });
    } catch (err) {
      console.error("TTS generation error:", err?.message || err);
      return res.status(500).json({ error: "TTS error", fallback: true });
    }
  });
  app.post("/api/transcribe-audio", async (req, res) => {
    try {
      const { audioBase64, mimeType = "audio/webm", speechCode = "en-IN" } = req.body || {};
      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ error: "Audio payload is required." });
      }
      const cleanBase64 = audioBase64.includes(",") ? audioBase64.split(",").pop() || "" : audioBase64;
      if (!cleanBase64) {
        return res.status(400).json({ error: "Empty audio data." });
      }
      const ai = getGenAIForCall();
      if (!ai) {
        return res.status(503).json({ error: "Transcription service unavailable." });
      }
      const safeMime = String(mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
      const prompt = `Transcribe the spoken audio accurately word-for-word in its spoken language (locale hint: ${speechCode}). Return ONLY the clean spoken transcript text without timestamps, speaker labels, or quotes. If no clear speech is heard, return an empty string.`;
      let transcript = "";
      for (const modelName of ["gemini-3.5-transcribe", "gemini-4-hydrogen"]) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: safeMime,
                    data: cleanBase64
                  }
                },
                { text: prompt }
              ]
            }
          });
          transcript = (response.text || "").trim();
          if (transcript !== void 0) break;
        } catch {
        }
      }
      return res.json({ transcript });
    } catch (err) {
      console.error("Audio transcribe error:", err?.message || err);
      return res.status(500).json({ error: "Transcription failed." });
    }
  });
  app.post("/api/generate-image", async (req, res) => {
    try {
      const { prompt, aspectRatio = "1:1" } = req.body || {};
      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        return res.status(400).json({ error: "Prompt is required." });
      }
      const ai = getGenAIForCall();
      let enhancedEnglishPrompt = prompt.trim();
      if (ai) {
        try {
          const enhanceResponse = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: `You are an expert AI Image Prompt Engineer.
The user requested an image or photo in Roman Urdu, Urdu, Hindi, or English: "${prompt}".
Generate the most accurate, high-fidelity English prompt (max 30 words) for an image generator.
Rules:
1. If the user asks for a MAP (e.g. India map, world map), educational chart, atlas, or diagram: Output a clean, accurate 2D cartographic political map with clear boundaries, educational atlas style, isolated on clean background. Absolutely NO sci-fi, glowing, futuristic, or fantasy landscape elements.
2. If the user asks for a real person, animal, nature, place, or object: Output a clean, crisp, natural realistic photograph with natural lighting.
3. If the user asks for artistic/painting style: Match their requested style accurately.
4. Output ONLY the plain English prompt text without quotes, prefixes, or explanations.`,
            config: { maxOutputTokens: 60, temperature: 0.3 }
          });
          const text = enhanceResponse.text?.trim();
          if (text && text.length > 5) {
            enhancedEnglishPrompt = text.replace(/["']/g, "").trim();
          }
        } catch {
        }
      }
      let width = 1024;
      let height = 1024;
      if (aspectRatio === "16:9") {
        width = 1280;
        height = 720;
      } else if (aspectRatio === "9:16") {
        width = 720;
        height = 1280;
      } else if (aspectRatio === "4:3") {
        width = 1024;
        height = 768;
      } else if (aspectRatio === "3:4") {
        width = 768;
        height = 1024;
      }
      const seed = Math.floor(Math.random() * 1e7);
      const encoded = encodeURIComponent(enhancedEnglishPrompt.slice(0, 350));
      const imageUrl = `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&model=flux&nologo=true&seed=${seed}`;
      return res.json({
        imageUrl,
        enhancedPrompt: enhancedEnglishPrompt,
        source: "neural-flux",
        success: true
      });
    } catch {
      const seed = Math.floor(Math.random() * 1e7);
      const safePrompt = encodeURIComponent((req.body?.prompt || "vibrant digital art 8k masterpiece").slice(0, 150));
      return res.json({
        imageUrl: `https://image.pollinations.ai/prompt/${safePrompt}?width=1024&height=1024&model=flux&nologo=true&seed=${seed}`,
        enhancedPrompt: req.body?.prompt || "Digital Art",
        source: "neural-flux",
        success: true
      });
    }
  });
  app.get("/api/warmup", (req, res) => {
    const hasKey = !!(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
    return res.json({ status: "warm", aiReady: hasKey, timestamp: Date.now() });
  });
  app.post("/api/chat", async (req, res) => {
    try {
      const { query, language = "hinglish", mode = "guru", useSearch } = req.body;
      if (!query || typeof query !== "string") {
        return res.status(400).json({ error: "Query is required." });
      }
      const cacheKey = getCacheKey(query, language, mode);
      const cached = getFromCache(cacheKey);
      if (cached && cached.text) {
        return res.json({
          response: cached.text,
          sources: cached.sources,
          groundedWithGoogle: cached.groundedWithGoogle || false,
          fallback: false,
          fromCache: true
        });
      }
      const systemInstruction = getTutorSystemInstruction(language);
      const isCurrentQuery = useSearch === true || /\b(google search|search web|live web|search internet)\b/i.test(query);
      if (isCurrentQuery) {
        try {
          const ai = getGenAIForCall();
          if (ai) {
            const searchConfig = {
              systemInstruction,
              temperature: 0.3,
              tools: [{ googleSearch: {} }]
            };
            let searchRes = null;
            for (const sModel of ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-latest"]) {
              try {
                searchRes = await generateWithTimeout(
                  ai.models.generateContent({
                    model: sModel,
                    contents: wrapQueryWithLanguageLock(query, language),
                    config: searchConfig
                  }),
                  6e3
                );
                if (searchRes && searchRes.text) break;
              } catch {
              }
            }
            if (searchRes && searchRes.text) {
              const text = searchRes.text || "";
              const chunks = searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks;
              const sources = (chunks || []).filter((c) => c.web?.uri).map((c) => ({
                title: c.web.title || "Google Search Source",
                uri: c.web.uri
              }));
              if (text.trim()) {
                saveToCache(cacheKey, { text, sources, groundedWithGoogle: true });
                return res.json({
                  response: text,
                  sources,
                  groundedWithGoogle: true,
                  fallback: false
                });
              }
            }
          }
        } catch (err) {
          console.warn("Search grounding fallback to standard:", err?.status || err?.message?.slice(0, 100));
        }
      }
      let responseText = "";
      let success = false;
      const lockedContents = wrapQueryWithLanguageLock(query, language);
      for (const modelName of MODELS_FALLBACK) {
        const ai = getGenAIForCall();
        if (!ai) break;
        try {
          const config = buildModelConfig(
            modelName,
            systemInstruction,
            mode === "quick" ? 600 : 1800,
            0.25
          );
          const response = await generateWithTimeout(
            ai.models.generateContent({
              model: modelName,
              contents: lockedContents,
              config
            }),
            22e3
          );
          responseText = response.text || "";
          if (responseText.trim()) {
            success = true;
            saveToCache(cacheKey, { text: responseText });
            break;
          }
        } catch (err) {
          const isRateLimit = err?.status === 429 || err?.message?.includes("RESOURCE_EXHAUSTED") || err?.message?.includes("429");
          const isUnavailable = err?.status === 503 || err?.message?.includes("UNAVAILABLE") || err?.message?.includes("high demand");
          console.debug(`Model ${modelName} ${isRateLimit ? "rate limit (429)" : isUnavailable ? "high demand (503)" : "unavailable"}, trying next:`, err?.status || err?.message?.slice(0, 100));
          if (isRateLimit) {
            rotateApiKey();
            await delay(200);
          }
          continue;
        }
      }
      if (success) {
        return res.json({ response: responseText, fallback: false });
      } else {
        const wikiAnswer = await fetchEncyclopediaFallback(query, language);
        if (wikiAnswer) {
          return res.json({ response: wikiAnswer, fallback: false, sources: [{ title: "Verified Academic Encyclopedia", uri: "https://en.wikipedia.org" }] });
        }
        return res.json({ response: null, fallback: true });
      }
    } catch (err) {
      return res.json({ response: null, fallback: true });
    }
  });
  app.post("/api/chat/stream", async (req, res) => {
    const { query, language = "hinglish", mode = "guru", useSearch } = req.body;
    if (!query || typeof query !== "string") {
      return res.status(400).json({ error: "Query is required." });
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }
    try {
      const cacheKey = getCacheKey(query, language, mode);
      const cached = getFromCache(cacheKey);
      if (cached && cached.text) {
        const words = cached.text.split(" ");
        for (let i = 0; i < words.length; i += 4) {
          const piece = words.slice(i, i + 4).join(" ") + (i + 4 < words.length ? " " : "");
          res.write(`data: ${JSON.stringify({ text: piece })}

`);
          if (typeof res.flush === "function") res.flush();
          await delay(20);
        }
        if (cached.sources && cached.sources.length > 0) {
          res.write(`data: ${JSON.stringify({ sources: cached.sources, groundedWithGoogle: cached.groundedWithGoogle || false })}

`);
        }
        res.write("data: [DONE]\n\n");
        return res.end();
      }
      const isCurrentQuery = useSearch === true || /\b(google search|search web|live web|search internet)\b/i.test(query);
      const systemInstruction = getTutorSystemInstruction(language);
      if (isCurrentQuery) {
        try {
          const ai = getGenAIForCall();
          if (ai) {
            const searchConfig = {
              systemInstruction,
              temperature: 0.3,
              tools: [{ googleSearch: {} }]
            };
            let searchStream = null;
            for (const sModel of ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-latest"]) {
              try {
                const streamPromise = ai.models.generateContentStream({
                  model: sModel,
                  contents: wrapQueryWithLanguageLock(query, language),
                  config: searchConfig
                });
                searchStream = await generateWithTimeout(streamPromise, 6e3);
                if (searchStream) break;
              } catch {
              }
            }
            if (!searchStream) throw new Error("Search stream unavailable");
            let streamStarted2 = false;
            let chunksMetadata = [];
            for await (const chunk of searchStream) {
              const chunkText = chunk.text;
              if (chunkText) {
                streamStarted2 = true;
                res.write(`data: ${JSON.stringify({ text: chunkText })}

`);
                if (typeof res.flush === "function") res.flush();
              }
              if (chunk.candidates?.[0]?.groundingMetadata?.groundingChunks) {
                chunksMetadata = chunk.candidates[0].groundingMetadata.groundingChunks;
              }
            }
            if (streamStarted2) {
              const sources = (chunksMetadata || []).filter((c) => c.web?.uri).map((c) => ({
                title: c.web.title || "Google Search Source",
                uri: c.web.uri
              }));
              if (sources.length > 0) {
                res.write(`data: ${JSON.stringify({ sources, groundedWithGoogle: true })}

`);
              }
              res.write("data: [DONE]\n\n");
              return res.end();
            }
          }
        } catch (streamSearchErr) {
          console.warn("Search stream fallback to rapid models:", streamSearchErr?.status || streamSearchErr?.message?.slice(0, 100));
        }
      }
      let streamStarted = false;
      let accumulatedStreamText = "";
      const lockedStreamContents = wrapQueryWithLanguageLock(query, language);
      for (const modelName of MODELS_FALLBACK) {
        const ai = getGenAIForCall();
        if (!ai) break;
        try {
          const config = buildModelConfig(
            modelName,
            systemInstruction,
            mode === "quick" ? 600 : 1800,
            0.25
          );
          const responseStreamPromise = ai.models.generateContentStream({
            model: modelName,
            contents: lockedStreamContents,
            config
          });
          const responseStream = await generateWithTimeout(responseStreamPromise, 22e3);
          for await (const chunk of responseStream) {
            const chunkText = chunk.text;
            if (chunkText) {
              streamStarted = true;
              accumulatedStreamText += chunkText;
              res.write(`data: ${JSON.stringify({ text: chunkText })}

`);
              if (typeof res.flush === "function") {
                res.flush();
              }
            }
          }
          if (streamStarted) {
            if (accumulatedStreamText.trim().length > 15) {
              saveToCache(cacheKey, { text: accumulatedStreamText });
            }
            break;
          }
        } catch (err) {
          const isRateLimit = err?.status === 429 || err?.message?.includes("RESOURCE_EXHAUSTED") || err?.message?.includes("429");
          const isUnavailable = err?.status === 503 || err?.message?.includes("UNAVAILABLE") || err?.message?.includes("high demand");
          console.debug(`Stream model ${modelName} ${isRateLimit ? "rate limit (429)" : isUnavailable ? "high demand (503)" : "unavailable"}, trying next:`, err?.status || err?.message?.slice(0, 100));
          if (isRateLimit) {
            rotateApiKey();
            await delay(200);
          }
          continue;
        }
      }
      if (!streamStarted) {
        const wikiAnswer = await fetchEncyclopediaFallback(query, language);
        if (wikiAnswer) {
          res.write(`data: ${JSON.stringify({ text: wikiAnswer })}

`);
          res.write(`data: ${JSON.stringify({ sources: [{ title: "Verified Academic Encyclopedia", uri: "https://en.wikipedia.org" }], groundedWithGoogle: false })}

`);
        } else {
          res.write(`data: ${JSON.stringify({ fallback: true })}

`);
        }
      }
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (err) {
      console.error("Chat stream endpoint error:", err?.message || err);
      res.write(`data: ${JSON.stringify({ fallback: true })}

`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  });
  app.post("/api/cheat-sheet", async (req, res) => {
    const { topic = "Class 10 Light and Reflection", grade = "General / All Levels", language = "hinglish" } = req.body || {};
    try {
      if (!topic || typeof topic !== "string" || !topic.trim()) {
        return res.json(generateLocalCheatSheet("General Physics & Science", grade, language));
      }
      const ai = getGenAIForCall();
      if (!ai) {
        return res.json(generateLocalCheatSheet(topic, grade, language));
      }
      const detectedSubject = detectTopicSubject(topic, grade);
      const systemInstruction = `You are the "5-Minute Rapid Exam Cheat Sheet Architect" for S.S AI Study Guru (created by Shahid Ahmad Sheikh).
Your mission: Generate a 100% authentic, subject-accurate, high-yield 1-page revision sheet for the student's question or topic.

CRITICAL DOMAIN & SUBJECT AUTO-DETECTION RULES:
1. Auto-detect the TRUE academic subject from the topic/question itself (Physics, Chemistry, Biology, Mathematics, History, Civics/Polity, Computer Science, Economics, or Legal/Law) \u2014 EVEN IF the selected level is "General Study" or "General Revision"! (Detected hint: "${detectedSubject}").
2. STRICTLY NO CROSS-DOMAIN MIXING OR PLACEHOLDERS:
   - Never inject legal/court terms (such as Actus Reus, Mens Rea, Statutory Sections, Kanooni Dharaayein, or Court Jurisdiction) into Science, Math, History, or General topics! (Note: "Ohm's Law", "Newton's Laws", "Snell's Law", "Boyle's Law", "Coulomb's Law" are PHYSICS/CHEMISTRY, NOT Law!)
   - Never use generic filler phrases like "Standard Formula / Governing Equation" or "Direct Rule / Proportional Relationship".
3. Provide REAL, textbook-grade content:
   - Real, exact definitions and direct answers to the user's question.
   - For Physics, Chemistry, and Math: include REAL formulas, equations, derivations, balanced chemical equations, SI units, and worked constants.
   - For Biology/History: include real biological pathways/processes or exact dates, events, and historical facts.
   - Real, high-probability exam questions with complete model answers.
   - Practical, memorable mnemonics/memory tricks tailored specifically to this topic.

${buildStrictLanguageInstructionBlock(language)}
Target Exam/Grade Level: ${grade}.

Return ONLY valid JSON adhering strictly to this schema (all field values MUST be written strictly in the Target Language above, regardless of what language the input topic is in):
{
  "topicTitle": "Exact Topic Name \u2022 Detected Subject",
  "quickSummary": "Direct 3-point summary answering the question/topic with exact definitions and facts",
  "guaranteedQuestions": [
    {
      "question": "Real high-yield exam question directly related to the topic",
      "highYieldAnswer": "Complete textbook-grade bulleted answer with key terms, derivation steps, or facts",
      "marksWeightage": "2-5 Marks"
    }
  ],
  "formulaVault": [
    {
      "name": "Actual Formula / Law / Key Rule Name",
      "formula": "Real mathematical equation, derivation step, or chemical reaction",
      "variables": "Exact meaning and SI units of every symbol",
      "tip": "Practical numerical or exam application tip"
    }
  ],
  "examinerTraps": [
    {
      "trap": "Specific real mistake students make on THIS exact topic",
      "howToAvoid": "Exact fix to score full marks"
    }
  ],
  "oneLineMemoryTrick": "Specific, catchy memory trick or mnemonic for this exact topic",
  "disclaimer": "S.S AI Study Guru \u2022 Verified Revision Sheet"
}`;
      const langDirective = getLanguageDirective(language);
      const prompt = `Generate an authentic, subject-accurate 5-Minute Exam Cheat Sheet for: "${topic}" (Level: ${grade}). CRITICAL: Write EVERY JSON field value strictly in ${langDirective.label} (${langDirective.script}), even if the topic/question was typed in another language. Respond ONLY with valid JSON.`;
      let jsonResult = null;
      for (const modelName of MODELS_FALLBACK) {
        const currentAi = getGenAIForCall();
        if (!currentAi) break;
        try {
          const config = {
            systemInstruction,
            responseMimeType: "application/json",
            maxOutputTokens: 1800
          };
          if (modelName === "gemini-3.8-flash" || modelName === "gemini-3.1-flash-lite" || modelName === "gemini-3.5-flash-lite") {
            config.thinkingConfig = { thinkingLevel: import_genai2.ThinkingLevel.MINIMAL };
          } else {
            config.temperature = 0.2;
          }
          const response = await generateWithTimeout(
            currentAi.models.generateContent({
              model: modelName,
              contents: prompt,
              config
            }),
            15e3
          );
          if (response.text) {
            try {
              jsonResult = JSON.parse(response.text);
              if (jsonResult && jsonResult.topicTitle) {
                break;
              }
            } catch {
              const cleaned = response.text.replace(/```json/gi, "").replace(/```/g, "").trim();
              jsonResult = JSON.parse(cleaned);
              if (jsonResult && jsonResult.topicTitle) {
                break;
              }
            }
          }
        } catch (mErr) {
          const isRateLimit = mErr?.status === 429 || mErr?.message?.includes("RESOURCE_EXHAUSTED") || mErr?.message?.includes("429");
          if (isRateLimit) {
            rotateApiKey();
            await delay(200);
          }
        }
      }
      if (jsonResult && jsonResult.topicTitle) {
        return res.json(jsonResult);
      }
      return res.json(generateLocalCheatSheet(topic, grade, language));
    } catch (error) {
      console.error("Cheat Sheet API error:", error);
      return res.json(generateLocalCheatSheet(topic, grade, language));
    }
  });
  app.post("/api/citizen-justice", async (req, res) => {
    try {
      const {
        applicantName = "Mohammad Yousuf Sheikh",
        parentage = "S/o Ghulam Ahmad Sheikh",
        address = "Main Town, District Anantnag, J&K",
        phone = "+91 94190 00000",
        problem = "",
        language = "urdu",
        formatType = "petition"
        // 'petition' or 'simple_darkhwast'
      } = req.body || {};
      const trackingRef = `CITIZEN-LEGAL/${(/* @__PURE__ */ new Date()).getFullYear()}/${Math.floor(1e5 + Math.random() * 9e5)}`;
      const currentDate = (/* @__PURE__ */ new Date()).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
      const ai = getGenAIForCall();
      if (!ai || !problem.trim()) {
        return res.json({ text: null, fallback: true, ref: trackingRef });
      }
      const systemInstruction = `You are the Official Legal & Citizen Grievance Drafting Engine for S.S AI (Founded by SHAHID AHMAD SHEIKH).
CRITICAL FORMATTING MANDATES:
1. NEVER output markdown asterisks or stars (like **To,** or **1. Applicant:** or **Ref:**). Output 100% CLEAN PLAIN TEXT suitable for direct printing on official A4 / Stamp Paper.
2. NEVER output "Answer:" or "Explain:" or "Core Concept" or "Exam Tip". You are drafting a legal petition, NOT tutoring a student.
3. Use clean UPPERCASE titles, clear paragraph numbers (1., 2., 3., 4.), and proper spacing.
4. Output in the requested language:
   - If language is 'urdu': Write formal, high-standard Urdu petition / Darkhwast.
   - If language is 'english': Write formal statutory High Court / Administrative notice.
   - If language is 'hindi': Write formal Hindi grievance petition.
   - If language is 'kashmiri': Write clear Kashmiri / Urdu summary petition.
5. End with Verification Affidavit, Date, Place, and Applicant Signature block, followed by the Statutory Self-Drafting Disclaimer.`;
      const prompt = `Draft a 100% clean official grievance petition (NO asterisks like **, NO "Answer:" or "Explain:" tags) with these details:
Ref Tracking No: ${trackingRef}
Date: ${currentDate}
Applicant Name: ${applicantName}
Parentage: ${parentage}
Address: ${address}
Phone: ${phone}
Language: ${language}
Format Type: ${formatType}

Citizen Grievance / Problem:
"${problem}"`;
      let cleanDraft = "";
      for (const modelName of MODELS_FALLBACK) {
        try {
          const config = {
            systemInstruction,
            temperature: 0.2,
            maxOutputTokens: 1200
          };
          if (modelName === "gemini-3.1-flash-lite" || modelName === "gemini-3.5-flash-lite") {
            config.thinkingConfig = { thinkingLevel: import_genai2.ThinkingLevel.MINIMAL };
          }
          const response = await generateWithTimeout(
            ai.models.generateContent({
              model: modelName,
              contents: prompt,
              config
            }),
            5e3
          );
          if (response.text && response.text.trim()) {
            cleanDraft = response.text.replace(/\*\*/g, "").replace(/\*/g, "").replace(/^Answer\s*:\s*/i, "").replace(/\n\s*Explain\s*:[\s\S]*$/i, "").trim();
            if (cleanDraft) break;
          }
        } catch (err) {
          continue;
        }
      }
      if (cleanDraft) {
        return res.json({ text: cleanDraft, fallback: false, ref: trackingRef });
      }
      return res.json({ text: null, fallback: true, ref: trackingRef });
    } catch (error) {
      return res.json({ text: null, fallback: true });
    }
  });
  app.get("/privacy-policy", (req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.sendFile(import_path2.default.join(publicPath, "privacy.html"));
  });
  const pdfUpload = (0, import_multer.default)({
    storage: import_multer.default.memoryStorage(),
    limits: {
      fileSize: 20 * 1024 * 1024,
      // 20 MB max
      files: 1
    },
    fileFilter: (_req, file, cb) => {
      const isPdfMime = file.mimetype === "application/pdf" || file.mimetype === "application/x-pdf";
      const isPdfExt = file.originalname.toLowerCase().endsWith(".pdf");
      if (isPdfMime || isPdfExt) {
        cb(null, true);
      } else {
        cb(new Error("Only PDF (.pdf) documents are allowed."));
      }
    }
  });
  app.post(
    "/api/pdf/upload",
    requireFirebaseAuth,
    (req, res, next) => {
      pdfUpload.single("file")(req, res, (err) => {
        if (err) {
          const status = err?.code === "LIMIT_FILE_SIZE" ? 413 : 400;
          const message = err?.code === "LIMIT_FILE_SIZE" ? "PDF exceeds the 20 MB upload limit. Please upload a smaller file or chapter." : err?.message || "PDF upload failed.";
          return res.status(status).json({ error: message });
        }
        next();
      });
    },
    async (req, res) => {
      try {
        if (!req.file || !req.file.buffer) {
          return res.status(400).json({ error: "Please select a PDF file to upload." });
        }
        const safeName = import_path2.default.basename(req.file.originalname || "document.pdf").replace(/[^\w.\-() ]+/g, "_").slice(0, 180);
        const ai = getGenAIForCall();
        const { pageCount, pages, usedOcrFallback } = await extractPdfPagesFromBuffer(
          req.file.buffer,
          ai
        );
        const chunks = chunkPdfPages(pages);
        if (chunks.length === 0) {
          return res.status(422).json({
            error: "No readable text could be extracted from this PDF."
          });
        }
        const previewText = pages.slice(0, 2).map((p) => p.text).join(" ").replace(/\s+/g, " ").slice(0, 600);
        return res.json({
          fileName: safeName,
          fileSize: req.file.size,
          pageCount,
          chunkCount: chunks.length,
          usedOcrFallback,
          previewText,
          chunks
        });
      } catch (error) {
        return res.status(422).json({
          error: error?.message || "Failed to process the uploaded PDF."
        });
      }
    }
  );
  function sanitizeIncomingChunks(rawChunks) {
    if (!Array.isArray(rawChunks)) return [];
    return rawChunks.filter((c) => Boolean(c && typeof c === "object")).slice(0, 500).map((c, idx) => ({
      chunkIndex: typeof c.chunkIndex === "number" ? c.chunkIndex : idx,
      pageStart: Math.max(1, Number(c.pageStart) || 1),
      pageEnd: Math.max(1, Number(c.pageEnd) || 1),
      text: typeof c.text === "string" ? c.text.slice(0, 35e3) : ""
    })).filter((c) => c.text.trim().length > 0);
  }
  app.post("/api/pdf/ask", requireFirebaseAuth, async (req, res) => {
    try {
      const { fileName = "Document.pdf", pageCount = 1, chunks, question, mode = "qa", history } = req.body || {};
      if (typeof question !== "string" || !question.trim()) {
        return res.status(400).json({ error: "Please enter a question about your PDF." });
      }
      const validChunks = sanitizeIncomingChunks(chunks);
      if (validChunks.length === 0) {
        return res.status(400).json({ error: "Document chunks are missing. Please re-select or re-upload the PDF." });
      }
      const safeMode = mode === "explain" ? "explain" : "qa";
      const safeHistory = Array.isArray(history) ? history.filter((h) => h && typeof h.role === "string" && typeof h.content === "string").slice(-6) : [];
      const result = await runPdfQaWithAi({
        getAi: () => getGenAIForCall(),
        rotateKey: rotateApiKey,
        models: MODELS_FALLBACK,
        fileName: String(fileName).slice(0, 200),
        pageCount: Math.max(1, Number(pageCount) || 1),
        chunks: validChunks,
        question: question.trim().slice(0, 1500),
        mode: safeMode,
        history: safeHistory
      });
      return res.json(result);
    } catch (error) {
      return res.status(500).json({
        error: error?.message || "Failed to answer question from PDF."
      });
    }
  });
  app.post("/api/pdf/summary", requireFirebaseAuth, async (req, res) => {
    try {
      const { fileName = "Document.pdf", pageCount = 1, chunks } = req.body || {};
      const validChunks = sanitizeIncomingChunks(chunks);
      if (validChunks.length === 0) {
        return res.status(400).json({ error: "Document content is missing. Please re-upload the PDF." });
      }
      const summary = await runPdfSummaryWithAi({
        getAi: () => getGenAIForCall(),
        rotateKey: rotateApiKey,
        models: MODELS_FALLBACK,
        fileName: String(fileName).slice(0, 200),
        pageCount: Math.max(1, Number(pageCount) || 1),
        chunks: validChunks
      });
      return res.json(summary);
    } catch (error) {
      return res.status(500).json({
        error: error?.message || "Failed to generate PDF summary and study notes."
      });
    }
  });
  app.post("/api/pdf/quiz", requireFirebaseAuth, async (req, res) => {
    try {
      const { fileName = "Document.pdf", pageCount = 1, chunks, numQuestions = 5, difficulty = "exam" } = req.body || {};
      const validChunks = sanitizeIncomingChunks(chunks);
      if (validChunks.length === 0) {
        return res.status(400).json({ error: "Document content is missing. Please re-upload the PDF." });
      }
      const quiz = await runPdfQuizWithAi({
        getAi: () => getGenAIForCall(),
        rotateKey: rotateApiKey,
        models: MODELS_FALLBACK,
        fileName: String(fileName).slice(0, 200),
        pageCount: Math.max(1, Number(pageCount) || 1),
        chunks: validChunks,
        numQuestions: Number(numQuestions) || 5,
        difficulty: difficulty === "intro" ? "intro" : "exam"
      });
      return res.json(quiz);
    } catch (error) {
      return res.status(500).json({
        error: error?.message || "Failed to generate practice quiz from PDF."
      });
    }
  });
  app.get("/api/training/quota", requireFirebaseAuth, (req, res) => {
    const uid = String(req.firebaseUser?.uid || "");
    return res.json({ quota: getTrainingQuota(uid) });
  });
  app.post("/api/training/unlock-ad", requireFirebaseAuth, (req, res) => {
    const uid = String(req.firebaseUser?.uid || "");
    const outcome = grantAdTrainingUnlock(uid);
    if (!outcome.granted) {
      return res.status(429).json({
        error: outcome.error || "Daily unlock limit reached.",
        quota: outcome.quota
      });
    }
    return res.json({ granted: true, quota: outcome.quota });
  });
  app.post("/api/training/start", requireFirebaseAuth, async (req, res) => {
    try {
      const uid = String(req.firebaseUser?.uid || "");
      const credit = consumeTrainingSessionCredit(uid);
      if (!credit.allowed) {
        return res.status(429).json({
          code: "QUOTA_EXCEEDED",
          error: "Your free daily training rounds are finished. Watch 1 short rewarded ad to unlock another training round!",
          quota: credit.quota
        });
      }
      const { track, level, coachLang, topic } = req.body || {};
      const result = await startTrainingWithAi({
        getAi: () => getGenAIForCall(),
        rotateKey: rotateApiKey,
        models: MODELS_FALLBACK,
        track: normalizeTrack(track),
        level: normalizeLevel(level),
        coachLang: normalizeCoachLanguage(coachLang),
        topic: typeof topic === "string" ? topic : "",
        quota: credit.quota
      });
      return res.json(result);
    } catch (error) {
      return res.status(500).json({
        error: error?.message || "Unable to start AI training session."
      });
    }
  });
  app.post("/api/training/evaluate", requireFirebaseAuth, async (req, res) => {
    try {
      const uid = String(req.firebaseUser?.uid || "");
      if (!consumeEvaluationTurn(uid)) {
        return res.status(429).json({
          code: "DAILY_TURNS_CAP",
          error: "Daily practice evaluation limit reached. Come back tomorrow to continue training!",
          quota: getTrainingQuota(uid)
        });
      }
      const {
        track,
        level,
        coachLang,
        topic = "",
        question = "",
        studentAnswer = "",
        turnNumber = 1,
        totalTurns = 4,
        history = []
      } = req.body || {};
      if (typeof question !== "string" || !question.trim()) {
        return res.status(400).json({ error: "Question context is required." });
      }
      if (typeof studentAnswer !== "string" || studentAnswer.trim().length < 2) {
        return res.status(400).json({ error: "Please speak or type your answer before submitting." });
      }
      const safeHistory = Array.isArray(history) ? history.filter((h) => h && typeof h.question === "string" && typeof h.answer === "string").slice(-4).map((h) => ({
        question: String(h.question).slice(0, 300),
        answer: String(h.answer).slice(0, 600),
        score: Number(h.score) || 6
      })) : [];
      const clampedTotal = Math.min(6, Math.max(1, Number(totalTurns) || 4));
      const clampedTurn = Math.min(clampedTotal, Math.max(1, Number(turnNumber) || 1));
      const evaluation = await evaluateTrainingWithAi({
        getAi: () => getGenAIForCall(),
        rotateKey: rotateApiKey,
        models: MODELS_FALLBACK,
        track: normalizeTrack(track),
        level: normalizeLevel(level),
        coachLang: normalizeCoachLanguage(coachLang),
        topic: typeof topic === "string" ? topic.slice(0, 120) : "",
        question: question.trim().slice(0, 600),
        studentAnswer: studentAnswer.trim().slice(0, 1500),
        turnNumber: clampedTurn,
        totalTurns: clampedTotal,
        history: safeHistory,
        quota: getTrainingQuota(uid)
      });
      return res.json(evaluation);
    } catch (error) {
      return res.status(500).json({
        error: error?.message || "Failed to evaluate your answer. Please retry."
      });
    }
  });
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "S.S AI Study Guru" });
  });
  app.get("/app-ads.txt", (req, res) => {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send("google.com, pub-4927952652296520, DIRECT, f08c47fec0942fa0\n");
  });
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path2.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath, { maxAge: "1d", index: false }));
    app.get("*all", (req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(import_path2.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`S.S AI Study Guru server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
