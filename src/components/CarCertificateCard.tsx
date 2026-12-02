import React, { useMemo, useState } from "react";
import { Award, Check, Copy, Download, ShieldCheck } from "lucide-react";
import { downloadDataUrlFile } from "../utils/downloadHelper";

interface CarCertificateCardProps {
  trackType: "assembly" | "fault_doctor" | "medical_anatomy" | "medical_ward";
  accuracyPercent: number;
  defaultLearnerName?: string;
}

export const CarCertificateCard: React.FC<CarCertificateCardProps> = ({
  trackType,
  accuracyPercent,
  defaultLearnerName = "",
}) => {
  const [learnerName, setLearnerName] = useState<string>(defaultLearnerName);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [downloaded, setDownloaded] = useState<boolean>(false);

  const displayName = learnerName.trim() || "Training Graduate";
  const dateLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    []
  );

  const isMedical = trackType === "medical_anatomy" || trackType === "medical_ward";

  const verificationId = useMemo(() => {
    const prefixMap: Record<CarCertificateCardProps["trackType"], string> = {
      assembly: "SSA-CAR32",
      fault_doctor: "SSA-DIAG12",
      medical_anatomy: "SSA-MED24",
      medical_ward: "SSA-WARD12",
    };
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return `${prefixMap[trackType]}-${stamp}-${Math.max(10, accuracyPercent)}`;
  }, [trackType, accuracyPercent]);

  const trackHeadline =
    trackType === "assembly"
      ? "Complete 32-Part A-to-Z Car Engineering & Assembly"
      : trackType === "fault_doctor"
      ? "Master Automotive Breakdown Diagnosis & Repair (12 Cases)"
      : trackType === "medical_anatomy"
      ? "Human Anatomy A-to-Z & Clinical Instruments (24 Modules)"
      : "Clinical Patient Ward Rounds Simulation (12 Exam Cases)";

  const trackSubline =
    trackType === "assembly"
      ? "Successfully constructed and verified all 32 vehicle subsystems: Chassis, Powertrain, Fuel, Exhaust, Drivetrain, Brakes, ECU, Safety & Exterior Body."
      : trackType === "fault_doctor"
      ? "Successfully diagnosed and verified 12 real-world automotive faults across starting, charging, thermal cooling, ignition, ABS braking, clutch & emissions systems."
      : trackType === "medical_anatomy"
      ? "Successfully studied and verified all 24 core human organs, physiological pathways, and essential bedside medical instruments in simulation."
      : "Successfully completed 12 simulated clinical case rounds across cardiology, pulmonology, endocrinology, neurology, hepatology & emergency protocols.";

  const handleDownloadPngCertificate = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1130;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clean warm ivory parchment background
    ctx.fillStyle = "#fafaf7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer dark slate border + inner brushed gold frame
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 22;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 5;
    ctx.strokeRect(66, 66, canvas.width - 132, canvas.height - 132);

    // Header badge bar
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(140, 118, canvas.width - 280, 74);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      isMedical
        ? "S.S AI STUDY GURU  ·  MEDICAL ANATOMY & CLINICAL TRAINING LAB"
        : "S.S AI STUDY GURU  ·  AUTOMOTIVE ENGINEERING TRAINING LAB",
      canvas.width / 2,
      165
    );

    // Certificate main title
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("OFFICIAL VERIFIED ACHIEVEMENT", canvas.width / 2, 265);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 66px Georgia, serif";
    ctx.fillText("Certificate of Completion", canvas.width / 2, 345);

    // Decorative gold divider
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(460, 382);
    ctx.lineTo(1140, 382);
    ctx.stroke();

    ctx.fillStyle = "#475569";
    ctx.font = "italic 28px Georgia, serif";
    ctx.fillText("This certifies that", canvas.width / 2, 445);

    // Learner name
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 58px Georgia, serif";
    ctx.fillText(displayName, canvas.width / 2, 528);

    // Underline under learner name
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(340, 555);
    ctx.lineTo(1260, 555);
    ctx.stroke();

    // Track completed
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText(trackHeadline, canvas.width / 2, 625);

    // Wrapped description
    ctx.fillStyle = "#475569";
    ctx.font = "23px sans-serif";
    const words = trackSubline.split(" ");
    let line = "";
    let y = 682;
    for (const word of words) {
      const testLine = `${line}${word} `;
      if (ctx.measureText(testLine).width > 1120) {
        ctx.fillText(line.trim(), canvas.width / 2, y);
        line = `${word} `;
        y += 34;
      } else {
        line = testLine;
      }
    }
    if (line.trim()) {
      ctx.fillText(line.trim(), canvas.width / 2, y);
    }

    // Score pill box
    ctx.fillStyle = "#fffbeb";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.5;
    ctx.fillRect(540, 775, 520, 68);
    ctx.strokeRect(540, 775, 520, 68);

    ctx.fillStyle = "#92400e";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(`VERIFIED SCORE: ${accuracyPercent}% ACCURACY`, canvas.width / 2, 819);

    // Footer signatures & ID
    ctx.textAlign = "left";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText("Shahid Ahmad Sheikh", 180, 965);
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("Founder & Director · S.S AI Study Guru", 180, 998);

    ctx.textAlign = "center";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 22px monospace";
    ctx.fillText(verificationId, canvas.width / 2, 965);
    ctx.fillStyle = "#64748b";
    ctx.font = "19px sans-serif";
    ctx.fillText("Certificate ID", canvas.width / 2, 998);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(dateLabel, canvas.width - 180, 965);
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("Issued Globally (Web & Android)", canvas.width - 180, 998);

    const dataUrl = canvas.toDataURL("image/png");
    const fileName = `${isMedical ? "SS-AI-Medical" : "SS-AI-Automotive"}-Certificate-${verificationId}.png`;
    void downloadDataUrlFile(dataUrl, fileName);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  const handleCopyShareText = () => {
    const shareText = `I just earned my ${trackHeadline} Certificate (${accuracyPercent}% accuracy) on S.S AI Study Guru Training Arena! ID: ${verificationId}\nTry it free: https://ai-assistant-660206054433.asia-southeast1.run.app/?view=training&lab=${isMedical ? "medical" : "car"}`;
    navigator.clipboard?.writeText(shareText);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2600);
  };

  return (
    <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50/80 via-white to-slate-50 p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/70 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Verified Achievement · ID {verificationId}
            </p>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-slate-950">
              {trackHeadline}
            </h3>
          </div>
        </div>
        <span className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold self-start sm:self-center">
          Score: {accuracyPercent}%
        </span>
      </div>

      {/* Live Certificate Preview Banner */}
      <div className="rounded-xl border-2 border-slate-900 bg-white p-5 sm:p-6 text-center space-y-2 shadow-inner">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-amber-700">
          S.S AI Study Guru · {isMedical ? "Medical Education Certificate" : "Automotive Engineering Certificate"}
        </p>
        <p className="font-serif text-2xl sm:text-3xl font-bold text-slate-950">
          {displayName}
        </p>
        <p className="text-xs text-slate-600 max-w-2xl mx-auto leading-relaxed">
          {trackSubline}
        </p>
        <div className="pt-2 flex items-center justify-center gap-4 text-[11px] text-slate-500 font-medium">
          <span>Issued: {dateLabel}</span>
          <span>•</span>
          <span>Accuracy: {accuracyPercent}%</span>
        </div>
      </div>

      {/* Personalize Name + Export Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-5 space-y-1">
          <label
            htmlFor="cert-learner-name"
            className="block text-xs font-semibold text-slate-700"
          >
            Your Full Name on Certificate
          </label>
          <input
            id="cert-learner-name"
            type="text"
            maxLength={48}
            value={learnerName}
            onChange={(e) => setLearnerName(e.target.value)}
            placeholder="Enter your full name..."
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <div className="sm:col-span-4">
          <button
            type="button"
            onClick={handleDownloadPngCertificate}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-400 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
          >
            {downloaded ? <Check className="w-4 h-4 text-emerald-400" /> : <Download className="w-4 h-4" />}
            <span>{downloaded ? "Certificate Downloaded!" : "Download Certificate (PNG)"}</span>
          </button>
        </div>

        <div className="sm:col-span-3">
          <button
            type="button"
            onClick={handleCopyShareText}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            {copiedShare ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copiedShare ? "Post Copied!" : "Share Result"}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>Instant HD PNG certificate generated directly on your device — zero account limits.</span>
      </div>
    </div>
  );
};

export default CarCertificateCard;
