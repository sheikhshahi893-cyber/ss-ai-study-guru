import React from "react";
import { CheckCircle2, Bookmark as BookmarkIcon, Globe, User, Award } from "lucide-react";
import { Language } from "../types";
import { UserProfile } from "../services/firebaseService";

interface HeaderProps {
  currentLang: string;
  setCurrentLang: (code: string) => void;
  languages: Language[];
  onOpenFounder: () => void;
  onOpenBookmarks: () => void;
  onOpenStoreAssets?: () => void;
  authUser?: UserProfile | null;
  isGuest?: boolean;
  onOpenAccount?: () => void;
  onOpenTraining?: () => void;
  onOpenLogin?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLang,
  setCurrentLang,
  languages,
  onOpenFounder,
  onOpenBookmarks,
  onOpenStoreAssets,
  authUser,
  isGuest,
  onOpenAccount,
  onOpenTraining,
  onOpenLogin,
}) => {
  return (
    <>
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40 shadow-xs">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 pt-2.5 pb-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onOpenFounder}
                className="px-2 py-0.5 rounded-lg bg-[#f59e0b] text-slate-950 font-black text-xs shadow-xs hover:scale-105 transition-transform flex items-center gap-0.5 cursor-pointer"
                title="S.S Founder Profile"
              >
                <span>S.S</span>
              </button>
              <span className="font-bold text-base sm:text-lg text-slate-950 tracking-tight">
                Study Guru
              </span>
              <button
                onClick={onOpenFounder}
                className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full hover:bg-amber-100 transition cursor-pointer"
              >
                <span>By SHAHID AHMAD SHEIKH</span>
                <CheckCircle2 className="w-3 h-3 text-amber-600 fill-amber-500" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {onOpenTraining && (
                <button
                  type="button"
                  onClick={onOpenTraining}
                  className="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                  title="Open S.S AI Training Arena (Interview, Viva & Spoken English)"
                >
                  <Award className="w-3.5 h-3.5 text-amber-700" />
                  <span>Training</span>
                </button>
              )}
              <button
                onClick={onOpenBookmarks}
                className="p-1.5 text-amber-600 hover:text-amber-700 rounded-full hover:bg-amber-50 transition cursor-pointer"
                title="Saved Bookmarks"
              >
                <BookmarkIcon className="w-4 h-4 fill-amber-500 text-amber-600" />
              </button>

              {authUser && onOpenAccount ? (
                <button
                  onClick={onOpenAccount}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
                  title="Account, Logout & Settings"
                >
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt={authUser.displayName || "Account"}
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover"
                    />
                  ) : (
                    <User className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span className="hidden sm:inline max-w-[80px] truncate">
                    {authUser.displayName?.split(" ")[0] || "Account"}
                  </span>
                </button>
              ) : null}
            </div>
          </div>

        {/* Language Selector Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scrollbar text-xs">
          <span className="text-slate-500 font-semibold flex items-center gap-1 whitespace-nowrap text-xs">
            <Globe className="w-3.5 h-3.5 text-amber-600" />
            <span>Language:</span>
          </span>
          {languages.map((lang) => {
            const isSelected = currentLang === lang.code;
            return (
              <button
                key={lang.code}
                onClick={() => setCurrentLang(lang.code)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#f97316] text-white shadow-xs font-bold"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {lang.nativeName}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  </>
);
};
