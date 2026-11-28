import React, { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  LogOut,
  ArrowLeft,
  Inbox,
  BarChart3,
  Package,
  Megaphone,
  FileEdit,
  Users,
  History,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
} from "lucide-react";
import { User as FirebaseUser } from "firebase/auth";
import {
  auth,
  loginWithEmail,
  loginWithGoogle,
  logoutUser,
  onAuthUpdate,
} from "../../services/firebaseService";
import {
  FOUNDER_ADMIN_EMAIL,
  CompanyEnquiry,
  CompanyProduct,
  CompanyAnnouncement,
  CompanyContent,
  AdminAuditLog,
  AdminRole,
  EnquiryStatus,
  DEFAULT_COMPANY_CONTENT,
  DEFAULT_PRODUCTS,
  checkIsCompanyAdmin,
  fetchAllEnquiries,
  updateEnquiryStatus,
  deleteEnquiry,
  fetchPublicProducts,
  saveCompanyProduct,
  deleteCompanyProduct,
  fetchAllAnnouncements,
  createAnnouncement,
  toggleAnnouncementPublished,
  deleteAnnouncement,
  fetchPublicCompanyContent,
  saveCompanyContent,
  fetchAdminAuditLogs,
  fetchAdminRoles,
  saveAdminRole,
  removeAdminRole,
} from "../../services/companyService";

interface CompanyAdminDashboardProps {
  onBackToWebsite: () => void;
}

type AdminTab =
  | "analytics"
  | "enquiries"
  | "products"
  | "announcements"
  | "content"
  | "roles"
  | "audit";

