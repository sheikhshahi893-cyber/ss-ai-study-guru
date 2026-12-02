import React, { useState, useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { X, Gift, Sparkles, CheckCircle2, ShieldCheck, Loader2 } from "lucide-react";
import { nativeAdMob } from "../services/admobService";

interface RewardedAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRewardEarned: () => void;
  rewardTitle?: string;
  durationSeconds?: number;
  description?: string;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  isOpen,
  onClose,
  onRewardEarned,
  rewardTitle = "Unlock Document Download",
  durationSeconds = 5,
  description = "Loading rewarded unlock to keep S.S AI Study Guru free for all students.",
}) => {
  const effectiveDuration = Math.min(Math.max(durationSeconds, 3), 8);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [isCompleted, setIsCompleted] = useState(false);
  const [nativeState, setNativeState] = useState<"idle" | "loading" | "fallback">("idle");
  const isNative = Capacitor.isNativePlatform();
  const rewardedRef = useRef(false);
  const onRewardEarnedRef = useRef(onRewardEarned);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onRewardEarnedRef.current = onRewardEarned;
  }, [onRewardEarned]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      rewardedRef.current = false;
      setNativeState("idle");
      return;
    }

    if (isNative) {
      setNativeState("loading");
      let cancelled = false;

      nativeAdMob
        .showRewardVideo(() => {
          if (!cancelled && !rewardedRef.current) {
            rewardedRef.current = true;
            onCloseRef.current();
            setTimeout(() => {
              onRewardEarnedRef.current();
            }, 80);
          }
        })
        .then((res) => {
          if (!cancelled && !res.success) {
            // Ad failed to load / offline — unlock smoothly so user is never blocked
            setNativeState("fallback");
            setIsCompleted(true);
            setTimeLeft(0);
          } else if (!cancelled && res.success && !rewardedRef.current) {
            // Native dialog dismissed before reward event — allow smooth manual unlock fallback
            setNativeState("fallback");
            setIsCompleted(true);
            setTimeLeft(0);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setNativeState("fallback");
            setIsCompleted(true);
            setTimeLeft(0);
          }
        });

      return () => {
        cancelled = true;
      };
    }

    // Web preview fallback countdown
    setTimeLeft(effectiveDuration);
    setIsCompleted(false);
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, isNative, effectiveDuration]);

  if (!isOpen) return null;

  const handleClaim = () => {
    const trigger = onRewardEarnedRef.current;
    onCloseRef.current();
    if (!rewardedRef.current) {
      rewardedRef.current = true;
      setTimeout(() => {
        trigger();
      }, 60);
    }
  };

  const progressPercent = isCompleted
    ? 100
    : Math.min(100, Math.max(0, ((effectiveDuration - timeLeft) / effectiveDuration) * 100));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-slate-900">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-amber-100 text-amber-800 border border-amber-200 tracking-wider">
              Sponsored
            </span>
            <span className="text-xs font-semibold text-slate-700 truncate max-w-[200px]">
              S.S AI Study Guru
            </span>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-full hover:bg-slate-200/70 transition cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-700 shrink-0">
              {nativeState === "loading" && !isCompleted ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Gift className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-slate-950 text-base leading-snug">
                {rewardTitle}
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {nativeState === "loading" && !isCompleted
                  ? "Preparing your Google AdMob rewarded video..."
                  : description}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          {!isNative || nativeState === "fallback" ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>
                  {isCompleted ? "Ready to unlock!" : `Unlocking in ${timeLeft}s...`}
                </span>
                <span>{Math.round(progressPercent)}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                <div
                  className="h-full bg-amber-500 transition-all duration-700 ease-linear"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          ) : null}

          <div className="pt-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Free for Students</span>
            </div>

            {isCompleted ? (
              <button
                onClick={handleClaim}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-sm transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Unlock &amp; Download</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 font-semibold text-xs transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Please wait...</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RewardedAdModal;
