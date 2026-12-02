import React, { useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  BookOpen,
  Camera,
  GraduationCap,
  BrainCircuit,
  ArrowLeft,
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  LogIn,
  UserPlus,
} from "lucide-react";
import {
  loginWithEmail,
  registerWithEmail,
  loginWithGoogle,
  resetPassword,
  UserProfile,
} from "../services/firebaseService";
import { PRIVACY_POLICY_URL } from "../config/links";

export type AuthScreenView = "welcome" | "login" | "register";

interface WelcomeAuthFlowProps {
  initialView?: AuthScreenView;
  onAuthenticated: (profile: UserProfile) => void;
  onContinueAsGuest: () => void;
  onOpenPrivacy: () => void;
  onOpenCompany?: () => void;
  onOpenTraining?: () => void;
}

const FEATURE_CARDS = [
  {
    title: "AI Study Assistant",
    desc: "Instant textbook-grade answers in English, Urdu, Hindi, Kashmiri & Hinglish.",
    icon: BrainCircuit,
    accent: "text-amber-700 bg-amber-50 border-amber-200",
  },
  {
    title: "Smart Study Notes",
    desc: "Structured Q&A notebooks, saved bookmarks, and rapid concept summaries.",
    icon: BookOpen,
    accent: "text-sky-700 bg-sky-50 border-sky-200",
  },
  {
    title: "Homework Help",
    desc: "Scan textbook questions or solve Maths numericals step by step.",
    icon: Camera,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    title: "Exam Preparation",
    desc: "5-minute high-yield cheat sheets, flashcards, and examiner tips.",
    icon: GraduationCap,
    accent: "text-orange-700 bg-orange-50 border-orange-200",
  },
];

const BrandLogo: React.FC = () => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black text-xl shadow-md shadow-amber-500/20 shrink-0">
        S.S
      </div>
    );
  }

  return (
    <img
      src="/android/launchericon-192x192.png"
      alt="S.S AI Study Guru Logo"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-14 h-14 rounded-2xl object-cover border border-amber-300 shadow-md shadow-amber-500/15 shrink-0 bg-white"
    />
  );
};