export const CompanyAdminDashboard: React.FC<CompanyAdminDashboardProps> = ({
  onBackToWebsite,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<string | null>(null);

  // Login Form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>("analytics");
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [enquiries, setEnquiries] = useState<CompanyEnquiry[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedEnquiry, setSelectedEnquiry] = useState<CompanyEnquiry | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<EnquiryStatus>("new");

  const [products, setProducts] = useState<CompanyProduct[]>([]);
  const [prodName, setProdName] = useState("");
  const [prodTagline, setProdTagline] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodCategory, setProdCategory] = useState("EdTech App");
  const [prodStatus, setProdStatus] = useState<"live" | "beta" | "roadmap">("roadmap");
  const [prodVersion, setProdVersion] = useState("v1.0");
  const [prodUrl, setProdUrl] = useState("");

  const [announcements, setAnnouncements] = useState<CompanyAnnouncement[]>([]);
  const [annTitle, setAnnTitle] = useState("");
  const [annSummary, setAnnSummary] = useState("");
  const [annType, setAnnType] = useState<CompanyAnnouncement["type"]>("announcement");
  const [annPublished, setAnnPublished] = useState(true);

  const [contentForm, setContentForm] = useState<CompanyContent>(DEFAULT_COMPANY_CONTENT);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [roleUid, setRoleUid] = useState("");
  const [roleEmail, setRoleEmail] = useState("");
  const [roleName, setRoleName] = useState("");
  const [roleType, setRoleType] = useState<AdminRole["role"]>("operations_admin");

  useEffect(() => {
    const unsub = onAuthUpdate(async (user) => {
      setFirebaseUser(user);
      if (user) {
        const res = await checkIsCompanyAdmin(user);
        setIsAdmin(res.isAdmin);
        setIsSuperAdmin(res.isSuperAdmin);
        setAdminRole(res.role);
      } else {
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminRole(null);
      }
      setCheckingAuth(false);
    });
    return () => unsub();
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [enqRes, prodRes, annRes, contentRes, logsRes] = await Promise.all([
        fetchAllEnquiries().catch(() => []),
        fetchPublicProducts().catch(() => []),
        fetchAllAnnouncements().catch(() => []),
        fetchPublicCompanyContent().catch(() => DEFAULT_COMPANY_CONTENT),
        fetchAdminAuditLogs().catch(() => []),
      ]);
      setEnquiries(enqRes);
      setProducts(prodRes);
      setAnnouncements(annRes);
      setContentForm(contentRes);
      setAuditLogs(logsRes);

      if (isSuperAdmin) {
        const rolesRes = await fetchAdminRoles().catch(() => []);
        setAdminRoles(rolesRes);
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Failed to load dashboard data." });
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin, isSuperAdmin]);

  useEffect(() => {
    if (isAdmin) {
      loadDashboardData();
    }
  }, [isAdmin, loadDashboardData]);

  const handleAdminEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      setAuthLoading(true);
      await loginWithEmail(email, password);
    } catch (err: any) {
      setAuthError(err?.message || "Invalid login credentials.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setAuthError(null);
    try {
      setAuthLoading(true);
      await loginWithGoogle();
    } catch (err: any) {
      setAuthError(err?.message || "Google Sign-In failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveEnquiryUpdate = async () => {
    if (!selectedEnquiry) return;
    try {
      await updateEnquiryStatus(selectedEnquiry.enquiryId, statusDraft, noteDraft);
      setFeedback({ type: "ok", text: "Enquiry updated and logged." });
      setSelectedEnquiry(null);
      await loadDashboardData();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Could not update enquiry." });
    }
  };

  const handleDeleteEnquiry = async (enquiryId: string) => {
    try {
      await deleteEnquiry(enquiryId);
      if (selectedEnquiry?.enquiryId === enquiryId) setSelectedEnquiry(null);
      setFeedback({ type: "ok", text: "Enquiry removed." });
      await loadDashboardData();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Could not delete enquiry." });
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    try {
      await saveCompanyProduct({
        productId: prodName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        name: prodName,
        tagline: prodTagline || "AI Education Solution",
        description: prodDesc || "Part of the S.S AI Study Guru ecosystem.",
        category: prodCategory,
        status: prodStatus,
        version: prodVersion,
        playStoreUrl: prodUrl,
      });
      setProdName("");
      setProdTagline("");
      setProdDesc("");
      setProdUrl("");
      setFeedback({ type: "ok", text: "Product entry saved to Firestore." });
      await loadDashboardData();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Could not save product." });
    }
  };

  const handleSeedDefaultProducts = async () => {
    try {
      for (const p of DEFAULT_PRODUCTS) {
        await saveCompanyProduct(p);
      }
      setFeedback({ type: "ok", text: "Default products synced to Firestore." });
      await loadDashboardData();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Could not seed products." });
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 3 || annSummary.trim().length < 5) {
      setFeedback({ type: "err", text: "Please enter a valid title and summary." });
      return;
    }
    try {
      await createAnnouncement({
        title: annTitle,
        summary: annSummary,
        type: annType,
        published: annPublished,
      });
      setAnnTitle("");
      setAnnSummary("");
      setFeedback({ type: "ok", text: "Announcement created and logged." });
      await loadDashboardData();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Failed to create announcement." });
    }
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveCompanyContent({
        docId: "main",
        heroHeadline: contentForm.heroHeadline,
        heroSubheadline: contentForm.heroSubheadline,
        missionStatement: contentForm.missionStatement,
        visionStatement: contentForm.visionStatement,
        supportEmail: contentForm.supportEmail,
        careersOpen: contentForm.careersOpen,
      });
      setFeedback({ type: "ok", text: "Website content saved live." });
      await loadDashboardData();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Could not update website content." });
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveAdminRole({
        uid: roleUid,
        email: roleEmail,
        displayName: roleName || "Operations Admin",
        role: roleType,
        active: true,
      });
      setRoleUid("");
      setRoleEmail("");
      setRoleName("");
      setFeedback({ type: "ok", text: "Admin role permissions updated." });
      await loadDashboardData();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Could not assign admin role." });
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Verifying Administrator Authorization...</p>
      </div>
    );
  }

  // Gate 1 & 2: Must be signed in & verified admin
  if (!firebaseUser || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex flex-col justify-center items-center px-4 py-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="text-xs font-semibold text-slate-600 hover:text-amber-700 flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Company Site</span>
            </button>
            <span className="text-xs font-bold text-amber-700">Admin Portal</span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-950">Company Admin Login</h1>
              <p className="text-xs text-slate-600">Restricted to authorized S.S AI Study Guru admins</p>
            </div>
          </div>

          {firebaseUser && !isAdmin && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 space-y-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-red-800">Access Denied</p>
                  <p className="text-red-700 mt-1 leading-relaxed">
                    Signed in as <strong>{firebaseUser.email}</strong>
                    {!firebaseUser.emailVerified ? " (Email not verified)" : ""}. Only verified founder/authorized admin accounts ({FOUNDER_ADMIN_EMAIL}) can access the Company Admin Dashboard.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => logoutUser()}
                className="w-full min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
              >
                Sign Out & Switch Account
              </button>
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {!firebaseUser && (
            <div className="space-y-4">
              <form onSubmit={handleAdminEmailLogin} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Admin Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={FOUNDER_ADMIN_EMAIL}
                      className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-amber-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full min-h-[46px] pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-amber-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {authLoading ? "Verifying..." : "Sign In as Admin"}
                </button>
              </form>

              <div className="relative py-1 flex items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="px-3 text-[11px] text-slate-500">or</span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <button
                type="button"
                onClick={handleAdminGoogleLogin}
                disabled={authLoading}
                className="w-full min-h-[46px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                Continue with Verified Google Account
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Filtered Enquiries
  const filteredEnquiries = enquiries.filter((item) => {
    const matchCat = categoryFilter === "all" || item.category === categoryFilter;
    const matchStatus = statusFilter === "all" || item.status === statusFilter;
    return matchCat && matchStatus;
  });

  const analyticsStats = {
    totalEnquiries: enquiries.length,
    newEnquiries: enquiries.filter((e) => e.status === "new").length,
    investors: enquiries.filter((e) => e.category === "investor").length,
    partnerships: enquiries.filter((e) =>
      ["institution", "software", "marketing", "business"].includes(e.category)
    ).length,
    careers: enquiries.filter((e) => e.category === "career").length,
    liveProducts: products.filter((p) => p.status === "live").length,
    publishedUpdates: announcements.filter((a) => a.published).length,
  };

  const tabs: { id: AdminTab; label: string; icon: any }[] = [
    { id: "analytics", label: "Overview", icon: BarChart3 },
    { id: "enquiries", label: `Enquiries (${enquiries.length})`, icon: Inbox },
    { id: "products", label: "Products", icon: Package },
    { id: "announcements", label: "Operations & Updates", icon: Megaphone },
    { id: "content", label: "Site Content", icon: FileEdit },
    ...(isSuperAdmin ? [{ id: "roles" as AdminTab, label: "Admin Roles", icon: Users }] : []),
    { id: "audit", label: "Audit Logs", icon: History },
  ];

  return (
    <div className="min-h-screen bg-[#fcfaf7] text-slate-900 flex flex-col">
      {/* Admin Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Website</span>
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-950 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-600" />
                <span>S.S AI Study Guru · Company Admin</span>
              </h1>
              <p className="text-[11px] text-slate-500">
                {firebaseUser.email} · Role: <strong className="text-amber-700">{adminRole}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDashboardData}
              disabled={loadingData}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await logoutUser();
                onBackToWebsite();
              }}
              className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Secure Logout</span>
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-2.5 flex items-center gap-2 overflow-x-auto custom-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? "bg-amber-500 text-slate-950 shadow-2xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              feedback.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <span className="flex items-center gap-2">
              {feedback.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600" />
              )}
              {feedback.text}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: ANALYTICS & OVERVIEW */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Total Enquiries", val: analyticsStats.totalEnquiries, sub: `${analyticsStats.newEnquiries} awaiting review` },
                { label: "Partnership Requests", val: analyticsStats.partnerships, sub: "Schools, software & marketing" },
                { label: "Investor Enquiries", val: analyticsStats.investors, sub: "Investor relations inbox" },
                { label: "Published Updates", val: analyticsStats.publishedUpdates, sub: `${analyticsStats.liveProducts} live products` },
              ].map((stat) => (
                <div key={stat.label} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
                  <p className="text-xs font-semibold text-slate-600">{stat.label}</p>
                  <p className="text-3xl font-extrabold text-amber-600">{stat.val}</p>
                  <p className="text-[11px] text-slate-500">{stat.sub}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
                <h2 className="text-sm font-bold text-slate-950">Company Operations Status</h2>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-center justify-between py-2 border-b border-slate-200">
                    <span>Founder & Leadership</span>
                    <span className="text-amber-700 font-semibold">Shahid Ahmad Sheikh</span>
                  </li>
                  <li className="flex items-center justify-between py-2 border-b border-slate-200">
                    <span>Customer Support Desk</span>
                    <span className="text-emerald-700 font-semibold">{contentForm.supportEmail}</span>
                  </li>
                  <li className="flex items-center justify-between py-2 border-b border-slate-200">
                    <span>Careers / Talent Portal</span>
                    <span className={contentForm.careersOpen ? "text-emerald-700 font-semibold" : "text-slate-500"}>
                      {contentForm.careersOpen ? "Open for Enquiries" : "Paused"}
                    </span>
                  </li>
                  <li className="flex items-center justify-between py-2">
                    <span>Android App Isolation</span>
                    <span className="text-emerald-700 font-semibold">Protected & Separate</span>
                  </li>
                </ul>
              </div>

              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
                <h2 className="text-sm font-bold text-slate-950">Recent Audit Activity</h2>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">No administrative actions logged yet.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {auditLogs.slice(0, 6).map((log) => (
                      <div key={log.logId} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <div className="flex items-center justify-between text-amber-700 font-semibold">
                          <span>{log.action}</span>
                          <span className="text-[10px] text-slate-500">{log.createdAt?.slice(0, 16).replace("T", " ")}</span>
                        </div>
                        <p className="text-slate-700 mt-0.5">{log.details}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ENQUIRIES & PARTNERSHIPS */}
        {activeTab === "enquiries" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              >
                <option value="all">All Departments</option>
                <option value="investor">Investor Relations</option>
                <option value="institution">Educational Institutions</option>
                <option value="software">Software Collaborations</option>
                <option value="marketing">Marketing Partnerships</option>
                <option value="business">Business Enquiries</option>
                <option value="career">Careers</option>
                <option value="contact">General Contact</option>
                <option value="support">Support</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              >
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="in_review">In Review</option>
                <option value="approved">Approved</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 space-y-3">
                {filteredEnquiries.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                    No enquiries found matching the selected filters.
                  </div>
                ) : (
                  filteredEnquiries.map((enq) => (
                    <div
                      key={enq.enquiryId}
                      onClick={() => {
                        setSelectedEnquiry(enq);
                        setStatusDraft(enq.status);
                        setNoteDraft(enq.adminNote || "");
                      }}
                      className={`p-4 rounded-2xl border transition cursor-pointer space-y-1.5 ${
                        selectedEnquiry?.enquiryId === enq.enquiryId
                          ? "bg-amber-50 border-amber-500"
                          : "bg-white border-slate-200 hover:border-slate-300 shadow-xs"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold uppercase">
                          {enq.category}
                        </span>
                        <span className="text-slate-600">Status: <strong className="text-slate-950">{enq.status}</strong></span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-950">{enq.subject}</h3>
                      <p className="text-xs text-slate-600">
                        {enq.fullName} ({enq.email}) {enq.organization ? `· ${enq.organization}` : ""}
                      </p>
                      <p className="text-xs text-slate-700 line-clamp-2">{enq.message}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-5">
                {selectedEnquiry ? (
                  <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 sticky top-32">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-amber-700 uppercase">{selectedEnquiry.category}</span>
                        <h3 className="text-base font-bold text-slate-950 mt-0.5">{selectedEnquiry.subject}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEnquiry(selectedEnquiry.enquiryId)}
                        className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        title="Delete Enquiry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-xs text-slate-700 space-y-1 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                      <p><strong>From:</strong> {selectedEnquiry.fullName}</p>
                      <p><strong>Email:</strong> {selectedEnquiry.email}</p>
                      {selectedEnquiry.phone && <p><strong>Phone:</strong> {selectedEnquiry.phone}</p>}
                      {selectedEnquiry.organization && <p><strong>Organization:</strong> {selectedEnquiry.organization}</p>}
                      <p className="pt-2 text-slate-800 whitespace-pre-wrap leading-relaxed">{selectedEnquiry.message}</p>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">Update Status</label>
                      <select
                        value={statusDraft}
                        onChange={(e) => setStatusDraft(e.target.value as EnquiryStatus)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
                      >
                        <option value="new">New</option>
                        <option value="in_review">In Review</option>
                        <option value="approved">Approved / Active</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">Internal Admin Notes</label>
                      <textarea
                        rows={3}
                        maxLength={1000}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Notes for follow-up..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveEnquiryUpdate}
                      className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Save Status & Record Audit Log
                    </button>
                  </div>
                ) : (
                  <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                    Select an enquiry from the list to inspect details, update status, or add follow-up notes.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PRODUCTS & ROADMAP */}
        {activeTab === "products" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-950">Company Product Portfolio ({products.length})</h2>
                <button
                  type="button"
                  onClick={handleSeedDefaultProducts}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs text-amber-400 font-semibold cursor-pointer"
                >
                  Sync Default Products
                </button>
              </div>
              {products.map((prod) => (
                <div key={prod.productId} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold uppercase">{prod.status}</span>
                      <span className="text-slate-500">{prod.version} · {prod.category}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-950">{prod.name}</h3>
                    <p className="text-xs text-slate-600">{prod.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCompanyProduct(prod.productId).then(loadDashboardData)}
                    className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateProduct} className="lg:col-span-5 p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5 h-fit">
              <h3 className="text-sm font-bold text-slate-950 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-amber-600" />
                <span>Add / Update Product</span>
              </h3>
              <input
                type="text"
                required
                placeholder="Product Name"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <input
                type="text"
                placeholder="Tagline"
                value={prodTagline}
                onChange={(e) => setProdTagline(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={prodStatus}
                  onChange={(e) => setProdStatus(e.target.value as any)}
                  className="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
                >
                  <option value="live">Live</option>
                  <option value="beta">Beta</option>
                  <option value="roadmap">Roadmap</option>
                </select>
                <input
                  type="text"
                  placeholder="Category"
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Version"
                  value={prodVersion}
                  onChange={(e) => setProdVersion(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
                />
              </div>
              <input
                type="url"
                placeholder="Install / Link URL (optional)"
                value={prodUrl}
                onChange={(e) => setProdUrl(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <textarea
                rows={3}
                placeholder="Product description"
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Save Product Entry
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: ANNOUNCEMENTS & OPERATIONS */}
        {activeTab === "announcements" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-sm font-bold text-slate-950">Company Announcements & Roadmap Updates</h2>
              {announcements.length === 0 ? (
                <p className="text-xs text-slate-500 p-6 rounded-2xl bg-white border border-slate-200">
                  No custom announcements stored in Firestore yet. Add one on the right to publish live updates.
                </p>
              ) : (
                announcements.map((a) => (
                  <div key={a.announcementId} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-700 uppercase">{a.type}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleAnnouncementPublished(a).then(loadDashboardData)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                            a.published ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {a.published ? "Published" : "Draft"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAnnouncement(a.announcementId).then(loadDashboardData)}
                          className="p-1.5 rounded bg-red-50 text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h3 className="text-sm font-bold text-slate-950">{a.title}</h3>
                    <p className="text-xs text-slate-600">{a.summary}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleCreateAnnouncement} className="lg:col-span-5 p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5 h-fit">
              <h3 className="text-sm font-bold text-slate-950">Publish New Update</h3>
              <input
                type="text"
                required
                placeholder="Announcement or Roadmap Title"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <select
                value={annType}
                onChange={(e) => setAnnType(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              >
                <option value="announcement">Company Announcement</option>
                <option value="product_update">Product Update</option>
                <option value="roadmap">Product Roadmap</option>
                <option value="operations">Operations Notice</option>
              </select>
              <textarea
                rows={4}
                required
                placeholder="Summary details..."
                value={annSummary}
                onChange={(e) => setAnnSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={annPublished}
                  onChange={(e) => setAnnPublished(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>Publish immediately to public website</span>
              </label>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Create Update
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: WEBSITE CONTENT */}
        {activeTab === "content" && (
          <form onSubmit={handleSaveContent} className="max-w-2xl p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-950">Corporate Website Content Management</h2>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Hero Headline</label>
              <input
                type="text"
                required
                maxLength={180}
                value={contentForm.heroHeadline}
                onChange={(e) => setContentForm({ ...contentForm, heroHeadline: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Hero Subheadline</label>
              <textarea
                rows={3}
                required
                maxLength={500}
                value={contentForm.heroSubheadline}
                onChange={(e) => setContentForm({ ...contentForm, heroSubheadline: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Company Mission</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={contentForm.missionStatement}
                onChange={(e) => setContentForm({ ...contentForm, missionStatement: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Company Vision</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={contentForm.visionStatement}
                onChange={(e) => setContentForm({ ...contentForm, visionStatement: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Support Email</label>
                <input
                  type="email"
                  maxLength={150}
                  value={contentForm.supportEmail}
                  onChange={(e) => setContentForm({ ...contentForm, supportEmail: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contentForm.careersOpen}
                  onChange={(e) => setContentForm({ ...contentForm, careersOpen: e.target.checked })}
                  className="accent-amber-500 w-4 h-4"
                />
                <span>Accepting Future Talent / Career Enquiries</span>
              </label>
            </div>
            <button
              type="submit"
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Save Website Content
            </button>
          </form>
        )}

        {/* TAB 6: ADMIN ROLES (SUPER ADMIN ONLY) */}
        {activeTab === "roles" && isSuperAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-sm font-bold text-slate-950">Authorized Administrators</h2>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-950">Shahid Ahmad Sheikh (Founder)</p>
                  <p className="text-xs text-slate-600">{FOUNDER_ADMIN_EMAIL} · Root Super Admin</p>
                </div>
                <span className="text-[11px] font-bold text-amber-800">Permanent</span>
              </div>
              {adminRoles.map((r) => (
                <div key={r.uid} className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-950">{r.displayName || r.email}</p>
                    <p className="text-xs text-slate-600">{r.email} · {r.role} · UID: {r.uid}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAdminRole(r.uid).then(loadDashboardData)}
                    className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleSaveRole} className="lg:col-span-5 p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5 h-fit">
              <h3 className="text-sm font-bold text-slate-950">Grant Team Admin Role</h3>
              <input
                type="text"
                required
                placeholder="Firebase User UID"
                value={roleUid}
                onChange={(e) => setRoleUid(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <input
                type="email"
                required
                placeholder="Verified User Email"
                value={roleEmail}
                onChange={(e) => setRoleEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <input
                type="text"
                placeholder="Full Name"
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              />
              <select
                value={roleType}
                onChange={(e) => setRoleType(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900"
              >
                <option value="operations_admin">Operations Admin</option>
                <option value="content_editor">Content Editor</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Assign Role
              </button>
            </form>
          </div>
        )}

        {/* TAB 7: AUDIT LOGS */}
        {activeTab === "audit" && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-950">Immutable Administrative Audit Trail</h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 p-6 rounded-2xl bg-white border border-slate-200">
                No audit log records yet. Every administrative update writes a permanent log entry here.
              </p>
            ) : (
              <div className="space-y-2">
                {auditLogs.map((log) => (
                  <div key={log.logId} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-amber-700">{log.action}</span>{" "}
                      <span className="text-slate-500">on {log.targetCollection}/{log.targetId}</span>
                      <p className="text-slate-800 mt-0.5">{log.details}</p>
                    </div>
                    <div className="text-slate-600 sm:text-right shrink-0">
                      <p>{log.adminEmail}</p>
                      <p className="text-[11px] text-slate-400">{log.createdAt?.slice(0, 19).replace("T", " ")}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default CompanyAdminDashboard;
