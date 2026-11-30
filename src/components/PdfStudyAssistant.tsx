import React, { useEffect, useRef, useState } from "react";
import {
  FileText,
  Upload,
  Trash2,
  Send,
  Sparkles,
  BookOpen,
  ClipboardList,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Lightbulb,
  FileSearch,
  Lock,
  LogIn,
  UserPlus,
  Copy,
  Check,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { UserProfile } from "../services/firebaseService";
import { nativeAdMob } from "../services/admobService";
import {
  uploadAndExtractPdf,
  savePdfDocumentToFirestore,
  listUserPdfDocuments,
  loadPdfChunks,
  loadPdfMessages,
  savePdfMessage,
  savePdfSummaryToFirestore,
  savePdfQuizToFirestore,
  deletePdfDocumentFromFirestore,
  askPdfQuestionApi,
  generatePdfSummaryApi,
  generatePdfQuizApi,
  type PdfDocumentRecord,
  type PdfChunkItem,
  type PdfStudyMessageRecord,
} from "../services/pdfStudyService";

interface PdfStudyAssistantProps {
  authUser: UserProfile | null;
  onRequestLogin: () => void;
  onRequestRegister: () => void;
}

type WorkspaceTab = "ask" | "summary" | "notes" | "quiz";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const PdfStudyAssistant: React.FC<PdfStudyAssistantProps> = ({
  authUser,
  onRequestLogin,
  onRequestRegister,
}) => {
  const isAuthenticated = Boolean(authUser && authUser.providerId !== "guest");
  const uid = authUser?.uid || "";

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Documents library state
  const [documents, setDocuments] = useState<PdfDocumentRecord[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [chunks, setChunks] = useState<PdfChunkItem[]>([]);
  const [loadingDocData, setLoadingDocData] = useState(false);

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Active workspace state
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("ask");
  const [askMode, setAskMode] = useState<"qa" | "explain">("qa");
  const [questionInput, setQuestionInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<PdfStudyMessageRecord[]>([]);
  const [expandedCitationMsgId, setExpandedCitationMsgId] = useState<string | null>(null);

  // Summary & Notes state
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [copiedNotes, setCopiedNotes] = useState(false);

  // Quiz state
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [quizCount, setQuizCount] = useState<number>(5);
  const [quizDifficulty, setQuizDifficulty] = useState<"intro" | "exam">("exam");
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const selectedDoc = documents.find((d) => d.docId === selectedDocId) || null;

  // Load user's private documents on sign-in
  useEffect(() => {
    if (!isAuthenticated || !uid) {
      setDocuments([]);
      setSelectedDocId(null);
      setChunks([]);
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingDocs(true);
    setErrorMsg(null);

    listUserPdfDocuments(uid)
      .then((docs) => {
        if (cancelled) return;
        setDocuments(docs);
        if (docs.length > 0) {
          setSelectedDocId((prev) =>
            prev && docs.some((d) => d.docId === prev) ? prev : docs[0].docId
          );
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setErrorMsg(err?.message || "Unable to load your saved PDF documents.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDocs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, uid]);

  // Load chunks and previous conversations when selected document changes
  useEffect(() => {
    if (!isAuthenticated || !uid || !selectedDocId) {
      setChunks([]);
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingDocData(true);
    setSelectedAnswers({});
    setQuizSubmitted(false);

    Promise.all([loadPdfChunks(uid, selectedDocId), loadPdfMessages(uid, selectedDocId)])
      .then(([loadedChunks, loadedMessages]) => {
        if (cancelled) return;
        setChunks(loadedChunks);
        setMessages(loadedMessages);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setErrorMsg(err?.message || "Failed to load document content.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDocData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, uid, selectedDocId]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !uid) return;

    setErrorMsg(null);
    setUploading(true);
    setUploadProgress(5);
    setUploadStage("Validating PDF...");

    try {
      const extracted = await uploadAndExtractPdf(file, (pct, stage) => {
        setUploadProgress(pct);
        setUploadStage(stage);
      });

      const savedDoc = await savePdfDocumentToFirestore(uid, extracted);
      setUploadProgress(100);
      setUploadStage("Ready to study!");

      setDocuments((prev) => [savedDoc, ...prev]);
      setSelectedDocId(savedDoc.docId);
      setChunks(extracted.chunks);
      setMessages([]);
      setWorkspaceTab("ask");
    } catch (err: any) {
      setErrorMsg(err?.message || "PDF upload failed. Please try again.");
    } finally {
      setUploading(false);
      setTimeout(() => {
        setUploadProgress(0);
        setUploadStage("");
      }, 800);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!uid) return;
    setDeletingId(docId);
    setErrorMsg(null);
    try {
      await deletePdfDocumentFromFirestore(uid, docId);
      setDocuments((prev) => {
        const remaining = prev.filter((d) => d.docId !== docId);
        if (selectedDocId === docId) {
          setSelectedDocId(remaining[0]?.docId || null);
        }
        return remaining;
      });
      setDeleteConfirmId(null);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not delete this PDF document.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleAskQuestion = async (customPrompt?: string) => {
    const qText = (customPrompt ?? questionInput).trim();
    if (!qText || !selectedDoc || !uid || asking || chunks.length === 0) return;

    setErrorMsg(null);
    setAsking(true);
    if (!customPrompt) setQuestionInput("");

    try {
      const userSaved = await savePdfMessage(uid, selectedDoc.docId, {
        role: "user",
        mode: askMode,
        content: qText,
        foundInDocument: true,
        pageRefs: [],
        citations: [],
      });
      setMessages((prev) => [...prev, userSaved]);

      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const aiRes = await askPdfQuestionApi({
        fileName: selectedDoc.fileName,
        pageCount: selectedDoc.pageCount,
        chunks,
        question: qText,
        mode: askMode,
        history: historyPayload,
      });

      const formattedParts: string[] = [aiRes.answer];
      if (aiRes.stepByStep && aiRes.stepByStep.length > 0) {
        formattedParts.push(
          `Step-by-Step Breakdown:\n${aiRes.stepByStep.map((s, idx) => `${idx + 1}. ${s}`).join("\n")}`
        );
      }
      if (aiRes.example) {
        formattedParts.push(`Example:\n${aiRes.example}`);
      }

      const assistantSaved = await savePdfMessage(uid, selectedDoc.docId, {
        role: "assistant",
        mode: askMode,
        content: formattedParts.join("\n\n"),
        foundInDocument: aiRes.foundInDocument,
        pageRefs: aiRes.referencedPages,
        citations: aiRes.citations,
      });

      setMessages((prev) => [
        ...prev,
        {
          ...assistantSaved,
          stepByStep: aiRes.stepByStep,
          example: aiRes.example,
        },
      ]);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to answer question from this PDF.");
    } finally {
      setAsking(false);
    }
  };

  const handleGenerateSummary = async (targetTab: "summary" | "notes") => {
    if (!selectedDoc || !uid || chunks.length === 0 || generatingSummary) return;

    setErrorMsg(null);
    setGeneratingSummary(true);
    setWorkspaceTab(targetTab);

    try {
      const summary = await generatePdfSummaryApi({
        fileName: selectedDoc.fileName,
        pageCount: selectedDoc.pageCount,
        chunks,
      });
      await savePdfSummaryToFirestore(uid, selectedDoc.docId, summary);
      setDocuments((prev) =>
        prev.map((d) => (d.docId === selectedDoc.docId ? { ...d, summaryData: summary } : d))
      );
      nativeAdMob.showInterstitialWithCooldown().catch(() => {});
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not generate summary and study notes.");
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!selectedDoc || !uid || chunks.length === 0 || generatingQuiz) return;

    setErrorMsg(null);
    setGeneratingQuiz(true);
    setWorkspaceTab("quiz");
    setSelectedAnswers({});
    setQuizSubmitted(false);

    try {
      const quiz = await generatePdfQuizApi({
        fileName: selectedDoc.fileName,
        pageCount: selectedDoc.pageCount,
        chunks,
        numQuestions: quizCount,
        difficulty: quizDifficulty,
      });
      await savePdfQuizToFirestore(uid, selectedDoc.docId, quiz);
      setDocuments((prev) =>
        prev.map((d) => (d.docId === selectedDoc.docId ? { ...d, quizData: quiz } : d))
      );
      nativeAdMob.showInterstitialWithCooldown().catch(() => {});
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not generate practice quiz.");
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleCopyStudyNotes = () => {
    if (!selectedDoc?.summaryData) return;
    const s = selectedDoc.summaryData;
    const text = [
      `${selectedDoc.fileName} — Study Notes (S.S AI Study Guru)`,
      "",
      "CHAPTER SUMMARY:",
      s.chapterSummary,
      "",
      "SHORT REVISION NOTES:",
      ...s.shortRevisionNotes.map((n) => `• ${n.note} (Page ${n.page})`),
      "",
      "DETAILED STUDY NOTES:",
      ...s.detailedStudyNotes.flatMap((d) => [
        `## ${d.heading} (Pages: ${d.pages.join(", ") || "N/A"})`,
        d.content,
        d.example ? `Example: ${d.example}` : "",
        "",
      ]),
    ].join("\n");

    navigator.clipboard?.writeText(text).then(() => {
      setCopiedNotes(true);
      setTimeout(() => setCopiedNotes(false), 2000);
    }).catch(() => {});
  };

  if (!isAuthenticated) {
    return (
      <section className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-slate-950">AI PDF Study Assistant</h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                College &amp; University Suite
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Upload your PDF textbooks, lecture slides, or syllabus packets. Ask page-cited questions, get simple step-by-step explanations, generate chapter summaries &amp; revision notes, and practice with AI quizzes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
            <FileSearch className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900">Exact Page References</p>
              <p className="text-slate-600 mt-0.5">Answers stay grounded in your PDF with page citations and source quotes.</p>
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900">100% Private Library</p>
              <p className="text-slate-600 mt-0.5">Only your account can view, study, or delete your uploaded PDFs and chats.</p>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-700 font-medium">
            Sign in or create a free account to keep your uploaded PDFs and study history private.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRequestLogin}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
            <button
              type="button"
              onClick={onRequestRegister}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-400" />
              <span>Create Account</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const quizQuestions = selectedDoc?.quizData?.questions || [];
  const quizScore = quizQuestions.reduce(
    (acc, q) => (selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );

  return (
    <div className="space-y-4">
      {/* Header & Upload Bar */}
      <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-950 tracking-tight">
                  AI PDF Study Assistant
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Private Workspace
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Upload textbooks or lecture notes (.pdf, max 20 MB) for page-cited answers, step-by-step explanations, study notes &amp; MCQs.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>{uploading ? "Processing PDF..." : "Upload PDF"}</span>
            </button>
          </div>
        </div>

        {/* Upload Progress Bar */}
        {uploading && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-900">
              <span>{uploadStage || "Uploading PDF..."}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-amber-200 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start justify-between gap-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-500 hover:text-red-800 font-bold text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Main Responsive Grid: Document Library + Study Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Uploaded Documents List */}
        <aside className="lg:col-span-4 rounded-3xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Your Study PDFs ({documents.length})
            </h3>
          </div>

          {loadingDocs ? (
            <div className="py-8 flex flex-col items-center justify-center text-xs text-slate-500 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
              <span>Loading your private PDFs...</span>
            </div>
          ) : documents.length === 0 ? (
            <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
              <FileText className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs font-bold text-slate-800">No PDFs uploaded yet</p>
              <p className="text-[11px] text-slate-500">
                Upload a college textbook chapter, syllabus, or lecture PDF to begin studying.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[340px] lg:max-h-[560px] overflow-y-auto pr-1">
              {documents.map((docItem) => {
                const isActive = docItem.docId === selectedDocId;
                const isConfirming = deleteConfirmId === docItem.docId;
                return (
                  <div
                    key={docItem.docId}
                    className={`p-3 rounded-2xl border transition ${
                      isActive
                        ? "bg-amber-50/70 border-amber-400 shadow-2xs"
                        : "bg-slate-50 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDocId(docItem.docId)}
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 line-clamp-2 break-words">
                          {docItem.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap">
                        <span>{docItem.pageCount} pages</span>
                        <span>•</span>
                        <span>{formatFileSize(docItem.fileSize)}</span>
                        {docItem.summaryData && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-700 font-semibold">Notes Ready</span>
                          </>
                        )}
                      </div>
                    </button>

                    <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        {new Date(docItem.createdAtMs).toLocaleDateString()}
                      </span>
                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === docItem.docId}
                            onClick={() => handleDeleteDocument(docItem.docId)}
                            className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-60"
                          >
                            {deletingId === docItem.docId ? "Deleting..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(docItem.docId)}
                          className="text-[11px] text-slate-500 hover:text-red-600 flex items-center gap-1 cursor-pointer"
                          title="Delete PDF"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Active PDF Interactive Workspace */}
        <div className="lg:col-span-8 rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
          {!selectedDoc ? (
            <div className="py-14 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                <BookOpen className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Select or Upload a PDF to Start Studying
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                Click <strong>Upload PDF</strong> above to upload lecture slides, research papers, or textbook chapters. Every answer includes exact page references.
              </p>
            </div>
          ) : loadingDocData ? (
            <div className="py-14 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
              <span>Loading document pages &amp; study history...</span>
            </div>
          ) : (
            <>
              {/* Active Document Header + Mode Tabs */}
              <div className="space-y-3 border-b border-slate-200 pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-950 truncate">
                      {selectedDoc.fileName}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {selectedDoc.pageCount} pages indexed • {selectedDoc.chunkCount} chunks ready
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={generatingSummary}
                      onClick={() => handleGenerateSummary("summary")}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {generatingSummary ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      <span>Generate Summary</span>
                    </button>
                    <button
                      type="button"
                      disabled={generatingSummary}
                      onClick={() => handleGenerateSummary("notes")}
                      className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Generate Study Notes</span>
                    </button>
                    <button
                      type="button"
                      disabled={generatingQuiz}
                      onClick={handleGenerateQuiz}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {generatingQuiz ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ClipboardList className="w-3.5 h-3.5" />
                      )}
                      <span>Create Practice Quiz</span>
                    </button>
                  </div>
                </div>

                {/* Sub-navigation Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
                  {(
                    [
                      { id: "ask", label: "Ask AI & Explain", icon: Sparkles },
                      { id: "summary", label: "PDF Summary", icon: FileSearch },
                      { id: "notes", label: "Study Notes", icon: BookOpen },
                      { id: "quiz", label: "Practice Quiz", icon: ClipboardList },
                    ] as const
                  ).map((t) => {
                    const TabIcon = t.icon;
                    const active = workspaceTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setWorkspaceTab(t.id)}
                        className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                          active
                            ? "bg-slate-950 text-amber-400"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        <TabIcon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TAB 1: ASK AI & EXPLAIN */}
              {workspaceTab === "ask" && (
                <div className="space-y-4">
                  {/* Ask vs Explain Simply Mode Switch */}
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setAskMode("qa")}
                        className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                          askMode === "qa"
                            ? "bg-white text-slate-950 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Ask AI about this PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setAskMode("explain")}
                        className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                          askMode === "explain"
                            ? "bg-white text-amber-800 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                        <span>Explain Simply (Step-by-Step)</span>
                      </button>
                    </div>
                  </div>

                  {/* Conversation History */}
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {messages.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                        <p className="text-xs font-bold text-slate-800">
                          Ask any question from "{selectedDoc.fileName}":
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {[
                            "What are the main topics covered in this PDF?",
                            "Explain the most difficult concept step-by-step with an example.",
                            "List the key definitions, formulas, or arguments from this reading.",
                          ].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => handleAskQuestion(preset)}
                              className="text-left text-[11px] px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 font-medium cursor-pointer"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isUser = msg.role === "user";
                        const hasCitations = msg.citations && msg.citations.length > 0;
                        const isExpanded = expandedCitationMsgId === msg.messageId;

                        return (
                          <div
                            key={msg.messageId}
                            className={`p-3.5 rounded-2xl text-xs sm:text-sm space-y-2 ${
                              isUser
                                ? "bg-slate-900 text-white ml-6 sm:ml-14"
                                : msg.foundInDocument
                                ? "bg-slate-50 border border-slate-200 text-slate-900 mr-2 sm:mr-8"
                                : "bg-amber-50 border border-amber-200 text-amber-950 mr-2 sm:mr-8"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] opacity-75 font-semibold">
                              <span>
                                {isUser
                                  ? "You"
                                  : msg.mode === "explain"
                                  ? "AI PDF Assistant • Simple Step-by-Step"
                                  : "AI PDF Assistant"}
                              </span>
                              <span>{new Date(msg.createdAtMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            </div>

                            <div className="whitespace-pre-wrap leading-relaxed">
                              {msg.content}
                            </div>

                            {/* Page Reference Badges */}
                            {!isUser && msg.pageRefs && msg.pageRefs.length > 0 && (
                              <div className="pt-2 border-t border-slate-200/80 space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[11px] font-bold text-slate-700">
                                      Page References:
                                    </span>
                                    {msg.pageRefs.map((p) => (
                                      <span
                                        key={p}
                                        className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold"
                                      >
                                        Page {p}
                                      </span>
                                    ))}
                                  </div>

                                  {hasCitations && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedCitationMsgId(isExpanded ? null : msg.messageId)
                                      }
                                      className="text-[11px] font-semibold text-amber-700 hover:underline flex items-center gap-1 cursor-pointer"
                                    >
                                      <span>{isExpanded ? "Hide Quotes" : "View Source Quotes"}</span>
                                      {isExpanded ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                </div>

                                {isExpanded && hasCitations && (
                                  <div className="space-y-1.5">
                                    {msg.citations.map((c, idx) => (
                                      <div
                                        key={idx}
                                        className="p-2 rounded-xl bg-white border border-slate-200 text-[11px] text-slate-700"
                                      >
                                        <span className="font-bold text-amber-800">Page {c.page}: </span>
                                        <span>"{c.quote}"</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}

                    {asking && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                        <span>Searching document pages &amp; preparing cited explanation...</span>
                      </div>
                    )}
                  </div>

                  {/* Question Input Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAskQuestion();
                    }}
                    className="flex items-end gap-2 pt-2 border-t border-slate-200"
                  >
                    <textarea
                      rows={2}
                      value={questionInput}
                      onChange={(e) => setQuestionInput(e.target.value)}
                      placeholder={
                        askMode === "explain"
                          ? "Which topic or page should I explain in simple step-by-step English?"
                          : "Ask a question about this PDF (answers include exact page numbers)..."
                      }
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs sm:text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white resize-none"
                    />
                    <button
                      type="submit"
                      disabled={asking || !questionInput.trim() || chunks.length === 0}
                      className="min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      <span>Ask</span>
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: PDF SUMMARY & IMPORTANT CONCEPTS */}
              {workspaceTab === "summary" && (
                <div className="space-y-4">
                  {generatingSummary ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-600">
                      <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
                      <span>Analyzing document chapters and extracting key concepts...</span>
                    </div>
                  ) : !selectedDoc.summaryData ? (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
                      <p className="text-sm font-bold text-slate-900">No Summary Generated Yet</p>
                      <p className="text-xs text-slate-600 max-w-md mx-auto">
                        Generate a complete chapter summary, important college exam concepts, and page-cited revision notes for this PDF.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleGenerateSummary("summary")}
                        className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>Generate Summary Now</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                            Chapter &amp; Document Summary
                          </h4>
                          <button
                            type="button"
                            onClick={() => handleGenerateSummary("summary")}
                            className="text-[11px] font-bold text-amber-800 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Refresh</span>
                          </button>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                          {selectedDoc.summaryData.chapterSummary}
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                          Important Concepts
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {selectedDoc.summaryData.importantConcepts.map((c, idx) => (
                            <div
                              key={idx}
                              className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <h5 className="text-xs sm:text-sm font-bold text-slate-900">
                                  {c.title}
                                </h5>
                                {c.pages?.length > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                                    p. {c.pages.join(", ")}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-700 leading-relaxed">
                                {c.explanation}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SHORT & DETAILED STUDY NOTES */}
              {workspaceTab === "notes" && (
                <div className="space-y-4">
                  {generatingSummary ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-600">
                      <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
                      <span>Building short &amp; detailed college revision notes...</span>
                    </div>
                  ) : !selectedDoc.summaryData ? (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
                      <p className="text-sm font-bold text-slate-900">No Study Notes Generated Yet</p>
                      <p className="text-xs text-slate-600 max-w-md mx-auto">
                        Extract short rapid-revision bullets and detailed structured notes with examples directly from your uploaded PDF.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleGenerateSummary("notes")}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>Generate Study Notes</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                          Short Revision Notes
                        </h4>
                        <button
                          type="button"
                          onClick={handleCopyStudyNotes}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedNotes ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Copied Notes</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy All Notes</span>
                            </>
                          )}
                        </button>
                      </div>

                      <ul className="space-y-2">
                        {selectedDoc.summaryData.shortRevisionNotes.map((item, idx) => (
                          <li
                            key={idx}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 flex items-start justify-between gap-3"
                          >
                            <span>• {item.note}</span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                              Page {item.page}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 pt-2">
                        Detailed Revision Notes &amp; Examples
                      </h4>
                      <div className="space-y-3">
                        {selectedDoc.summaryData.detailedStudyNotes.map((sec, idx) => (
                          <div
                            key={idx}
                            className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <h5 className="text-sm font-bold text-slate-950">{sec.heading}</h5>
                              {sec.pages?.length > 0 && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                                  Pages {sec.pages.join(", ")}
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                              {sec.content}
                            </p>
                            {sec.example && (
                              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950">
                                <span className="font-bold">Example: </span>
                                {sec.example}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: INTERACTIVE PRACTICE QUIZ */}
              {workspaceTab === "quiz" && (
                <div className="space-y-4">
                  {/* Quiz Controls */}
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <label className="font-semibold text-slate-700">Questions:</label>
                      <select
                        value={quizCount}
                        onChange={(e) => setQuizCount(Number(e.target.value))}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-semibold text-xs"
                      >
                        <option value={5}>5 MCQs</option>
                        <option value={8}>8 MCQs</option>
                        <option value={10}>10 MCQs</option>
                      </select>

                      <label className="font-semibold text-slate-700 ml-1">Level:</label>
                      <select
                        value={quizDifficulty}
                        onChange={(e) =>
                          setQuizDifficulty(e.target.value === "intro" ? "intro" : "exam")
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 font-semibold text-xs"
                      >
                        <option value="intro">Foundational</option>
                        <option value="exam">College Exam</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={generatingQuiz}
                      onClick={handleGenerateQuiz}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {generatingQuiz ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ClipboardList className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {quizQuestions.length > 0 ? "Generate New Quiz" : "Create Practice Quiz"}
                      </span>
                    </button>
                  </div>

                  {generatingQuiz ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-600">
                      <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                      <span>Creating college-level practice questions from your PDF...</span>
                    </div>
                  ) : quizQuestions.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                      <p className="text-sm font-bold text-slate-900">Ready to Test Your Knowledge?</p>
                      <p className="text-xs text-slate-600">
                        Click <strong>Create Practice Quiz</strong> above to generate multiple-choice questions with page references and explanations.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {quizSubmitted && (
                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between flex-wrap gap-3">
                          <div>
                            <p className="text-sm font-extrabold text-emerald-950">
                              Quiz Score: {quizScore} / {quizQuestions.length} (
                              {Math.round((quizScore / quizQuestions.length) * 100)}%)
                            </p>
                            <p className="text-xs text-emerald-800">
                              Review each question below with explanations and PDF page numbers.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAnswers({});
                              setQuizSubmitted(false);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Retake Quiz</span>
                          </button>
                        </div>
                      )}

                      {quizQuestions.map((q) => {
                        const chosen = selectedAnswers[q.id];
                        return (
                          <div
                            key={q.id}
                            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs sm:text-sm font-bold text-slate-950">
                                Q{q.id}. {q.question}
                              </p>
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                                Page {q.pageRef}
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              {q.options.map((opt, oIdx) => {
                                const isSelected = chosen === oIdx;
                                const isCorrect = oIdx === q.correctIndex;
                                let btnStyle =
                                  "bg-white border-slate-300 text-slate-800 hover:border-amber-400";
                                if (quizSubmitted) {
                                  if (isCorrect) {
                                    btnStyle = "bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold";
                                  } else if (isSelected && !isCorrect) {
                                    btnStyle = "bg-red-50 border-red-400 text-red-900";
                                  }
                                } else if (isSelected) {
                                  btnStyle = "bg-amber-50 border-amber-500 text-slate-950 font-semibold";
                                }

                                return (
                                  <button
                                    key={oIdx}
                                    type="button"
                                    disabled={quizSubmitted}
                                    onClick={() =>
                                      setSelectedAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                                    }
                                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${btnStyle}`}
                                  >
                                    <span>
                                      <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                                    </span>
                                    {quizSubmitted && isCorrect && (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    )}
                                    {quizSubmitted && isSelected && !isCorrect && (
                                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>

                            {quizSubmitted && (
                              <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 space-y-1">
                                <p className="font-bold text-slate-900">
                                  Correct Answer: {String.fromCharCode(65 + q.correctIndex)} (Ref: Page {q.pageRef})
                                </p>
                                <p>{q.explanation}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {!quizSubmitted && (
                        <button
                          type="button"
                          onClick={() => setQuizSubmitted(true)}
                          disabled={Object.keys(selectedAnswers).length < quizQuestions.length}
                          className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-400 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                        >
                          {Object.keys(selectedAnswers).length < quizQuestions.length
                            ? `Answer all questions (${Object.keys(selectedAnswers).length}/${quizQuestions.length})`
                            : "Submit Quiz & Check Answers"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PdfStudyAssistant;
