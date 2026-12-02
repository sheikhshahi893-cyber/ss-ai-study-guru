import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { User as FirebaseUser } from "firebase/auth";
import {
  db,
  auth,
  OperationType,
  handleFirestoreError,
} from "./firebaseService";

export const FOUNDER_ADMIN_EMAIL = "sheikhshahi893@gmail.com";
export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.ss.aistudyguruapp";
export const FOUNDER_PHOTO_PATH = "/images/company/founder-shahid.jpg";

export type EnquiryCategory =
  | "contact"
  | "investor"
  | "institution"
  | "software"
  | "marketing"
  | "business"
  | "career"
  | "support";

export type EnquiryStatus = "new" | "in_review" | "approved" | "archived";

export interface CompanyEnquiry {
  enquiryId: string;
  category: EnquiryCategory;
  fullName: string;
  email: string;
  organization: string;
  phone: string;
  subject: string;
  message: string;
  status: EnquiryStatus;
  adminNote: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyProduct {
  productId: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  status: "live" | "beta" | "roadmap";
  version: string;
  playStoreUrl: string;
  updatedAt?: string;
}

export interface CompanyAnnouncement {
  announcementId: string;
  title: string;
  summary: string;
  type: "product_update" | "roadmap" | "announcement" | "operations";
  published: boolean;
  createdAt?: string;
  updatedBy: string;
}

export interface CompanyContent {
  docId: string;
  heroHeadline: string;
  heroSubheadline: string;
  missionStatement: string;
  visionStatement: string;
  supportEmail: string;
  careersOpen: boolean;
  updatedAt?: string;
  updatedBy: string;
}

export interface AdminAuditLog {
  logId: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: string;
}

export interface AdminRole {
  uid: string;
  email: string;
  displayName: string;
  role: "super_admin" | "operations_admin" | "content_editor";
  active: boolean;
  createdAt?: string;
}

export const DEFAULT_COMPANY_CONTENT: CompanyContent = {
  docId: "main",
  heroHeadline: "Empowering Education Through Artificial Intelligence",
  heroSubheadline:
    "S.S AI Study Guru is an independent AI Education Technology startup founded by Shahid Ahmad Sheikh, building practical multilingual learning tools for students, educators, and communities.",
  missionStatement:
    "Make textbook-grade AI study assistance, structured notes, homework guidance, and multilingual knowledge accessible on everyday mobile devices.",
  visionStatement:
    "Scale from a single flagship Android study app into a trusted AI Education Technology ecosystem serving learners, institutions, and software partners responsibly.",
  supportEmail: FOUNDER_ADMIN_EMAIL,
  careersOpen: true,
  updatedBy: FOUNDER_ADMIN_EMAIL,
};

export const DEFAULT_PRODUCTS: CompanyProduct[] = [
  {
    productId: "ss-ai-training-arena",
    name: "S.S AI Training Arena (Spoken English, Viva & Interview Coach)",
    tagline: "Live voice & typed practice with honest examiner scoring and multilingual coaching",
    description:
      "Dedicated training portal where students practice Spoken English, College/Board Practical Viva, Govt/JKSSB/UPSC Interviews, and Job HR Interviews — receiving realistic 1–10 scoring, better spoken rewrites, and coaching feedback in Hinglish, Urdu, Hindi, Kashmiri, and English.",
    category: "AI Voice & Career Training",
    status: "live",
    version: "v2.0.1 · Live",
    playStoreUrl: PLAY_STORE_URL,
  },
  {
    productId: "ss-ai-pdf-study-assistant",
    name: "AI PDF Study Assistant (College & University Edition)",
    tagline: "Upload textbooks & lecture notes for page-grounded Q&A, summaries & quizzes",
    description:
      "Built for USA college and university students. Securely upload academic PDFs up to 20 MB, ask syllabus questions with exact page references, generate chapter summaries and revision notes, and test mastery with interactive MCQ quizzes.",
    category: "AI Academic Workspace",
    status: "live",
    version: "v2.0.1 · Live",
    playStoreUrl: PLAY_STORE_URL,
  },
  {
    productId: "ss-ai-study-guru-android",
    name: "S.S AI Study Guru (Android & Web)",
    tagline: "Your AI-Powered Learning Partner",
    description:
      "Flagship educational platform live on Google Play Store featuring AI Study Assistant, AI PDF Study Assistant, Smart Study Notes, Homework Scanner, Math Solver, 5-Minute Exam Cheat Sheets, Flashcards, and Multilingual Learning Support.",
    category: "Flagship EdTech App",
    status: "live",
    version: "v2.0.1",
    playStoreUrl: PLAY_STORE_URL,
  },
  {
    productId: "ss-edtech-institutional-suite",
    name: "S.S Institutional & Coaching Workspace",
    tagline: "AI study tools tailored for universities, schools & coaching centers",
    description:
      "Planned campus collaboration initiative enabling educational institutions to adopt structured AI revision notes, PDF study workflows, and classroom explanations.",
    category: "Institutional Roadmap",
    status: "roadmap",
    version: "Planned",
    playStoreUrl: "",
  },
];

export const DEFAULT_ANNOUNCEMENTS: CompanyAnnouncement[] = [
  {
    announcementId: "launch-ai-pdf-study-assistant-2026",
    title: "AI PDF Study Assistant Launched for College & University Students",
    summary:
      "Upload PDF textbooks and lecture notes for page-referenced AI Q&A, step-by-step simple English explanations, chapter summaries, revision notes, and interactive MCQ practice quizzes.",
    type: "product_update",
    published: true,
    updatedBy: FOUNDER_ADMIN_EMAIL,
  },
  {
    announcementId: "launch-welcome-auth-2026",
    title: "Firebase Account Sync & Welcome Onboarding Live",
    summary:
      "Added secure Welcome onboarding, Email & Password login, Google Sign-In, Guest Access, and in-app Account Deletion compliance to S.S AI Study Guru.",
    type: "product_update",
    published: true,
    updatedBy: FOUNDER_ADMIN_EMAIL,
  },
  {
    announcementId: "company-portal-2026",
    title: "S.S AI Study Guru Corporate & Partnerships Portal Launched",
    summary:
      "Opened official channels for educational institutions, investors, software collaborators, and marketing partners to connect directly with founder Shahid Ahmad Sheikh.",
    type: "announcement",
    published: true,
    updatedBy: FOUNDER_ADMIN_EMAIL,
  },
  {
    announcementId: "roadmap-q1-institutional",
    title: "2027 Product Roadmap: Global Campus & Curriculum Expansion",
    summary:
      "Focused engineering roadmap on deeper university PDF research workflows, exam readiness, offline-resilient study decks, and transparent institutional partnerships.",
    type: "roadmap",
    published: true,
    updatedBy: FOUNDER_ADMIN_EMAIL,
  },
];

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, "x");
  return `${prefix}_${Date.now()}_${rand}`.slice(0, 120);
}

function formatFirestoreTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === "string") {
    return value;
  }
  return new Date().toISOString();
}

function getCurrentAdminIdentity(): { uid: string; email: string } {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Admin authentication required.");
  }
  return {
    uid: user.uid,
    email: (user.email || FOUNDER_ADMIN_EMAIL).slice(0, 150),
  };
}

async function writeAdminAuditLog(
  action: string,
  targetCollection: string,
  targetId: string,
  details: string
): Promise<void> {
  const { uid, email } = getCurrentAdminIdentity();
  const logId = makeSafeId("log");
  const path = `admin_audit_logs/${logId}`;
  try {
    await setDoc(doc(db, "admin_audit_logs", logId), {
      logId,
      adminUid: uid,
      adminEmail: email,
      action: action.slice(0, 100),
      targetCollection: targetCollection.slice(0, 80),
      targetId: targetId.slice(0, 128),
      details: details.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("Audit log write skipped:", err);
  }
}

export async function checkIsCompanyAdmin(
  user: FirebaseUser | null
): Promise<{
  isAdmin: boolean;
  isSuperAdmin: boolean;
  role: AdminRole["role"] | null;
}> {
  if (!user || !user.emailVerified) {
    return { isAdmin: false, isSuperAdmin: false, role: null };
  }

  if (user.email?.toLowerCase() === FOUNDER_ADMIN_EMAIL.toLowerCase()) {
    return { isAdmin: true, isSuperAdmin: true, role: "super_admin" };
  }

  try {
    const snap = await getDoc(doc(db, "admins", user.uid));
    if (snap.exists()) {
      const data = snap.data();
      if (data?.active === true) {
        return {
          isAdmin: true,
          isSuperAdmin: data?.role === "super_admin",
          role: (data?.role as AdminRole["role"]) || "operations_admin",
        };
      }
    }
  } catch {
    return { isAdmin: false, isSuperAdmin: false, role: null };
  }

  return { isAdmin: false, isSuperAdmin: false, role: null };
}

export interface SubmitEnquiryInput {
  category: EnquiryCategory;
  fullName: string;
  email: string;
  organization?: string;
  phone?: string;
  subject: string;
  message: string;
}

export async function submitCompanyEnquiry(
  input: SubmitEnquiryInput
): Promise<string> {
  const fullName = input.fullName.trim().slice(0, 100);
  const email = input.email.trim().slice(0, 150);
  const organization = (input.organization || "").trim().slice(0, 150);
  const phone = (input.phone || "").trim().slice(0, 30);
  const subject = input.subject.trim().slice(0, 200);
  const message = input.message.trim().slice(0, 3000);

  if (fullName.length < 2) {
    throw new Error("Please enter your full name (at least 2 characters).");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please provide a valid email address.");
  }
  if (subject.length < 3) {
    throw new Error("Please enter a short subject (at least 3 characters).");
  }
  if (message.length < 10) {
    throw new Error("Please provide enquiry details (at least 10 characters).");
  }

  const enquiryId = makeSafeId("enq");
  const path = `company_enquiries/${enquiryId}`;

  try {
    await setDoc(doc(db, "company_enquiries", enquiryId), {
      enquiryId,
      category: input.category,
      fullName,
      email,
      organization,
      phone,
      subject,
      message,
      status: "new",
      adminNote: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return enquiryId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchPublicCompanyContent(): Promise<CompanyContent> {
  try {
    const snap = await getDoc(doc(db, "company_content", "main"));
    if (snap.exists()) {
      const data = snap.data();
      return {
        docId: "main",
        heroHeadline: data.heroHeadline || DEFAULT_COMPANY_CONTENT.heroHeadline,
        heroSubheadline: data.heroSubheadline || DEFAULT_COMPANY_CONTENT.heroSubheadline,
        missionStatement: data.missionStatement || DEFAULT_COMPANY_CONTENT.missionStatement,
        visionStatement: data.visionStatement || DEFAULT_COMPANY_CONTENT.visionStatement,
        supportEmail: data.supportEmail || FOUNDER_ADMIN_EMAIL,
        careersOpen: typeof data.careersOpen === "boolean" ? data.careersOpen : true,
        updatedAt: formatFirestoreTimestamp(data.updatedAt),
        updatedBy: data.updatedBy || FOUNDER_ADMIN_EMAIL,
      };
    }
  } catch {
    // Fallback cleanly if collection has not been seeded yet
  }
  return DEFAULT_COMPANY_CONTENT;
}

export async function fetchPublicProducts(): Promise<CompanyProduct[]> {
  try {
    const snap = await getDocs(collection(db, "company_products"));
    if (!snap.empty) {
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          productId: data.productId || d.id,
          name: data.name || "",
          tagline: data.tagline || "",
          description: data.description || "",
          category: data.category || "EdTech",
          status: data.status || "live",
          version: data.version || "v1.0",
          playStoreUrl: data.playStoreUrl || "",
          updatedAt: formatFirestoreTimestamp(data.updatedAt),
        };
      });
    }
  } catch {
    // Return initial verified product data
  }
  return DEFAULT_PRODUCTS;
}

export async function fetchPublishedAnnouncements(): Promise<CompanyAnnouncement[]> {
  try {
    const q = query(
      collection(db, "company_announcements"),
      where("published", "==", true)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs
        .map((d) => {
          const data = d.data();
          return {
            announcementId: data.announcementId || d.id,
            title: data.title || "",
            summary: data.summary || "",
            type: data.type || "announcement",
            published: Boolean(data.published),
            createdAt: formatFirestoreTimestamp(data.createdAt),
            updatedBy: data.updatedBy || FOUNDER_ADMIN_EMAIL,
          };
        })
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    }
  } catch {
    // Return defaults until admin publishes custom updates
  }
  return DEFAULT_ANNOUNCEMENTS;
}

// ============================
// ADMIN OPERATIONS (PROTECTED)
// ============================

export async function fetchAllEnquiries(): Promise<CompanyEnquiry[]> {
  const path = "company_enquiries";
  try {
    const q = query(
      collection(db, "company_enquiries"),
      orderBy("createdAt", "desc"),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        enquiryId: data.enquiryId || d.id,
        category: data.category || "contact",
        fullName: data.fullName || "",
        email: data.email || "",
        organization: data.organization || "",
        phone: data.phone || "",
        subject: data.subject || "",
        message: data.message || "",
        status: data.status || "new",
        adminNote: data.adminNote || "",
        createdAt: formatFirestoreTimestamp(data.createdAt),
        updatedAt: formatFirestoreTimestamp(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateEnquiryStatus(
  enquiryId: string,
  status: EnquiryStatus,
  adminNote: string
): Promise<void> {
  const path = `company_enquiries/${enquiryId}`;
  try {
    await updateDoc(doc(db, "company_enquiries", enquiryId), {
      status,
      adminNote: adminNote.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
    await writeAdminAuditLog(
      "UPDATE_ENQUIRY_STATUS",
      "company_enquiries",
      enquiryId,
      `Set status to ${status}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteEnquiry(enquiryId: string): Promise<void> {
  const path = `company_enquiries/${enquiryId}`;
  try {
    await deleteDoc(doc(db, "company_enquiries", enquiryId));
    await writeAdminAuditLog(
      "DELETE_ENQUIRY",
      "company_enquiries",
      enquiryId,
      "Removed enquiry record"
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCompanyProduct(
  product: Omit<CompanyProduct, "updatedAt">
): Promise<string> {
  const productId = (product.productId || makeSafeId("prod"))
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .slice(0, 120);
  const path = `company_products/${productId}`;
  try {
    await setDoc(doc(db, "company_products", productId), {
      productId,
      name: product.name.trim().slice(0, 120),
      tagline: product.tagline.trim().slice(0, 200),
      description: product.description.trim().slice(0, 2000),
      category: product.category.trim().slice(0, 60),
      status: product.status,
      version: product.version.trim().slice(0, 30),
      playStoreUrl: product.playStoreUrl.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    await writeAdminAuditLog(
      "SAVE_PRODUCT",
      "company_products",
      productId,
      `Saved product ${product.name.slice(0, 80)}`
    );
    return productId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCompanyProduct(productId: string): Promise<void> {
  const path = `company_products/${productId}`;
  try {
    await deleteDoc(doc(db, "company_products", productId));
    await writeAdminAuditLog(
      "DELETE_PRODUCT",
      "company_products",
      productId,
      "Deleted product entry"
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAllAnnouncements(): Promise<CompanyAnnouncement[]> {
  const path = "company_announcements";
  try {
    const q = query(
      collection(db, "company_announcements"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        announcementId: data.announcementId || d.id,
        title: data.title || "",
        summary: data.summary || "",
        type: data.type || "announcement",
        published: Boolean(data.published),
        createdAt: formatFirestoreTimestamp(data.createdAt),
        updatedBy: data.updatedBy || FOUNDER_ADMIN_EMAIL,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAnnouncement(input: {
  title: string;
  summary: string;
  type: CompanyAnnouncement["type"];
  published: boolean;
}): Promise<string> {
  const { email } = getCurrentAdminIdentity();
  const announcementId = makeSafeId("ann");
  const path = `company_announcements/${announcementId}`;
  try {
    await setDoc(doc(db, "company_announcements", announcementId), {
      announcementId,
      title: input.title.trim().slice(0, 180),
      summary: input.summary.trim().slice(0, 1500),
      type: input.type,
      published: Boolean(input.published),
      createdAt: serverTimestamp(),
      updatedBy: email,
    });
    await writeAdminAuditLog(
      "CREATE_ANNOUNCEMENT",
      "company_announcements",
      announcementId,
      `Published=${input.published}: ${input.title.slice(0, 80)}`
    );
    return announcementId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleAnnouncementPublished(
  announcement: CompanyAnnouncement
): Promise<void> {
  const { email } = getCurrentAdminIdentity();
  const path = `company_announcements/${announcement.announcementId}`;
  const nextState = !announcement.published;
  try {
    await updateDoc(doc(db, "company_announcements", announcement.announcementId), {
      published: nextState,
      updatedBy: email,
    });
    await writeAdminAuditLog(
      "TOGGLE_ANNOUNCEMENT",
      "company_announcements",
      announcement.announcementId,
      `Set published=${nextState}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAnnouncement(announcementId: string): Promise<void> {
  const path = `company_announcements/${announcementId}`;
  try {
    await deleteDoc(doc(db, "company_announcements", announcementId));
    await writeAdminAuditLog(
      "DELETE_ANNOUNCEMENT",
      "company_announcements",
      announcementId,
      "Removed announcement"
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCompanyContent(
  content: Omit<CompanyContent, "updatedAt" | "updatedBy">
): Promise<void> {
  const { email } = getCurrentAdminIdentity();
  const path = "company_content/main";
  try {
    await setDoc(doc(db, "company_content", "main"), {
      docId: "main",
      heroHeadline: content.heroHeadline.trim().slice(0, 180),
      heroSubheadline: content.heroSubheadline.trim().slice(0, 500),
      missionStatement: content.missionStatement.trim().slice(0, 1000),
      visionStatement: content.visionStatement.trim().slice(0, 1000),
      supportEmail: content.supportEmail.trim().slice(0, 150),
      careersOpen: Boolean(content.careersOpen),
      updatedAt: serverTimestamp(),
      updatedBy: email,
    });
    await writeAdminAuditLog(
      "UPDATE_WEBSITE_CONTENT",
      "company_content",
      "main",
      "Updated corporate website content"
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchAdminAuditLogs(): Promise<AdminAuditLog[]> {
  const path = "admin_audit_logs";
  try {
    const q = query(
      collection(db, "admin_audit_logs"),
      orderBy("createdAt", "desc"),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        logId: data.logId || d.id,
        adminUid: data.adminUid || "",
        adminEmail: data.adminEmail || "",
        action: data.action || "",
        targetCollection: data.targetCollection || "",
        targetId: data.targetId || "",
        details: data.details || "",
        createdAt: formatFirestoreTimestamp(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAdminRoles(): Promise<AdminRole[]> {
  const path = "admins";
  try {
    const snap = await getDocs(collection(db, "admins"));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid || d.id,
        email: data.email || "",
        displayName: data.displayName || "",
        role: data.role || "operations_admin",
        active: Boolean(data.active),
        createdAt: formatFirestoreTimestamp(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAdminRole(input: {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole["role"];
  active: boolean;
}): Promise<void> {
  const cleanUid = input.uid.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
  if (!cleanUid) {
    throw new Error("Please enter a valid Firebase User UID.");
  }
  const path = `admins/${cleanUid}`;
  try {
    const existingSnap = await getDoc(doc(db, "admins", cleanUid));
    await setDoc(doc(db, "admins", cleanUid), {
      uid: cleanUid,
      email: input.email.trim().slice(0, 150),
      displayName: input.displayName.trim().slice(0, 100),
      role: input.role,
      active: Boolean(input.active),
      createdAt: existingSnap.exists()
        ? existingSnap.data().createdAt
        : serverTimestamp(),
    });
    await writeAdminAuditLog(
      "SAVE_ADMIN_ROLE",
      "admins",
      cleanUid,
      `Role=${input.role}, Active=${input.active} for ${input.email}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeAdminRole(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, "admins", uid));
    await writeAdminAuditLog(
      "REMOVE_ADMIN_ROLE",
      "admins",
      uid,
      "Revoked administrator permissions"
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
