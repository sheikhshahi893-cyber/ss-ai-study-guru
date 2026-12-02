import React, { useEffect, useRef, useState } from "react";
import { AdBanner } from "../AdBanner";
import { nativeAdMob } from "../../services/admobService";
import {
  Menu,
  X,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  BrainCircuit,
  BookOpen,
  Camera,
  GraduationCap,
  Languages,
  Building2,
  Code2,
  Megaphone,
  TrendingUp,
  Briefcase,
  Mail,
  CheckCircle2,
  Lock,
  Cpu,
  Smartphone,
  Sparkles,
  FileText,
  Users,
  Rocket,
} from "lucide-react";
import {
  CompanyAnnouncement,
  CompanyContent,
  CompanyProduct,
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_COMPANY_CONTENT,
  DEFAULT_PRODUCTS,
  FOUNDER_ADMIN_EMAIL,
  FOUNDER_PHOTO_PATH,
  PLAY_STORE_URL,
  fetchPublicCompanyContent,
  fetchPublicProducts,
  fetchPublishedAnnouncements,
} from "../../services/companyService";
import { CompanyEnquiryForm } from "./CompanyEnquiryForm";
import { PRIVACY_POLICY_URL } from "../../config/links";
import pdfStudyShowcaseImg from "../../assets/images/pdf_study_showcase_1795977843531.jpg";
import pdfAiWorkflowImg from "../../assets/images/pdf_ai_workflow_1795977843570.jpg";
import campusStudySceneImg from "../../assets/images/campus_study_scene_1795977845150.jpg";
import {
  LiveInteractiveStudyShowcase,
  PlayStoreQrCard,
  StudentPrivacyVaultSection,
  VerifiedReleaseChangelog,
} from "./CompanyInteractiveSections";

export type CompanyPageId =
  | "home"
  | "about"
  | "founder"
  | "products"
  | "solutions"
  | "technology"
  | "partnerships"
  | "investors"
  | "careers"
  | "contact"
  | "privacy"
  | "terms";

interface CompanyWebsiteProps {
  initialPage?: CompanyPageId;
  onOpenStudyApp: () => void;
  onOpenPdfAssistant?: () => void;
  onOpenTraining?: () => void;
  onOpenAdmin: () => void;
}

const PRIMARY_NAV: { id: CompanyPageId; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "founder", label: "Founder" },
  { id: "products", label: "Products" },
  { id: "solutions", label: "AI Solutions" },
  { id: "technology", label: "Technology" },
  { id: "partnerships", label: "Partnerships" },
  { id: "investors", label: "Investors" },
  { id: "careers", label: "Careers" },
  { id: "contact", label: "Contact" },
];

const PAGE_META: Record<CompanyPageId, { title: string; description: string }> = {
  home: {
    title: "S.S AI Study Guru – AI Education Technology Company",
    description:
      "Empowering Education Through Artificial Intelligence. Official company platform of S.S AI Study Guru founded by Shahid Ahmad Sheikh.",
  },
  about: {
    title: "About S.S AI Study Guru – AI EdTech Startup",
    description:
      "Learn about S.S AI Study Guru, our mission, vision, and commitment to accessible AI education tools founded by Shahid Ahmad Sheikh.",
  },
  founder: {
    title: "Shahid Ahmad Sheikh – Founder of S.S AI Study Guru",
    description:
      "Founder introduction, startup journey, innovation goals, and verified product milestones by Shahid Ahmad Sheikh.",
  },
  products: {
    title: "Our Products – S.S AI Study Guru Android & Web Suite",
    description:
      "Explore S.S AI Study Guru on Google Play Store: AI Study Assistant, Smart Study Notes, Homework Help, Exam Preparation, and Multilingual Support.",
  },
  solutions: {
    title: "AI Education Solutions – S.S AI Study Guru",
    description:
      "Structured AI tutoring, multilingual learning, exam cheat sheets, and digital study workflows built for learners and educators.",
  },
  technology: {
    title: "Technology & Innovation – S.S AI Study Guru",
    description:
      "Discover the AI architecture, Firebase security model, and mobile-first software engineering behind S.S AI Study Guru.",
  },
  partnerships: {
    title: "Partnerships – Educational, Software & Marketing Collaborations",
    description:
      "Partner with S.S AI Study Guru across educational institutions, software engineering, and digital learning growth.",
  },
  investors: {
    title: "Investor Relations – S.S AI Study Guru",
    description:
      "Transparent early-stage startup overview, product roadmap, and direct investor enquiry channel with founder Shahid Ahmad Sheikh.",
  },
  careers: {
    title: "Careers & Talent Network – S.S AI Study Guru",
    description:
      "Connect with S.S AI Study Guru for future engineering, curriculum, and educational innovation collaborations.",
  },
  contact: {
    title: "Contact Us – S.S AI Study Guru",
    description:
      "Reach S.S AI Study Guru directly for business enquiries, partnership proposals, and product support.",
  },
  privacy: {
    title: "Privacy Policy – S.S AI Study Guru",
    description:
      "Official Privacy Policy governing the S.S AI Study Guru corporate website, enquiry records, and educational applications.",
  },
  terms: {
    title: "Terms & Conditions – S.S AI Study Guru",
    description:
      "Official Terms and Conditions for using the S.S AI Study Guru corporate portal and digital learning software.",
  },
};