export const WelcomeAuthFlow: React.FC<WelcomeAuthFlowProps> = ({
  initialView = "welcome",
  onAuthenticated,
  onContinueAsGuest,
  onOpenPrivacy,
  onOpenCompany,
  onOpenTraining,
}) => {
  const [view, setView] = useState<AuthScreenView>(initialView);
  const [forgotMode, setForgotMode] = useState(false);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Feedback state
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchView = (nextView: AuthScreenView) => {
    setView(nextView);
    setForgotMode(false);
    setError(null);
    setSuccessMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading(true);
      const profile = await loginWithEmail(email, password);
      onAuthenticated(profile);
    } catch (err: any) {
      setError(err?.message || "Unable to sign in. Please verify your email and password.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (fullName.trim().length < 2) {
      setError("Please enter your full name (minimum 2 characters).");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter carefully.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Terms and Privacy Policy to create an account.");
      return;
    }

    try {
      setLoading(true);
      const profile = await registerWithEmail(fullName, email, password);
      onAuthenticated(profile);
    } catch (err: any) {
      setError(err?.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter your registered email address.");
      return;
    }

    try {
      setLoading(true);
      await resetPassword(email);
      setSuccessMsg(
        `Password reset link sent to ${email.trim()}. Please check your inbox and spam folder.`
      );
    } catch (err: any) {
      setError(err?.message || "Could not send password reset email.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMsg(null);
    try {
      setGoogleLoading(true);
      const profile = await loginWithGoogle();
      onAuthenticated(profile);
    } catch (err: any) {
      setError(err?.message || "Google Sign-In could not be completed.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex flex-col justify-between relative overflow-x-hidden selection:bg-amber-500 selection:text-slate-950">
      {/* Subtle Warm Academic Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 rounded-full bg-sky-200/25 blur-3xl" />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 sm:px-6 lg:px-10">
        <div className="w-full max-w-6xl mx-auto">
          {view === "welcome" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left Column: Branding & Value Proposition */}
              <div className="lg:col-span-7 space-y-6">
                <div className="flex items-center gap-3.5">
                  <BrandLogo />
                  <div>
                    <p className="text-xs font-bold text-amber-700 tracking-wide">
                      Shahid Ahmad Sheikh · Education & Legal Suite
                    </p>
                    <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-950 tracking-tight mt-0.5 text-balance">
                      S.S AI Study Guru
                    </h1>
                  </div>
                </div>

                <div className="space-y-3 max-w-2xl">
                  <h2 className="font-serif text-xl sm:text-3xl font-semibold text-amber-700 leading-snug text-balance">
                    Your AI-Powered Learning Partner
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Master school, college, and competitive exams with structured textbook explanations, instant homework scanning, 5-minute revision sheets, and multilingual study tools.
                  </p>
                </div>

                {/* 4 Required Feature Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  {FEATURE_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <div
                        key={card.title}
                        className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-amber-300 shadow-xs transition-colors flex items-start gap-3.5"
                      >
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 leading-snug">
                            {card.title}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {card.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Action Card (Thumb-friendly on mobile) */}
              <div className="lg:col-span-5">
                <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 space-y-5">
                  <div className="space-y-1.5">
                    <h3 className="text-lg sm:text-xl font-bold text-slate-950">
                      Get Started
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Sign in to sync your study notes, XP progress, and saved legal drafts, or explore as a guest.
                    </p>
                  </div>

                  <div className="space-y-3 pt-1">
                    <button
                      type="button"
                      onClick={() => switchView("login")}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Login</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => switchView("register")}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 text-amber-400" />
                      <span>Create Account</span>
                    </button>

                    <div className="relative py-2 flex items-center">
                      <div className="flex-grow border-t border-slate-200" />
                      <span className="px-3 text-[11px] text-slate-500 font-medium">
                        or explore first
                      </span>
                      <div className="flex-grow border-t border-slate-200" />
                    </div>

                    <button
                      type="button"
                      onClick={onContinueAsGuest}
                      className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-sm border border-slate-300 transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Continue as Guest / Try Free</span>
                      <ArrowRight className="w-4 h-4 text-amber-600" />
                    </button>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Firebase Secured</span>
                    </span>
                    <div className="flex items-center gap-3">
                      {onOpenCompany && (
                        <button
                          type="button"
                          onClick={onOpenCompany}
                          className="text-slate-800 hover:text-amber-700 hover:underline font-semibold cursor-pointer py-1"
                        >
                          Company & Partnerships
                        </button>
                      )}
                      <a
                        href={PRIVACY_POLICY_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-amber-700 hover:underline font-medium cursor-pointer py-1"
                      >
                        Privacy &amp; Terms
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Login & Registration Views */
            <div className="max-w-md mx-auto w-full">
              <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 space-y-5">
                {/* Top Back & Brand */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      if (forgotMode) {
                        setForgotMode(false);
                        setError(null);
                        setSuccessMsg(null);
                      } else {
                        switchView("welcome");
                      }
                    }}
                    className="min-h-[40px] px-2.5 -ml-2 rounded-lg text-slate-700 hover:text-slate-950 hover:bg-slate-100 flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{forgotMode ? "Back to Login" : "Back"}</span>
                  </button>
                  <span className="text-xs font-bold text-amber-700">
                    S.S AI Study Guru
                  </span>
                </div>

                {/* Title Header */}
                <div className="space-y-1">
                  <h2 className="text-2xl font-extrabold text-slate-950 tracking-tight">
                    {forgotMode
                      ? "Reset Password"
                      : view === "login"
                      ? "Welcome Back"
                      : "Create Account"}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    {forgotMode
                      ? "Enter your registered email to receive a Firebase password reset link."
                      : view === "login"
                      ? "Sign in with your S.S AI Study Guru account."
                      : "Register for free to save notes, study progress, and personal drafts."}
                  </p>
                </div>

                {/* Error & Success Alerts */}
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{error}</span>
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{successMsg}</span>
                  </div>
                )}

                {/* Forgot Password Form */}
                {forgotMode ? (
                  <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition cursor-pointer disabled:opacity-60"
                    >
                      {loading ? "Sending Reset Link..." : "Send Password Reset Email"}
                    </button>
                  </form>
                ) : view === "login" ? (
                  /* Login Form */
                  <div className="space-y-4">
                    <form onSubmit={handleLoginSubmit} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="student@example.com"
                            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-semibold text-slate-700">
                            Password
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotMode(true);
                              setError(null);
                              setSuccessMsg(null);
                            }}
                            className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPassword ? "text" : "password"}
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="w-full min-h-[46px] pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loading || googleLoading}
                        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition cursor-pointer disabled:opacity-60"
                      >
                        {loading ? "Signing In..." : "Login"}
                      </button>
                    </form>

                    {!Capacitor.isNativePlatform() && (
                      <>
                        <div className="relative py-1 flex items-center">
                          <div className="flex-grow border-t border-slate-200" />
                          <span className="px-3 text-[11px] text-slate-500 font-medium">
                            or continue with
                          </span>
                          <div className="flex-grow border-t border-slate-200" />
                        </div>

                        <button
                          type="button"
                          onClick={handleGoogleSignIn}
                          disabled={loading || googleLoading}
                          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 font-bold text-sm transition flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                        >
                          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                            />
                          </svg>
                          <span>{googleLoading ? "Connecting..." : "Continue with Google"}</span>
                        </button>
                      </>
                    )}

                    <div className="pt-2 text-center text-xs text-slate-600">
                      New to S.S AI Study Guru?{" "}
                      <button
                        type="button"
                        onClick={() => switchView("register")}
                        className="text-amber-700 font-bold hover:underline cursor-pointer"
                      >
                        Create Account
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Registration Form */
                  <div className="space-y-4">
                    <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Full Name
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            required
                            autoComplete="name"
                            maxLength={100}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Shahid Ahmad"
                            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            autoComplete="email"
                            maxLength={150}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="student@example.com"
                            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Password (min 6 characters)
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPassword ? "text" : "password"}
                            required
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Create a strong password"
                            className="w-full min-h-[46px] pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            required
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter your password"
                            className="w-full min-h-[46px] pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                            className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={acceptedTerms}
                          onChange={(e) => setAcceptedTerms(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded border-slate-300 bg-white accent-amber-500 cursor-pointer shrink-0"
                        />
                        <span className="text-xs text-slate-600 leading-relaxed">
                          I agree to the{" "}
                          <a
                            href={PRIVACY_POLICY_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-amber-700 font-semibold hover:underline cursor-pointer"
                          >
                            Terms and Privacy Policy
                          </a>
                          .
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={loading || googleLoading}
                        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition cursor-pointer disabled:opacity-60"
                      >
                        {loading ? "Creating Account..." : "Create Account"}
                      </button>
                    </form>

                    <div className="pt-2 text-center text-xs text-slate-600">
                      Already have an account?{" "}
                      <button
                        type="button"
                        onClick={() => switchView("login")}
                        className="text-amber-700 font-bold hover:underline cursor-pointer"
                      >
                        Login
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quiet Legal Footer */}
      <footer className="relative z-10 py-3 px-4 text-center text-xs text-slate-600 border-t border-slate-200 bg-white">
        <span className="font-semibold text-slate-800">S.S AI Study Guru</span>
        <span className="mx-2">·</span>
        <span>Founded by Shahid Ahmad Sheikh</span>
        {onOpenTraining && (
          <>
            <span className="mx-2">·</span>
            <button
              type="button"
              onClick={onOpenTraining}
              className="text-amber-700 hover:underline underline-offset-2 font-semibold cursor-pointer"
            >
              AI Training Arena
            </button>
          </>
        )}
        {onOpenCompany && (
          <>
            <span className="mx-2">·</span>
            <button
              type="button"
              onClick={onOpenCompany}
              className="text-amber-700 hover:underline underline-offset-2 font-semibold cursor-pointer"
            >
              Company Website
            </button>
          </>
        )}
        <span className="mx-2">·</span>
        <a
          href={PRIVACY_POLICY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-600 hover:text-amber-700 underline-offset-2 hover:underline cursor-pointer"
        >
          Privacy Policy
        </a>
      </footer>
    </div>
  );
};

export default WelcomeAuthFlow;
