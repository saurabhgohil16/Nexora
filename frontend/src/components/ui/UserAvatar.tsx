import { useEffect, useState } from "react";

import { userService } from "@/services/userService";

interface UserAvatarProps {
  fullName?: string | null;
  avatarFilename?: string | null;
  sizeClass?: string;
  textClass?: string;
}

export function UserAvatar({
  fullName,
  avatarFilename,
  sizeClass = "h-8 w-8",
  textClass = "text-xs",
}: UserAvatarProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;

    if (!avatarFilename) {
      setBlobUrl(null);
      return;
    }

    userService
      .fetchAvatarBlobUrl()
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        currentUrl = url;
        setBlobUrl(url);
      })
      .catch(() => {
        if (active) setBlobUrl(null);
      });

    return () => {
      active = false;
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [avatarFilename]);

  const initials = (fullName || "N")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (blobUrl) {
    return (
      <img
        src={blobUrl}
        alt={fullName || "User profile"}
        className={`${sizeClass} rounded-full object-cover border border-white/15 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${textClass} rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-semibold flex items-center justify-center shrink-0`}
    >
      {initials}
    </div>
  );
}
