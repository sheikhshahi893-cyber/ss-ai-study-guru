import React, { useState } from "react";
import {
  X,
  LogOut,
  Trash2,
  User,
  Mail,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Lock,
} from "lucide-react";
import { UserProfile, deleteUserAccount, logoutUser } from "../services/firebaseService";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  onLoggedOut: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  user,
  onLoggedOut,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [needPasswordConfirm, setNeedPasswordConfirm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const isPasswordUser = user.providerId === "password";

  const handleClose = () => {
    setConfirmDelete(false);
    setNeedPasswordConfirm(false);
    setCurrentPassword("");
    setError(null);
    onClose();
  };

  const handleSignOut = async () => {
    try {
      setLoading(true);
      setError(null);
      await logoutUser();
      handleClose();
      onLoggedOut();
    } catch (err: any) {
      setError(err?.message || "Failed to sign out. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (needPasswordConfirm && !currentPassword) {
      setError("Please enter your current password to confirm account deletion.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await deleteUserAccount(needPasswordConfirm ? currentPassword : undefined);
      handleClose();
      onLoggedOut();
    } catch (err: any) {
      if (err?.message === "REQUIRES_RECENT_LOGIN") {
        setNeedPasswordConfirm(true);
        setError("For your security, please enter your password to confirm deleting this account.");
      } else {
        setError(err?.message || "Could not delete account right now.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl text-slate-900 space-y-5">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close account dialog"
          className="absolute top-4 right-4 min-w-[36px] min-h-[36px] rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* User Profile Header */}
        <div className="flex items-center gap-3.5 border-b border-slate-200 pb-4">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || "Profile"}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-2xl object-cover border border-amber-300 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <User className="w-6 h-6" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-bold text-base text-slate-950 truncate">
              {user.displayName || "Scholar Student"}
            </h3>
            <p className="text-xs text-slate-600 flex items-center gap-1.5 truncate mt-0.5">
              <Mail className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">{user.email || "Authenticated Account"}</span>
            </p>
          </div>
        </div>

        {/* Account Status */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 text-emerald-700 font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Firebase Verified Session</span>
          </span>
          <span className="text-slate-600 font-medium">
            {isPasswordUser ? "Email & Password" : "Google Sign-In"}
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Primary Actions */}
        {!confirmDelete ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-4 h-4 text-amber-400" />
              <span>{loading ? "Signing Out..." : "Logout"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmDelete(true);
                setError(null);
              }}
              disabled={loading}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs border border-red-200 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Account & Personal Data</span>
            </button>
          </div>
        ) : (
          /* Two-Step Account Deletion Confirmation */
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-red-800">
                  Permanently Delete Account?
                </p>
                <p className="text-red-700 leading-relaxed">
                  This permanently deletes your S.S AI Study Guru account, Firestore profile, and saved cloud bookmarks. This action cannot be undone.
                </p>
              </div>
            </div>

            {needPasswordConfirm && isPasswordUser && (
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password to confirm"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-white border border-red-300 text-slate-900 text-xs focus:outline-none focus:border-red-500"
                />
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  setNeedPasswordConfirm(false);
                  setCurrentPassword("");
                  setError(null);
                }}
                disabled={loading}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={loading}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {loading ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>

            <p className="text-[11px] text-slate-600 text-center">
              Need help? Email{" "}
              <a
                href="mailto:sheikhshahi893@gmail.com"
                className="text-amber-700 font-semibold hover:underline"
              >
                sheikhshahi893@gmail.com
              </a>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AccountModal;
