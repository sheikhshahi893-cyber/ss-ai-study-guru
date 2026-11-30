import React from "react";
import { X, CheckCircle2, Award, Zap, Shield, Bookmark as BookmarkIcon, Download, Smartphone, Trash2, Users, ExternalLink } from "lucide-react";
import { initialNotebook } from "../data/initialNotebook";

export const FounderModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-white space-y-4">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-slate-950 font-black text-lg">
            S.S
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-extrabold text-base text-white">SHAHID AHMAD SHEIKH</h3>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xs text-amber-400 font-semibold">Founder & Creator of S.S AI Study Guru</p>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Dedicated to empowering students, legal professionals, and government aspirants with modern, accessible, and structured AI educational technology.
        </p>

        <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800/80 space-y-2 text-xs text-slate-300">
          <div className="flex items-center gap-2 text-amber-300 font-bold">
            <Award className="w-4 h-4" />
            <span>Platform Highlights:</span>
          </div>
          <ul className="space-y-1 list-disc list-inside text-[11px] text-slate-400">
            <li>Strict structured "Answer + Explain" methodology</li>
            <li>Civil Court legal pleading generator (Order 39 Stay CPC)</li>
            <li>Multi-department office templates & official correspondence</li>
            <li>Multi-language support for regional learners</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export const BookmarksModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSelectBookmark: (prompt: string, tab: string) => void;
}> = ({ isOpen, onClose, onSelectBookmark }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-white space-y-4 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <BookmarkIcon className="w-5 h-5 text-amber-400" />
            <h3 className="font-extrabold text-sm text-white">Saved Study Bookmarks</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto custom-scrollbar flex-1 pr-1">
          {initialNotebook.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelectBookmark(item.prompt, item.tab)}
              className="p-3 rounded-2xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 transition cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                  {item.category}
                </span>
                <span className="text-[10px] text-slate-500">{item.date}</span>
              </div>
              <h4 className="font-bold text-xs text-white">{item.title}</h4>
              <p className="text-[11px] text-slate-400 line-clamp-2">{item.snippet}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PrivacyModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
      <div className="relative w-full max-w-xl bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xl text-slate-900 space-y-4 max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <Shield className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-950">Privacy Policy & Safety Terms</h3>
              <p className="text-xs text-slate-500">S.S AI Study Guru (com.ss.aistudyguruapp) • Founder: SHAHID AHMAD SHEIKH</p>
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

        {/* Policy Body */}
        <div className="space-y-3 text-xs text-slate-700 overflow-y-auto custom-scrollbar flex-1 pr-1 leading-relaxed">
          {/* Section 1: Information Collected & Firebase */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>1. Data Collection, Firebase & Guest Storage</span>
            </div>
            <p className="text-slate-600 text-[11.5px] leading-relaxed">
              <strong>Registered Accounts:</strong> When you register or sign in (Email or Google Sign-In via Firebase Authentication), we store your <strong>Display Name</strong>, <strong>Email Address</strong>, <strong>User ID (uid)</strong>, optional <strong>Profile Photo</strong>, study progress (<strong>XP, level, streak</strong>), and saved <strong>Bookmarks</strong> in protected Cloud Firestore.
            </p>
            <p className="text-slate-600 text-[11.5px] leading-relaxed">
              <strong>Guest Mode:</strong> Exploring as Guest keeps temporary notes and preferences locally in your device browser storage (<code className="bg-amber-50 text-amber-900 px-1 rounded">localStorage</code>) without creating a server account.
            </p>
          </div>

          {/* Section 2: Camera, Voice & Encrypted AI */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
              <Zap className="w-4 h-4 shrink-0" />
              <span>2. Camera, Microphone & AI Processing</span>
            </div>
            <p className="text-slate-600 text-[11.5px] leading-relaxed">
              Camera access (Homework Scanner) and Microphone access (Voice Search) activate strictly on your explicit tap — never in the background. Queries and scans travel over encrypted HTTPS/TLS solely to generate answers and are not sold or published.
            </p>
          </div>

          {/* Section 3: Zero Data Selling & Google AdMob */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-700 font-bold text-sm">
              <Shield className="w-4 h-4 shrink-0" />
              <span>3. Zero Data Selling & Google AdMob Disclosure</span>
            </div>
            <p className="text-slate-600 text-[11.5px] leading-relaxed">
              <strong>Zero Data Selling:</strong> S.S AI Study Guru <strong>NEVER</strong> sells, rents, or trades user personal data to data brokers or marketers.
            </p>
            <p className="text-slate-600 text-[11.5px] leading-relaxed">
              <strong>Google AdMob (pub-4927952652296520):</strong> To keep features free, the app displays Banner, Interstitial, and Rewarded ads via Google AdMob, which may use Android Advertising ID (AAID) and device diagnostics. You can reset or delete your Advertising ID anytime in Android <em>Settings &gt; Google &gt; Ads</em>.
            </p>
          </div>

          {/* Section 4: Account Deletion & User Rights */}
          <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200 space-y-1.5">
            <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>4. Account Deletion & User Data Rights</span>
            </div>
            <p className="text-rose-950 text-[11.5px] leading-relaxed">
              You can permanently delete your account and associated Cloud Firestore profile (Name, Email, XP, Level, Streak, and Bookmarks) anytime directly inside the app via <strong>Account Settings &rarr; Delete Account</strong>, or by emailing{" "}
              <a href="mailto:sheikhshahi893@gmail.com" className="underline font-bold text-rose-900">
                sheikhshahi893@gmail.com
              </a>.
            </p>
          </div>

          {/* Section 5: Children's Privacy */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
              <Users className="w-4 h-4 shrink-0" />
              <span>5. Children&apos;s Privacy</span>
            </div>
            <p className="text-slate-600 text-[11.5px] leading-relaxed">
              We do not knowingly collect personal information from children under 13 without parental consent. Parents may email{" "}
              <a href="mailto:sheikhshahi893@gmail.com" className="text-amber-800 underline font-semibold">
                sheikhshahi893@gmail.com
              </a>{" "}
              for immediate removal of any child&apos;s account data.
            </p>
          </div>

          {/* Section 6: Non-Affiliation, Constitutional & Legal Disclaimer */}
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <Award className="w-4 h-4 shrink-0" />
              <span>6. Non-Affiliation & Legal / Study Disclaimer</span>
            </div>
            <p className="text-slate-700 text-[11.5px] leading-relaxed">
              <strong>Non-Government Entity:</strong> S.S AI Study Guru is an independent private educational platform founded by SHAHID AHMAD SHEIKH. It is NOT affiliated with or endorsed by any government department, JKBOSE, CBSE, NCERT, or judicial court.
            </p>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              <strong>Legal & Study Templates:</strong> Citizen grievance drafts (Articles 14, 19, 21 &amp; Consumer Protection Act 2019), Civil Court CPC formats, and AI study notes are educational/self-help reference materials only. Consult a qualified advocate before court filings.
            </p>
          </div>

          {/* Footer Contact & Full Policy Link */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-200">
            <span>
              Official Contact:{" "}
              <a href="mailto:sheikhshahi893@gmail.com" className="text-amber-800 font-bold hover:underline">
                sheikhshahi893@gmail.com
              </a>
            </span>
            <a
              href="https://sheikhshahi893-cyber.github.io/privacy-policy/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-amber-800 font-bold hover:underline"
            >
              <span>Full Privacy Policy Page</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Action Button to return to app */}
          <button
            onClick={onClose}
            className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs py-3 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer mt-1"
          >
            <span>Open S.S AI Study Guru App</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const DownloadModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-white space-y-4 text-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center">
          <Smartphone className="w-6 h-6" />
        </div>

        <div>
          <h3 className="font-extrabold text-base text-white">Install S.S Study Guru App</h3>
          <p className="text-xs text-slate-400 mt-1">
            Add S.S AI Study Guru to your phone home screen for 1-tap fast offline access.
          </p>
        </div>

        <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800 text-left text-xs space-y-1.5 text-slate-300">
          <div>📱 <strong>Android Chrome:</strong> Tap (⋮) Menu ➔ "Add to Home screen" or "Install App".</div>
          <div>🍏 <strong>iOS Safari:</strong> Tap Share icon (⎋) ➔ "Add to Home Screen".</div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition cursor-pointer"
        >
          Got it!
        </button>
      </div>
    </div>
  );
};

export const InstallBanner: React.FC<{ onOpenDownloadModal: () => void }> = ({
  onOpenDownloadModal,
}) => {
  return (
    <div className="bg-slate-950 text-white px-3 py-1.5 text-xs flex items-center justify-between border-b border-slate-800">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-[11px] text-slate-300">
          S.S AI Study Guru & Civil Court Hub • Created by Shahid Ahmad Sheikh
        </span>
      </div>
      <button
        onClick={onOpenDownloadModal}
        className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black hover:bg-amber-400 transition cursor-pointer flex items-center gap-1"
      >
        <Download className="w-3 h-3" />
        <span>Install App</span>
      </button>
    </div>
  );
};
