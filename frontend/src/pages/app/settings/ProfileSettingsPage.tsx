import { Calendar, Mail, Pencil, Trash2, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { userService } from "@/services/userService";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [jobTitle, setJobTitle] = useState(user?.job_title || "");

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="nexora-glass rounded-[22px] p-8">
        <GlobalLoader mode="section" message="Loading profile..." />
      </div>
    );
  }

  const startEdit = () => {
    setFullName(user.full_name);
    setJobTitle(user.job_title || "");
    setMessage(null);
    setError(null);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setFullName(user.full_name);
    setJobTitle(user.job_title || "");
    setError(null);
    setIsEditing(false);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError("Display name must be at least 2 characters.");
      return;
    }

    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      await userService.updateProfile({
        full_name: trimmed,
        job_title: jobTitle.trim(),
      });
      await refreshUser();
      setIsEditing(false);
      setMessage("Profile updated successfully.");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Unable to update profile.";
      setError(detail);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setMessage(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please select a PNG, JPEG, or WEBP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError("Profile image must be 2 MB or smaller.");
      return;
    }

    setIsUploadingAvatar(true);
    try {
      await userService.uploadAvatar(file);
      await refreshUser();
      setMessage("Profile photo updated.");
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Failed to upload profile photo.";
      setError(detail);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setError(null);
    setMessage(null);
    setIsUploadingAvatar(true);
    try {
      await userService.deleteAvatar();
      await refreshUser();
      setMessage("Profile photo removed.");
    } catch {
      setError("Failed to remove profile photo.");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="nexora-glass rounded-[22px] p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Profile Information
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Update your display name, role title, and profile photo shown across workspaces.
            </p>
          </div>
          {!isEditing && (
            <button
              type="button"
              onClick={startEdit}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 text-sm font-medium text-white hover:bg-white/[0.06] transition-colors"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </button>
          )}
        </div>

        {message && (
          <div className="mt-4 rounded-lg border border-[#0f766e]/25 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-lg border border-[#991b1b]/25 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-5">
          <UserAvatar
            fullName={user.full_name}
            avatarFilename={user.avatar_filename}
            sizeClass="h-16 w-16"
            textClass="text-lg"
          />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d645e] disabled:opacity-60 transition-colors"
              >
                {isUploadingAvatar ? (
                  <GlobalLoader mode="inline" size="sm" color="#042F1E" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {user.avatar_filename ? "Change Photo" : "Upload Photo"}
              </button>
              {user.avatar_filename && (
                <button
                  type="button"
                  disabled={isUploadingAvatar}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-400 hover:bg-rose-500/15 hover:text-rose-200 hover:border-rose-400/30 disabled:opacity-60 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400">
              PNG, JPEG, or WEBP up to 2 MB.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-full-name"
                className="block text-sm font-medium text-slate-200"
              >
                Display Name
              </label>
              <input
                id="profile-full-name"
                type="text"
                value={isEditing ? fullName : user.full_name}
                onChange={(e) => setFullName(e.target.value)}
                disabled={!isEditing}
                required
                minLength={2}
                maxLength={120}
                className="mt-1.5 w-full rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none disabled:bg-white/[0.055] disabled:text-slate-300"
              />
            </div>

            <div>
              <label
                htmlFor="profile-job-title"
                className="block text-sm font-medium text-slate-200"
              >
                Job Title / Role
              </label>
              <input
                id="profile-job-title"
                type="text"
                value={isEditing ? jobTitle : user.job_title || "Not specified"}
                onChange={(e) => setJobTitle(e.target.value)}
                disabled={!isEditing}
                maxLength={120}
                placeholder="e.g. Senior Data Engineer"
                className="mt-1.5 w-full rounded-lg border border-white/15 px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none disabled:bg-white/[0.055] disabled:text-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-1">
            <div className="rounded-lg border border-white/10 bg-white/[0.055] px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Mail className="h-3.5 w-3.5" />
                Email Address
              </div>
              <div className="mt-1 text-sm font-medium text-white">
                {user.email}
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-white/[0.055] px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                Account Created
              </div>
              <div className="mt-1 text-sm font-medium text-white">
                {new Date(user.created_at).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </div>
            </div>
          </div>

          {isEditing && (
            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d645e] disabled:opacity-60 transition-colors"
              >
                {isSaving && (
                  <GlobalLoader mode="inline" size="sm" color="#042F1E" />
                )}
                Save Changes
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={cancelEdit}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/[0.06] transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
