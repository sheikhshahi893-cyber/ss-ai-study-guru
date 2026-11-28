import React, { useState } from "react";
import { Send, CheckCircle2, AlertCircle, Building2, Mail, Phone, User, FileText } from "lucide-react";
import { EnquiryCategory, submitCompanyEnquiry } from "../../services/companyService";

interface CompanyEnquiryFormProps {
  defaultCategory?: EnquiryCategory;
  lockCategory?: boolean;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
}

const CATEGORY_OPTIONS: { value: EnquiryCategory; label: string }[] = [
  { value: "contact", label: "General Contact" },
  { value: "investor", label: "Investor Relations" },
  { value: "institution", label: "Educational Institution Partnership" },
  { value: "software", label: "Software Development Collaboration" },
  { value: "marketing", label: "Marketing Partnership" },
  { value: "business", label: "Strategic Business Enquiry" },
  { value: "career", label: "Careers & Talent Network" },
  { value: "support", label: "Customer & App Support" },
];

export const CompanyEnquiryForm: React.FC<CompanyEnquiryFormProps> = ({
  defaultCategory = "contact",
  lockCategory = false,
  title = "Send an Official Enquiry",
  subtitle = "All enquiries are validated and stored securely for direct review by Shahid Ahmad Sheikh and authorized administrators.",
  submitLabel = "Submit Official Enquiry",
}) => {
  const [category, setCategory] = useState<EnquiryCategory>(defaultCategory);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setReferenceId(null);

    try {
      setSubmitting(true);
      const id = await submitCompanyEnquiry({
        category,
        fullName,
        email,
        organization,
        phone,
        subject,
        message,
      });
      setReferenceId(id);
      setFullName("");
      setEmail("");
      setOrganization("");
      setPhone("");
      setSubject("");
      setMessage("");
    } catch (err: any) {
      setError(err?.message || "Unable to submit your enquiry right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-lg shadow-slate-200/50 space-y-5">
      <div className="space-y-1.5">
        <h3 className="font-serif text-xl sm:text-2xl font-semibold text-slate-950">{title}</h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{subtitle}</p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {referenceId && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1"
        >
          <div className="flex items-center gap-2 font-bold text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Enquiry Received Securely</span>
          </div>
          <p className="text-emerald-700 leading-relaxed">
            Thank you for contacting S.S AI Study Guru. Your reference ID is{" "}
            <code className="text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded font-mono">{referenceId}</code>.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {!lockCategory && (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Enquiry Department
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as EnquiryCategory)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-amber-500 focus:bg-white"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Full Name *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Email Address *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                maxLength={150}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.com"
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Organization / Institution (Optional)
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={150}
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="School, company, or fund"
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Phone / WhatsApp (Optional)
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Subject *
          </label>
          <div className="relative">
            <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your proposal or enquiry"
              className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Detailed Message *
          </label>
          <textarea
            required
            rows={4}
            maxLength={3000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your goals, partnership scope, timeline, or support question..."
            className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white resize-y"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          <span>{submitting ? "Submitting Securely..." : submitLabel}</span>
        </button>
      </form>
    </div>
  );
};

export default CompanyEnquiryForm;
