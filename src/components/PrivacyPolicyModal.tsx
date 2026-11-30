import React from "react";
import { X, ShieldCheck, Lock, Eye, Award, Trash2, Users, ExternalLink } from "lucide-react";

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xl text-slate-900 space-y-4 max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-950">Privacy Policy & Terms of Service</h3>
              <p className="text-xs text-slate-500">S.S AI Study Guru (com.ss.aistudyguruapp) • Founder: Shahid Ahmad Sheikh</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer"
            aria-label="Close Privacy Policy"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-700 overflow-y-auto custom-scrollbar flex-1 pr-1 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-slate-800 space-y-1">
            <p className="font-bold text-slate-950">App & Publisher Details (Effective Nov 2026)</p>
            <p>
              <strong>Owner:</strong> Shahid Ahmad Sheikh • <strong>Email:</strong>{" "}
              <a href="mailto:sheikhshahi893@gmail.com" className="text-amber-800 underline font-semibold">
                sheikhshahi893@gmail.com
              </a>
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-950 flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-600" />
              <span>1. Information We Collect (Firebase & Local Mode)</span>
            </h4>
            <p>
              <strong>Registered Accounts:</strong> When you sign in or create an account via Firebase Authentication (Email or Google Sign-In), we store your <strong>Display Name</strong>, <strong>Email Address</strong>, <strong>User ID (uid)</strong>, optional <strong>Profile Photo</strong>, study progress (<strong>XP, level, streak</strong>), and saved <strong>Bookmarks</strong> in protected Cloud Firestore.
            </p>
            <p>
              <strong>Guest Mode:</strong> Exploring as a Guest stores preferences only on your device locally without creating a server account.
            </p>
            <p>
              <strong>Camera & Microphone (Optional):</strong> Activated strictly when you tap Homework Scanner or Voice Search; no background recording occurs and scanned photos are not sold or permanently stored.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-950 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-blue-600" />
              <span>2. AI Processing, Google AdMob & Zero Data Selling</span>
            </h4>
            <p>
              <strong>Zero Data Selling:</strong> S.S AI Study Guru <strong>NEVER</strong> sells, rents, or trades user personal data to third-party brokers. Queries travel over HTTPS/TLS encryption strictly to generate educational responses.
            </p>
            <p>
              <strong>Google AdMob (pub-4927952652296520):</strong> To keep features free, the app displays Banner, Interstitial, and Rewarded ads via Google AdMob, which may use Android Advertising ID (AAID) and device diagnostics. You can reset or delete your Advertising ID anytime in Android <em>Settings &gt; Google &gt; Ads</em>.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-1.5">
            <h4 className="font-bold text-sm text-rose-950 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>3. Account Deletion & User Control</span>
            </h4>
            <p className="text-rose-900">
              You can permanently delete your account and associated Firestore profile (Name, Email, XP, Level, Streak, and Bookmarks) anytime directly inside the app via <strong>Account Settings &rarr; Delete Account</strong>, or by emailing{" "}
              <a href="mailto:sheikhshahi893@gmail.com" className="underline font-bold">
                sheikhshahi893@gmail.com
              </a>.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-950 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>4. Children&apos;s Privacy</span>
            </h4>
            <p>
              We do not knowingly collect personal information from children under 13 without parental consent. Parents or guardians may email{" "}
              <a href="mailto:sheikhshahi893@gmail.com" className="text-amber-800 underline font-semibold">
                sheikhshahi893@gmail.com
              </a>{" "}
              for immediate removal of any child&apos;s account data.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-sm text-slate-950 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              <span>5. Terms of Service & Legal/Educational Disclaimers</span>
            </h4>
            <p>
              <strong>Study Guidance:</strong> AI answers and exam cheat sheets are educational aids — always cross-verify critical academic facts with textbooks.
            </p>
            <p>
              <strong>Legal Templates Notice:</strong> Civil Court formats (CPC Order 39 applications, plaints) and Citizen Justice drafts are reference templates for self-help only and do not constitute formal advocate-client advice. Consult a licensed advocate before court filings.
            </p>
          </div>

          <div className="pt-1 pb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>© 2026 S.S AI Study Guru • All Rights Reserved</span>
            <a
              href="https://sheikhshahi893-cyber.github.io/privacy-policy/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-amber-800 font-bold hover:underline"
            >
              <span>Open Full Privacy Page</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicyModal;