export const CompanyWebsite: React.FC<CompanyWebsiteProps> = ({
  initialPage = "home",
  onOpenStudyApp,
  onOpenPdfAssistant,
  onOpenTraining,
  onOpenAdmin,
}) => {
  const launchPdfAssistant = onOpenPdfAssistant || onOpenStudyApp;
  const launchTrainingArena = onOpenTraining || onOpenStudyApp;
  const [page, setPage] = useState<CompanyPageId>(initialPage);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [content, setContent] = useState<CompanyContent>(DEFAULT_COMPANY_CONTENT);
  const [products, setProducts] = useState<CompanyProduct[]>(DEFAULT_PRODUCTS);
  const [announcements, setAnnouncements] = useState<CompanyAnnouncement[]>(
    DEFAULT_ANNOUNCEMENTS
  );
  const [partnershipCategory, setPartnershipCategory] = useState<
    "institution" | "software" | "marketing" | "business"
  >("institution");

  const lastCompanyAdAtRef = useRef<number>(0);

  useEffect(() => {
    Promise.all([
      fetchPublicCompanyContent(),
      fetchPublicProducts(),
      fetchPublishedAnnouncements(),
    ])
      .then(([c, p, a]) => {
        setContent(c);
        if (p.length > 0) setProducts(p);
        if (a.length > 0) setAnnouncements(a);
      })
      .catch(() => {});
  }, []);

  // Show Interstitial Ad first when opening Company & Partnerships (and again on Partnerships tab after 30s cooldown)
  useEffect(() => {
    const now = Date.now();
    const isEntry = lastCompanyAdAtRef.current === 0;
    const isPartnershipsRevisit = page === "partnerships" && now - lastCompanyAdAtRef.current > 30_000;

    if (isEntry || isPartnershipsRevisit) {
      lastCompanyAdAtRef.current = now;
      nativeAdMob.showInterstitial().catch(() => {});
    }
  }, [page]);

  useEffect(() => {
    const meta = PAGE_META[page] || PAGE_META.home;
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute("content", meta.description);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);

  const navigateTo = (nextPage: CompanyPageId) => {
    setPage(nextPage);
    setMobileMenuOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "company");
      url.searchParams.set("page", nextPage);
      window.history.replaceState({}, "", url.toString());
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Corporate Sticky Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTo("home")}
            className="flex items-center gap-3 text-left cursor-pointer shrink-0"
          >
            <img
              src="/android/launchericon-192x192.png"
              alt="S.S AI Study Guru Logo"
              className="w-9 h-9 rounded-xl object-cover border border-amber-300 bg-white shadow-2xs"
            />
            <div>
              <span className="block text-sm sm:text-base font-extrabold text-slate-950 tracking-tight leading-none">
                S.S AI Study Guru
              </span>
              <span className="block text-[10px] text-amber-700 font-bold tracking-wide mt-0.5">
                AI Education Technology
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-1">
            {PRIMARY_NAV.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-amber-50 text-amber-800 border border-amber-300 font-bold"
                      : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Action CTA + Mobile Hamburger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={launchTrainingArena}
              className="hidden sm:flex px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs transition items-center gap-1.5 cursor-pointer"
            >
              <span>Training Arena</span>
            </button>
            <button
              type="button"
              onClick={onOpenStudyApp}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>Study App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="xl:hidden min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-md">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRIMARY_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition cursor-pointer ${
                    page === item.id
                      ? "bg-amber-500 text-slate-950 font-bold"
                      : "bg-slate-50 text-slate-800 border border-slate-200"
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <a
                href={PRIVACY_POLICY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-left bg-slate-50 text-slate-700 border border-slate-200 cursor-pointer flex items-center justify-between"
              >
                <span>Privacy Policy</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-700" />
              </a>
              <button
                type="button"
                onClick={() => navigateTo("terms")}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-left bg-slate-50 text-slate-700 border border-slate-200 cursor-pointer"
              >
                Terms
              </button>
            </div>
          </div>
        )}
      </header>

      {/* MAIN PAGE CONTENT */}
      <main className="flex-1">
        {/* ==================== 1. HOME ==================== */}
        {page === "home" && (
          <div className="space-y-16 pb-16">
            {/* Hero Section */}
            <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-[#fcfaf7] to-[#fcfaf7]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 space-y-6">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>AI Education Technology Company · Founded by Shahid Ahmad Sheikh</span>
                  </div>

                  <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-950 leading-tight text-balance">
                    {content.heroHeadline}
                  </h1>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                    {content.heroSubheadline}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => navigateTo("products")}
                      className="min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition flex items-center gap-2 shadow-md shadow-amber-500/20 cursor-pointer"
                    >
                      <span>Explore Our Products</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo("partnerships")}
                      className="min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-900 font-semibold text-sm border border-slate-300 transition cursor-pointer"
                    >
                      Partner With Us
                    </button>

                    <button
                      type="button"
                      onClick={onOpenStudyApp}
                      className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-semibold text-sm transition cursor-pointer"
                    >
                      Launch Study App
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-xl bg-white">
                    <img
                      src="/images/company/hero-banner.jpg"
                      alt="S.S AI Study Guru Technology Architecture"
                      className="w-full aspect-video object-cover"
                    />
                    <div className="p-4 sm:p-5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-amber-700">FLAGSHIP LIVE PRODUCT</p>
                        <p className="text-sm font-bold text-slate-950">S.S AI Study Guru · Android & Web</p>
                      </div>
                      <a
                        href={PLAY_STORE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                      >
                        <span>Google Play Store</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Core Pillars */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">
                  What We Build
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950">
                  Practical AI Software Engineered for Real Learners
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  {
                    icon: BrainCircuit,
                    title: "AI Study Assistant",
                    desc: "Structured textbook-format explanations across school, college, and competitive subjects.",
                  },
                  {
                    icon: BookOpen,
                    title: "Smart Study Notes",
                    desc: "Organized Q&A notebooks, 5-minute revision cheat sheets, and interactive flashcards.",
                  },
                  {
                    icon: Camera,
                    title: "Homework & Math Help",
                    desc: "Scan questions visually or solve mathematics step by step with clear formulas.",
                  },
                  {
                    icon: Languages,
                    title: "Multilingual Learning",
                    desc: "Built for English, Urdu, Hindi, Kashmiri, and Hinglish learners on everyday devices.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-amber-300 shadow-xs transition space-y-3"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-slate-950">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Flagship Upgrade Spotlight: AI PDF Study Assistant */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6">
              <div className="rounded-3xl overflow-hidden border border-amber-200 bg-white shadow-sm grid grid-cols-1 lg:grid-cols-12 items-center">
                <div className="lg:col-span-6 h-full">
                  <img
                    src={pdfStudyShowcaseImg}
                    alt="AI PDF Study Assistant – University Textbook and Study Desk Showcase"
                    className="w-full h-full min-h-[260px] max-h-[420px] object-cover"
                  />
                </div>
                <div className="lg:col-span-6 p-6 sm:p-10 space-y-5">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    <span>NEW LIVE UPGRADE · USA COLLEGE &amp; UNIVERSITY EDITION</span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950 leading-snug">
                    AI PDF Study Assistant — Turn Dense Textbooks into Clear Mastery
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Built for college and university learners: upload academic PDFs up to 20 MB, ask syllabus questions grounded strictly in your textbook with exact page references, generate chapter summaries and revision notes, and test yourself with MCQ quizzes.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-800">
                    {[
                      "Exact page-referenced Q&A",
                      "Simple step-by-step explanations",
                      "Chapter summaries & study notes",
                      "Interactive practice MCQ quizzes",
                    ].map((point) => (
                      <div key={point} className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="font-medium">{point}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={launchPdfAssistant}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition flex items-center gap-2 shadow-xs cursor-pointer"
                    >
                      <span>Launch AI PDF Study Assistant</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo("solutions")}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs sm:text-sm transition cursor-pointer"
                    >
                      See How It Works
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Interactive 3-Study-Styles + Clickable Textbook Quiz Demo */}
            <LiveInteractiveStudyShowcase onLaunchPdfAssistant={launchPdfAssistant} />

            {/* Scannable Play Store QR Code Card */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6">
              <PlayStoreQrCard onOpenStudyApp={onOpenStudyApp} />
            </section>

            {/* Founder Spotlight + Updates */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-6">
                <img
                  src={FOUNDER_PHOTO_PATH}
                  alt="Shahid Ahmad Sheikh – Founder of S.S AI Study Guru"
                  className="w-32 h-32 sm:w-40 sm:h-40 rounded-2xl object-cover border-2 border-amber-300 shrink-0 shadow-sm"
                />
                <div className="space-y-3 text-center sm:text-left">
                  <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">
                    Founder Leadership
                  </p>
                  <h3 className="font-serif text-2xl font-bold text-slate-950">Shahid Ahmad Sheikh</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Founder & Builder of S.S AI Study Guru. Focused on building practical, multilingual AI educational software that empowers students, educators, and communities without barriers.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo("founder")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:underline cursor-pointer"
                  >
                    <span>Read Full Founder Profile</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-950">Latest Announcements</h3>
                  <button
                    type="button"
                    onClick={() => navigateTo("products")}
                    className="text-xs text-amber-700 hover:underline font-semibold cursor-pointer"
                  >
                    View All
                  </button>
                </div>
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((a) => (
                    <div key={a.announcementId} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                      <span className="text-[10px] font-bold text-amber-700 uppercase">{a.type.replace("_", " ")}</span>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-950">{a.title}</h4>
                      <p className="text-xs text-slate-600 line-clamp-2">{a.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ==================== 2. ABOUT THE COMPANY ==================== */}
        {page === "about" && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="space-y-3 max-w-3xl">
              <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">About The Company</p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                S.S AI Study Guru — Empowering Education Through Artificial Intelligence
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                S.S AI Study Guru is an independent Artificial Intelligence and Education Technology initiative founded by Shahid Ahmad Sheikh, focused on software development and digital learning solutions that make quality study guidance accessible in regional and global languages.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
                <h2 className="font-serif text-xl font-bold text-amber-700">Our Mission</h2>
                <p className="text-sm text-slate-700 leading-relaxed">{content.missionStatement}</p>
              </div>
              <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
                <h2 className="font-serif text-xl font-bold text-amber-700">Our Vision</h2>
                <p className="text-sm text-slate-700 leading-relaxed">{content.visionStatement}</p>
              </div>
            </div>

            <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
              <h2 className="text-lg font-bold text-slate-950">Operating Principles & Transparency</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm text-slate-700">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <p className="font-bold text-slate-950">Student-First Design</p>
                  <p className="text-slate-600">Built for clarity on low-bandwidth smartphones with structured Textbook Answer + Explain outputs.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <p className="font-bold text-slate-950">Honest Startup Stage</p>
                  <p className="text-slate-600">Currently founder-led and bootstrapped with a live Android application on Google Play Store and active web ecosystem.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <p className="font-bold text-slate-950">Privacy & Security</p>
                  <p className="text-slate-600">Zero personal data selling, encrypted AI requests, Firebase Authentication, and user-controlled account deletion.</p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-sm grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7">
                <img
                  src={campusStudySceneImg}
                  alt="College and university students collaborating with textbooks and study notes"
                  className="w-full h-full min-h-[240px] max-h-[380px] object-cover"
                />
              </div>
              <div className="lg:col-span-5 p-6 sm:p-8 space-y-3">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Global Campus Vision</p>
                <h2 className="font-serif text-2xl font-bold text-slate-950">
                  Serving Both Regional Learners &amp; US University Students
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  From multilingual school revision in South Asia to deep PDF textbook analysis for USA college and university courses, S.S AI Study Guru builds calm, trustworthy academic tools for real study sessions.
                </p>
                <button
                  type="button"
                  onClick={launchPdfAssistant}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs transition cursor-pointer"
                >
                  <span>Open AI PDF Study Assistant</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 3. FOUNDER PROFILE ==================== */}
        {page === "founder" && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white border border-slate-200 shadow-sm rounded-3xl p-6 sm:p-10">
              <div className="lg:col-span-4 flex justify-center">
                <img
                  src={FOUNDER_PHOTO_PATH}
                  alt="Shahid Ahmad Sheikh"
                  className="w-64 h-64 sm:w-72 sm:h-72 rounded-2xl object-cover border-2 border-amber-400 shadow-lg"
                />
              </div>
              <div className="lg:col-span-8 space-y-4">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Founder Profile</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                  Shahid Ahmad Sheikh
                </h1>
                <p className="text-sm font-semibold text-amber-700">
                  Founder & Creator · S.S AI Study Guru
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Shahid Ahmad Sheikh founded S.S AI Study Guru with a clear purpose: students across regional and multilingual communities deserve fast, structured, textbook-grade AI study help without language barriers or expensive coaching fees.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={`mailto:${FOUNDER_ADMIN_EMAIL}`}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{FOUNDER_ADMIN_EMAIL}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => navigateTo("contact")}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs cursor-pointer"
                  >
                    Connect With Founder
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5">
                <h2 className="text-base font-bold text-amber-700">Startup Journey</h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Started by designing an AI tutor that speaks natural Hinglish, Urdu, Hindi, Kashmiri, and English, then engineered into a multi-module Android and Web application published on the Google Play Store.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5">
                <h2 className="text-base font-bold text-amber-700">Innovation Goals</h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Expand reliable AI exam preparation, visual homework scanning, cloud-synced study workspaces, and institutional EdTech collaborations while upholding strict user privacy.
                </p>
              </div>
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5">
                <h2 className="text-base font-bold text-amber-700">Verified Milestones</h2>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 list-disc list-inside">
                  <li>Built & launched S.S AI Study Guru on Google Play Store</li>
                  <li>Engineered 10+ integrated AI study, exam & drafting modules</li>
                  <li>Implemented Firebase Auth, Firestore sync & Play-compliant account deletion</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 4. OUR PRODUCTS ==================== */}
        {page === "products" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Product Portfolio</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                  S.S AI Study Guru — Flagship EdTech Product
                </h1>
                <p className="text-sm text-slate-600">
                  Live on Google Play Store and web browsers, built to assist students with instant structured study explanations, smart notes, homework scanning, and exam preparation.
                </p>
              </div>
              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2 shrink-0 shadow-sm"
              >
                <Smartphone className="w-4 h-4" />
                <span>Install on Google Play Store</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            {/* Featured AI PDF Study Assistant Product Card */}
            <div className="rounded-3xl overflow-hidden border border-amber-200 bg-white shadow-sm grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5">
                <img
                  src={pdfStudyShowcaseImg}
                  alt="AI PDF Study Assistant Workspace Preview"
                  className="w-full h-full min-h-[240px] max-h-[360px] object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 font-bold text-[11px] uppercase">
                    NEW LIVE FEATURE · USA COLLEGE EDITION
                  </span>
                  <span className="text-xs font-semibold text-slate-500">Web · Android · iOS Responsive</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-950">
                  AI PDF Study Assistant
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Designed for college textbooks, lecture slides, and research papers. Upload PDFs privately to your student vault, get page-cited answers, simplified step-by-step explanations, chapter summaries, revision notes, and MCQ practice quizzes.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={launchPdfAssistant}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Try AI PDF Study Assistant Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo("technology")}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs sm:text-sm cursor-pointer"
                  >
                    Inspect Architecture
                  </button>
                </div>
              </div>
            </div>

            {/* S.S AI Training Arena Spotlight Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">
                  Dedicated Student Portal · Live
                </p>
                <h2 className="font-serif text-2xl font-bold text-slate-950">
                  S.S AI Training Arena (Spoken English, Viva &amp; Interview Coach)
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Hands-on voice and typed interview training for Spoken English, College Practical Viva, Govt/JKSSB/UPSC panels, and Job HR interviews — complete with 1–10 scoring, spoken answer rewrites, and coaching tips across 5 languages.
                </p>
              </div>
              <button
                type="button"
                onClick={launchTrainingArena}
                className="min-h-[46px] px-5 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-400 font-bold text-xs sm:text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <span>Open AI Training Arena</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Verified Core Features */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { title: "AI PDF Study Assistant", desc: "Upload PDF textbooks for page-referenced Q&A, summaries, notes & MCQ quizzes." },
                { title: "AI Study Assistant", desc: "Structured textbook Answer + Explain tutoring." },
                { title: "Smart Study Notes", desc: "Saved study notebooks, bookmarks & touch slate." },
                { title: "Homework Help", desc: "Camera Homework Scanner & step-by-step Math Solver." },
                { title: "Exam Preparation", desc: "5-Minute Cheat Sheets, Flashcards & exam tips." },
                { title: "Multilingual Learning", desc: "English, Urdu, Hindi, Kashmiri & Hinglish support." },
              ].map((feat) => (
                <div key={feat.title} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-bold text-slate-950">{feat.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              ))}
            </div>

            {/* Real Product Screenshots */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-950">Real Application Screenshots</h2>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs p-3">
                  <img
                    src="/screenshot-desktop.png"
                    alt="S.S AI Study Guru Desktop Dashboard Screenshot"
                    className="w-full rounded-xl object-cover border border-slate-200"
                  />
                  <p className="text-xs text-slate-600 mt-2.5 px-1">
                    Desktop Study Workspace showing multilingual AI Study Guru modules
                  </p>
                </div>
                <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs p-3 flex flex-col items-center">
                  <img
                    src="/screenshot-mobile.png"
                    alt="S.S AI Study Guru Android Mobile Screenshot"
                    className="max-h-[380px] rounded-xl object-contain border border-slate-200"
                  />
                  <p className="text-xs text-slate-600 mt-2.5 text-center">
                    Mobile Android interface (`com.ss.aistudyguruapp`)
                  </p>
                </div>
              </div>
            </div>

            {/* Product Catalog & Updates */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-slate-950">Products & Roadmap</h2>
                {products.map((prod) => (
                  <div key={prod.productId} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold uppercase">
                        {prod.status}
                      </span>
                      <span className="text-slate-500 font-medium">{prod.version} · {prod.category}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950">{prod.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{prod.description}</p>
                    {prod.playStoreUrl && (
                      <a
                        href={prod.playStoreUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:underline pt-1"
                      >
                        <span>Open Play Store Listing</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-bold text-slate-950">Product Updates & Releases</h2>
                {announcements.map((item) => (
                  <div key={item.announcementId} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1.5">
                    <span className="text-[11px] font-bold text-amber-700 uppercase">{item.type.replace("_", " ")}</span>
                    <h3 className="text-sm font-bold text-slate-950">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Play Store QR & Verified Release Changelog */}
            <PlayStoreQrCard onOpenStudyApp={onOpenStudyApp} compact />
            <VerifiedReleaseChangelog />
          </div>
        )}

        {/* ==================== 5. AI EDUCATION SOLUTIONS ==================== */}
        {page === "solutions" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-sm">
              <img
                src="/images/company/ai-solutions-banner.jpg"
                alt="AI Education Solutions Banner"
                className="w-full max-h-[340px] object-cover"
              />
              <div className="p-6 sm:p-10 space-y-3">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">AI Education Solutions</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                  Intelligent Learning Workflows Built for Comprehension
                </h1>
                <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
                  Unlike generic chat tools that produce walls of unstructured text, S.S AI Study Guru formats knowledge into textbook-ready answers, key mechanisms, formulas, and exam scoring tips.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: GraduationCap,
                  title: "Board & Competitive Exam Prep",
                  desc: "Tailored 5-minute revision cheat sheets, flashcards, and structured concept breakdowns for JKBOSE, CBSE, NCERT, and competitive exams.",
                },
                {
                  icon: Languages,
                  title: "Regional & Multilingual Access",
                  desc: "Learners can study in English, Urdu, Hindi, Kashmiri, or Hinglish without losing technical accuracy.",
                },
                {
                  icon: Camera,
                  title: "Visual Homework & Math Solver",
                  desc: "Capture textbook questions with mobile camera scanning and receive guided step-by-step solutions.",
                },
              ].map((sol) => {
                const Icon = sol.icon;
                return (
                  <div key={sol.title} className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
                    <Icon className="w-6 h-6 text-amber-600" />
                    <h2 className="text-base font-bold text-slate-950">{sol.title}</h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{sol.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-950 text-white shadow-md grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5">
                <img
                  src={pdfAiWorkflowImg}
                  alt="AI PDF Knowledge Extraction and Study Workflow"
                  className="w-full h-full max-h-[340px] object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-10 space-y-4">
                <p className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  College &amp; University PDF Workflow
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white">
                  From Raw PDF Textbook to Page-Grounded Q&amp;A &amp; Practice Quizzes
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Our AI PDF Study Assistant extracts text page by page, retrieves the exact relevant sections for each student question, displays clickable page citations and source quotes, and turns chapters into structured notes and MCQs.
                </p>
                <button
                  type="button"
                  onClick={launchPdfAssistant}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Open AI PDF Study Assistant</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 6. TECHNOLOGY & INNOVATION ==================== */}
        {page === "technology" && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="space-y-3 max-w-3xl">
              <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Technology & Innovation</p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                Engineered for Speed, Security & Cross-Platform Scale
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Our architecture combines modern generative AI routing, server-side key isolation, Firebase Authentication, hardened Firestore security rules, and mobile Capacitor packaging.
              </p>
            </div>

            <div className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-950 text-white shadow-sm grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5">
                <img
                  src={pdfAiWorkflowImg}
                  alt="Server-Side PDF Chunking and Retrieval Architecture"
                  className="w-full h-full max-h-[320px] object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-3">
                <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                  Document Retrieval Pipeline
                </span>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-white">
                  Private PDF Chunking, Page Citation &amp; Server-Side AI Proxy
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Uploaded PDFs are validated server-side (`%PDF-` header &amp; size checks), parsed per page, chunked into owner-isolated Firestore records protected by Firebase Bearer verification, and answered strictly from retrieved document pages without exposing API keys to client devices.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                {
                  icon: Cpu,
                  title: "Low-Latency AI Inference & Caching",
                  desc: "Server-side Express proxy endpoints keep API credentials off client devices while caching frequent academic explanations for instant delivery.",
                },
                {
                  icon: Lock,
                  title: "Zero-Trust Database & RBAC Isolation",
                  desc: "Student profiles remain isolated under owner-only Firestore rules while corporate enquiries and administrative controls use separate verified collections and audit logs.",
                },
                {
                  icon: Smartphone,
                  title: "Android Native + PWA Architecture",
                  desc: "Unified React + TypeScript codebase built with Vite and Capacitor for Android Play Store distribution alongside installable web access.",
                },
                {
                  icon: Rocket,
                  title: "Product Roadmap & Continuous Engineering",
                  desc: "Focused engineering pipeline toward offline-first flashcard packs, institutional campus collaboration tools, and regional language precision.",
                },
              ].map((tech) => {
                const Icon = tech.icon;
                return (
                  <div key={tech.title} className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h2 className="text-base font-bold text-slate-950">{tech.title}</h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{tech.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* Interactive 4-Step Zero-Trust Student Privacy Vault */}
            <StudentPrivacyVaultSection />
          </div>
        )}

        {/* ==================== 7. PARTNERSHIPS ==================== */}
        {page === "partnerships" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-sm">
              <img
                src="/images/company/partnerships-banner.jpg"
                alt="S.S AI Study Guru Partnerships"
                className="w-full max-h-[320px] object-cover"
              />
              <div className="p-6 sm:p-10 space-y-2">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Business Development & Partnerships</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                  Collaborate With S.S AI Study Guru
                </h1>
                <p className="text-sm text-slate-600 max-w-3xl">
                  Select a partnership category below to submit an official collaboration enquiry directly into our verified review pipeline.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 h-fit">
                {[
                  {
                    id: "institution" as const,
                    icon: Building2,
                    title: "Educational Institutions",
                    desc: "Schools, colleges, and coaching centers seeking AI study workflows and regional language support.",
                  },
                  {
                    id: "software" as const,
                    icon: Code2,
                    title: "Software Collaborations",
                    desc: "EdTech engineering teams, API integrations, and digital learning product co-development.",
                  },
                  {
                    id: "marketing" as const,
                    icon: Megaphone,
                    title: "Marketing Partnerships",
                    desc: "Student ambassadors, academic creators, and ethical education outreach campaigns.",
                  },
                  {
                    id: "business" as const,
                    icon: Briefcase,
                    title: "Strategic Business Alliances",
                    desc: "Distribution, content licensing, and regional expansion opportunities.",
                  },
                ].map((track) => {
                  const Icon = track.icon;
                  const active = partnershipCategory === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => setPartnershipCategory(track.id)}
                      className={`p-5 rounded-2xl border text-left transition cursor-pointer flex items-start gap-3.5 ${
                        active
                          ? "bg-amber-50 border-amber-400 shadow-xs"
                          : "bg-white border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${active ? "text-amber-700" : "text-slate-500"}`} />
                      <div>
                        <h3 className="text-sm font-bold text-slate-950">{track.title}</h3>
                        <p className="text-xs text-slate-600 mt-1">{track.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7">
                <CompanyEnquiryForm
                  key={partnershipCategory}
                  defaultCategory={partnershipCategory}
                  title="Submit Partnership Proposal"
                  subtitle="Your partnership request is validated and stored securely for direct evaluation."
                  submitLabel="Send Partnership Proposal"
                />
              </div>
            </div>
          </div>
        )}

        {/* ==================== 8. INVESTOR RELATIONS ==================== */}
        {page === "investors" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Investor Relations</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                  Scaling Accessible AI Education
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  S.S AI Study Guru operates transparently as a founder-led, early-stage AI EdTech startup. We publish only real product milestones and never present speculative or fictional financial figures.
                </p>
              </div>

              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs">
                <img
                  src={campusStudySceneImg}
                  alt="University students studying with S.S AI Study Guru"
                  className="w-full aspect-video object-cover"
                />
                <div className="px-4 py-3 text-xs text-slate-600 border-t border-slate-200">
                  Expanding from South Asian multilingual learners to USA college &amp; university PDF study workflows.
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3 text-xs sm:text-sm text-slate-700">
                <div className="flex items-center gap-2 text-amber-700 font-bold">
                  <TrendingUp className="w-4 h-4" />
                  <span>Current Foundation</span>
                </div>
                <ul className="space-y-2 list-disc list-inside text-slate-700">
                  <li>Live Android application (`com.ss.aistudyguruapp`) on Google Play Store</li>
                  <li>Full-stack web PWA and AI inference backend in active production</li>
                  <li>Monetization & institutional licensing roadmap under founder oversight</li>
                  <li>Bootstrapped with zero external institutional debt</li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-7">
              <CompanyEnquiryForm
                defaultCategory="investor"
                lockCategory
                title="Investor Relations Enquiry"
                subtitle="Angel investors, EdTech incubators, and strategic capital partners can reach founder Shahid Ahmad Sheikh directly here."
                submitLabel="Submit Investor Enquiry"
              />
            </div>
          </div>
        )}

        {/* ==================== 9. CAREERS ==================== */}
        {page === "careers" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Careers & Talent Network</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                  Build the Future of Multilingual EdTech
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  S.S AI Study Guru is currently founder-led and preparing operational capacity for future engineering, curriculum, and growth contributors.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-950 flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-600" />
                    <span>Talent Network Status</span>
                  </span>
                  <span className={content.careersOpen ? "text-emerald-700 font-bold" : "text-slate-500 font-bold"}>
                    {content.careersOpen ? "Accepting Enquiries" : "Currently Paused"}
                  </span>
                </div>
                <p className="text-slate-600 text-xs leading-relaxed">
                  Areas of future interest: TypeScript / React / Android engineering, AI prompt & evaluation engineering, Urdu/Kashmiri/Hindi academic review, and student community outreach.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <CompanyEnquiryForm
                defaultCategory="career"
                lockCategory
                title="Express Collaboration or Career Interest"
                subtitle="Share your background, portfolio link, or academic expertise with our founder."
                submitLabel="Submit Profile & Interest"
              />
            </div>
          </div>
        )}

        {/* ==================== 10. CONTACT US ==================== */}
        {page === "contact" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Contact Us</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-950">
                  Get in Touch With Our Team
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Whether you are an educator, developer, investor, partner, or student needing support, send us a message using the official form or email directly.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4 text-xs sm:text-sm">
                <div>
                  <p className="text-slate-500 text-xs">Official Founder & Support Email</p>
                  <a
                    href={`mailto:${content.supportEmail}`}
                    className="text-amber-700 font-bold text-base hover:underline"
                  >
                    {content.supportEmail}
                  </a>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Leadership</p>
                  <p className="text-slate-950 font-semibold">Shahid Ahmad Sheikh · Founder</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Android Application ID</p>
                  <p className="text-slate-800 font-mono text-xs">com.ss.aistudyguruapp</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <CompanyEnquiryForm
                defaultCategory="contact"
                title="Direct Contact & Customer Support"
                subtitle="Select the relevant department so your message is routed and tracked properly."
              />
            </div>
          </div>
        )}

        {/* ==================== 11. PRIVACY POLICY ==================== */}
        {page === "privacy" && (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Legal & Compliance</p>
              <h1 className="font-serif text-3xl font-bold text-slate-950">Privacy Policy</h1>
              <p className="text-xs text-slate-600">
                S.S AI Study Guru · Founder: Shahid Ahmad Sheikh · Contact: {content.supportEmail}
              </p>
            </div>

            <div className="space-y-4 text-sm text-slate-700 leading-relaxed bg-white border border-slate-200 shadow-xs rounded-2xl p-6 sm:p-8">
              <h2 className="text-base font-bold text-slate-950">1. Zero Selling of Personal Data</h2>
              <p>
                S.S AI Study Guru never sells, rents, or trades user personal information, study questions, or business enquiry details with third-party data brokers.
              </p>
              <h2 className="text-base font-bold text-slate-950">2. Study App Authentication & Deletion</h2>
              <p>
                When users register or sign in via Firebase Authentication, we store only essential account profile fields (Name, Email, User ID) and user-saved bookmarks. Users can permanently delete their account and associated Firestore profile directly inside the app via Account Settings.
              </p>
              <h2 className="text-base font-bold text-slate-950">3. Corporate Enquiry Submissions</h2>
              <p>
                Details submitted through Contact, Partnership, Investor, or Career forms are stored in isolated Firestore collections accessible strictly to verified company administrators for responding to your request.
              </p>
              <h2 className="text-base font-bold text-slate-950">4. Non-Government Independence</h2>
              <p>
                S.S AI Study Guru is a private, independent Education Technology initiative and is not affiliated with any government agency, examination board, or court.
              </p>
              <div className="pt-2">
                <a
                  href={PRIVACY_POLICY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                >
                  <span>Open Full Official Privacy Policy</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 12. TERMS AND CONDITIONS ==================== */}
        {page === "terms" && (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Legal & Compliance</p>
              <h1 className="font-serif text-3xl font-bold text-slate-950">Terms and Conditions</h1>
              <p className="text-xs text-slate-600">
                Governing the S.S AI Study Guru corporate website and software services
              </p>
            </div>

            <div className="space-y-4 text-sm text-slate-700 leading-relaxed bg-white border border-slate-200 shadow-xs rounded-2xl p-6 sm:p-8">
              <h2 className="text-base font-bold text-slate-950">1. Acceptance of Terms</h2>
              <p>
                By accessing the S.S AI Study Guru corporate website or software applications, you agree to use these digital services lawfully and respectfully.
              </p>
              <h2 className="text-base font-bold text-slate-950">2. Educational & Reference Purpose</h2>
              <p>
                AI-generated explanations, study notes, and sample legal/administrative draft formats are provided strictly for educational guidance and personal drafting assistance, not as certified legal representation or guaranteed exam outcomes.
              </p>
              <h2 className="text-base font-bold text-slate-950">3. Intellectual Property</h2>
              <p>
                All S.S AI Study Guru branding, software design, and original content belong to S.S AI Study Guru and founder Shahid Ahmad Sheikh. Third-party curriculum names are referenced strictly for informational routing.
              </p>
              <h2 className="text-base font-bold text-slate-950">4. Enquiries & Partnerships</h2>
              <p>
                Submitting a partnership, career, or investor enquiry does not constitute a binding contract until formally agreed in writing by authorized company leadership.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Corporate Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-950">S.S AI Study Guru</h3>
            <p className="text-slate-600 leading-relaxed">
              Empowering Education Through Artificial Intelligence. Founded by Shahid Ahmad Sheikh.
            </p>
            <p className="text-amber-700 font-semibold">{content.supportEmail}</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-950 uppercase tracking-wider text-[11px]">Company</h4>
            <div className="flex flex-col items-start gap-1.5 text-slate-600">
              <button type="button" onClick={() => navigateTo("about")} className="hover:text-amber-700 cursor-pointer">About Company</button>
              <button type="button" onClick={() => navigateTo("founder")} className="hover:text-amber-700 cursor-pointer">Founder Profile</button>
              <button type="button" onClick={() => navigateTo("products")} className="hover:text-amber-700 cursor-pointer">Our Products</button>
              <button type="button" onClick={() => navigateTo("solutions")} className="hover:text-amber-700 cursor-pointer">AI Solutions</button>
              <button type="button" onClick={() => navigateTo("technology")} className="hover:text-amber-700 cursor-pointer">Technology</button>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-950 uppercase tracking-wider text-[11px]">Growth & Legal</h4>
            <div className="flex flex-col items-start gap-1.5 text-slate-600">
              <button type="button" onClick={() => navigateTo("partnerships")} className="hover:text-amber-700 cursor-pointer">Partnerships</button>
              <button type="button" onClick={() => navigateTo("investors")} className="hover:text-amber-700 cursor-pointer">Investor Relations</button>
              <button type="button" onClick={() => navigateTo("careers")} className="hover:text-amber-700 cursor-pointer">Careers</button>
              <button type="button" onClick={() => navigateTo("contact")} className="hover:text-amber-700 cursor-pointer">Contact Us</button>
              <a
                href={PRIVACY_POLICY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-amber-700 cursor-pointer inline-flex items-center gap-1"
              >
                <span>Privacy Policy</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button type="button" onClick={() => navigateTo("terms")} className="hover:text-amber-700 cursor-pointer">Terms & Conditions</button>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-bold text-slate-950 uppercase tracking-wider text-[11px]">Platform Access</h4>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenStudyApp}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-left flex items-center justify-between cursor-pointer"
              >
                <span>Open Study Guru App</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-800 font-semibold flex items-center justify-between"
              >
                <span>Google Play Store</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-700" />
              </a>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-amber-700 font-semibold flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Portal</span>
                </span>
                <FileText className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 py-4 px-4 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} S.S AI Study Guru · Founded by Shahid Ahmad Sheikh. All Rights Reserved.
        </div>
      </footer>

      {/* Continuous Bottom Banner Ad across all Company & Partnerships pages */}
      <AdBanner className="pt-2" />
    </div>
  );
};

export default CompanyWebsite;
