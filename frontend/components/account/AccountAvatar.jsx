"use client";

import { accountUserInitials } from "@/lib/accountNav";

/**
 * @param {{
 *   user?: {
 *     firstName?: string | null;
 *     lastName?: string | null;
 *     email?: string | null;
 *     photoUrl?: string | null;
 *     hasPhoto?: boolean;
 *   } | null;
 *   size?: number;
 *   className?: string;
 * }} props
 */
export function AccountAvatar({ user = null, size = 40, className = "" }) {
  const initials = accountUserInitials(user);
  const src =
    typeof user?.photoUrl === "string" && user.photoUrl.trim()
      ? user.photoUrl.trim()
      : null;

  return (
    <span
      className={className}
      aria-hidden={!src}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: "50%",
        overflow: "hidden",
        flexShrink: 0,
        background: "linear-gradient(145deg, #8b5cf6 0%, #6d28d9 100%)",
        color: "#fff",
        fontWeight: 800,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        letterSpacing: "0.02em",
        border: "1px solid rgba(109, 40, 217, 0.35)",
        boxShadow: "0 4px 12px rgba(109, 40, 217, 0.18)",
      }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          referrerPolicy="no-referrer"
        />
      ) : (
        initials
      )}
    </span>
  );
}
