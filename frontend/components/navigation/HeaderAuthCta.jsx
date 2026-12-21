"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import { AccountAvatar } from "@/components/account/AccountAvatar";
import { ACCOUNT_NAV_ICON_MAP } from "@/components/account/AccountNavIcons";
import { AdminUserContext } from "@/components/admin/AdminUserContext";
import { seedAuthSession } from "@/components/navigation/authSessionBridge";
import {
  ACCOUNT_PURCHASE_HREF,
  accountHeaderMenuItemsForSpace,
  accountUserDisplayName,
  accountUserHasPersonName,
} from "@/lib/accountNav";
import {
  isParticipantSpace,
  normalizePreferredSpace,
  spaceSwitchHref,
} from "@/lib/accountSpace";
import { computeActivationBalance } from "@/lib/activationBalance";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * CTA droit unifié — état fourni par le parent (pas de /auth/me ici).
 * @param {{
 *  className?: string;
 *  variant?: "primary" | "subtle";
 *  status: "pending" | "guest" | "authed";
 *  user?: {
 *    email?: string;
 *    firstName?: string | null;
 *    lastName?: string | null;
 *    photoUrl?: string | null;
 *    hasPhoto?: boolean;
 *    eventCredits?: number | null;
 *    activationsAvailable?: Record<string, number> | null;
 *    preferredSpace?: string | null;
 *  } | null;
 *  logout?: () => Promise<void>;
 * }} props
 */
export function HeaderAuthCta({
  className = "header-auth-cta",
  variant = "primary",
  status,
  user = null,
  logout,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const adminCtx = useContext(AdminUserContext);
  const [open, setOpen] = useState(false);
  const [spaceBusy, setSpaceBusy] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const loginHref = `/login?next=${encodeURIComponent(pathname || "/")}`;

  if (status === "pending") {
    return (
      <span
        className={`${className} ${className}--${variant} ${className}--pending`}
        aria-busy="true"
        aria-label="Vérification de la session"
      >
        <span aria-hidden className={`${className}-pending-spacer`}>
          Mon compte
        </span>
        <AuthCtaStyles className={className} />
      </span>
    );
  }

  if (status !== "authed") {
    return (
      <Link href={loginHref} className={`${className} ${className}--${variant}`}>
        Se connecter
        <AuthCtaStyles className={className} />
      </Link>
    );
  }

  const { totalAvailable } = computeActivationBalance(
    user?.eventCredits,
    user?.activationsAvailable,
  );
  const displayName = accountUserDisplayName(user);
  const showEmailBesideName =
    accountUserHasPersonName(user) && Boolean(user?.email);
  const preferredSpace = normalizePreferredSpace(user?.preferredSpace);
  const participant = isParticipantSpace(preferredSpace);
  const menuItems = accountHeaderMenuItemsForSpace(preferredSpace);

  async function switchSpace(nextSpace) {
    const target = normalizePreferredSpace(nextSpace);
    if (target === preferredSpace || spaceBusy) {
      setOpen(false);
      return;
    }
    setSpaceBusy(true);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/me/preferred-space`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredSpace: target }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      const saved = normalizePreferredSpace(body?.preferredSpace || target);
      const nextUser = user ? { ...user, preferredSpace: saved } : user;
      if (nextUser) seedAuthSession(nextUser);
      adminCtx?.replaceUser?.({ preferredSpace: saved });
      setOpen(false);
      router.push(spaceSwitchHref(saved));
      router.refresh();
    } catch {
      /* préférence inchangée si l’enregistrement échoue */
    } finally {
      setSpaceBusy(false);
    }
  }

  return (
    <div
      ref={wrapRef}
      className={`${className}-wrap`}
      style={{ position: "relative", flexShrink: 0 }}
    >
      <button
        type="button"
        className={`${className} ${className}--${variant} ${className}--account`}
        aria-label="Mon compte"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <AccountAvatar user={user} size={22} />
        <span className={`${className}-label`}>Mon compte</span>
      </button>
      {open ? (
        <div className={`${className}-menu`} role="menu" aria-label="Mon compte">
          <div className={`${className}-menu-head`}>
            <AccountAvatar user={user} size={36} />
            <div className={`${className}-menu-head-text`}>
              <span className={`${className}-menu-name`}>{displayName}</span>
              {showEmailBesideName ? (
                <span className={`${className}-menu-email`}>{user.email}</span>
              ) : null}
            </div>
          </div>
          <div
            className={`${className}-menu-space`}
            role="group"
            aria-label="Choisir l’espace"
          >
            <button
              type="button"
              className={
                participant
                  ? `${className}-menu-space-btn ${className}-menu-space-btn-active`
                  : `${className}-menu-space-btn`
              }
              aria-pressed={participant}
              disabled={spaceBusy}
              onClick={() => void switchSpace("PARTICIPANT")}
            >
              Participant
            </button>
            <button
              type="button"
              className={
                !participant
                  ? `${className}-menu-space-btn ${className}-menu-space-btn-active`
                  : `${className}-menu-space-btn`
              }
              aria-pressed={!participant}
              disabled={spaceBusy}
              onClick={() => void switchSpace("ORGANIZER")}
            >
              Organisateur
            </button>
          </div>
          {participant ? (
            <Link
              role="menuitem"
              href="/admin"
              className={`${className}-menu-create`}
              onClick={() => setOpen(false)}
            >
              <span aria-hidden className={`${className}-menu-create-icon`}>+</span>
              + Créer un événement
            </Link>
          ) : null}
          {participant ? null : (
            <>
              <div className={`${className}-menu-credits`}>
                {`Activations ${totalAvailable === null ? "—" : totalAvailable}`}
              </div>
              <Link
                role="menuitem"
                href={ACCOUNT_PURCHASE_HREF}
                className={`${className}-menu-buy`}
                onClick={() => setOpen(false)}
              >
                Acheter des activations
              </Link>
            </>
          )}
          <div className={`${className}-menu-sep`} />
          {menuItems.map((item) => {
            const Icon = ACCOUNT_NAV_ICON_MAP[item.iconId];
            return (
              <Link
                key={item.href}
                role="menuitem"
                href={item.href}
                className={`${className}-menu-link`}
                onClick={() => setOpen(false)}
              >
                {Icon ? (
                  <span className={`${className}-menu-icon`} aria-hidden>
                    <Icon size={15} />
                  </span>
                ) : null}
                <span>{item.label}</span>
              </Link>
            );
          })}
          <div className={`${className}-menu-sep`} />
          <button
            type="button"
            role="menuitem"
            className={`${className}-menu-logout`}
            onClick={() => {
              setOpen(false);
              void logout?.();
            }}
          >
            Se déconnecter
          </button>
        </div>
      ) : null}
      <AuthCtaStyles className={className} />
    </div>
  );
}

function AuthCtaStyles({ className }) {
  return (
    <style>{`
      .${className} {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        border-radius: 10px;
        text-decoration: none;
        font-size: 0.84rem;
        font-weight: 800;
        padding: 0.4rem 0.7rem;
        white-space: nowrap;
        cursor: pointer;
        font-family: inherit;
        line-height: 1.2;
      }
      .${className}--primary {
        border: 1px solid #1d4ed8;
        background: linear-gradient(180deg, #2563eb, #1d4ed8);
        color: #fff;
        box-shadow: 0 8px 22px rgba(37, 99, 235, 0.22);
      }
      .${className}--primary:hover {
        filter: brightness(1.03);
      }
      .${className}--subtle {
        border-radius: 9px;
        border: 1px solid #cbd5e1;
        background: #fff;
        color: #0f172a;
        font-weight: 750;
        font-size: 0.82rem;
        padding: 0.35rem 0.6rem;
        box-shadow: none;
      }
      .${className}--subtle:hover {
        border-color: #94a3b8;
        background: #f8fafc;
      }
      .${className}--pending {
        cursor: default;
        pointer-events: none;
        opacity: 0.45;
        box-shadow: none;
        border-color: #e2e8f0;
        background: #f8fafc;
        color: transparent;
      }
      .${className}--pending.${className}--primary {
        border-color: #bfdbfe;
        background: #dbeafe;
      }
      .${className}-pending-spacer {
        visibility: hidden;
      }
      .${className}:focus-visible {
        outline: 2px solid #93c5fd;
        outline-offset: 1px;
      }
      .${className}-label {
        white-space: nowrap;
        flex-shrink: 0;
      }
      .${className}--account {
        flex-shrink: 0;
      }
      .${className}-menu {
        position: absolute;
        right: 0;
        top: calc(100% + 4px);
        width: min(18rem, calc(100vw - 1.25rem));
        padding: 0.4rem 0;
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12);
        z-index: 2000;
      }
      .${className}-menu-head {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        padding: 0.45rem 0.85rem 0.35rem;
      }
      .${className}-menu-head-text {
        min-width: 0;
        flex: 1;
      }
      .${className}-menu-name {
        display: block;
        font-size: 0.84rem;
        font-weight: 800;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .${className}-menu-email {
        display: block;
        margin-top: 0.12rem;
        font-size: 0.72rem;
        color: #64748b;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .${className}-menu-space {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.3rem;
        margin: 0.35rem 0.65rem 0.4rem;
      }
      .${className}-menu-space-btn {
        border: 1px solid #e2e8f0;
        background: #fff;
        color: #334155;
        border-radius: 9px;
        padding: 0.38rem 0.4rem;
        font-size: 0.74rem;
        font-weight: 800;
        cursor: pointer;
        font-family: inherit;
      }
      .${className}-menu-space-btn-active {
        border-color: #c4b5fd;
        background: #f5f3ff;
        color: #5b21b6;
      }
      .${className}-menu-space-btn:disabled {
        cursor: wait;
        opacity: 0.7;
      }
      .${className}-menu-credits {
        margin: 0.25rem 0.85rem 0.35rem;
        padding: 0.28rem 0.45rem;
        border-radius: 8px;
        border: 1px solid #ddd6fe;
        background: #f5f3ff;
        color: #5b21b6;
        font-size: 0.72rem;
        font-weight: 800;
        width: fit-content;
      }
      .${className}-menu-create {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.35rem;
        margin: 0.15rem 0.65rem 0.45rem;
        padding: 0.5rem 0.7rem;
        border-radius: 10px;
        border: 1px solid #7c3aed;
        background: linear-gradient(180deg, #8b5cf6, #7c3aed);
        color: #fff;
        font-size: 0.8rem;
        font-weight: 800;
        text-decoration: none;
        text-align: center;
      }
      .${className}-menu-create:focus-visible {
        outline: 2px solid #c4b5fd;
        outline-offset: 2px;
      }
      .${className}-menu-create-icon {
        display: none;
      }
      .${className}-menu-buy {
        display: block;
        margin: 0.2rem 0.65rem 0.35rem;
        padding: 0.48rem 0.7rem;
        border-radius: 10px;
        border: 1px solid #7c3aed;
        background: linear-gradient(180deg, #8b5cf6, #7c3aed);
        color: #fff;
        font-size: 0.8rem;
        font-weight: 800;
        text-decoration: none;
        text-align: center;
      }
      .${className}-menu-link {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        padding: 0.45rem 0.85rem;
        font-size: 0.8125rem;
        color: #334155;
        font-weight: 650;
        text-decoration: none;
      }
      .${className}-menu-icon {
        display: inline-flex;
        flex-shrink: 0;
        color: inherit;
      }
      .${className}-menu-link:hover {
        background: #f8fafc;
        color: #5b21b6;
      }
      .${className}-menu-sep {
        height: 1px;
        margin: 0.25rem 0;
        background: #e2e8f0;
      }
      .${className}-menu-logout {
        display: block;
        width: 100%;
        text-align: left;
        padding: 0.45rem 0.85rem;
        font-size: 0.8125rem;
        border: none;
        background: none;
        color: #b91c1c;
        font-weight: 600;
        cursor: pointer;
        font-family: inherit;
      }
      .${className}-menu-logout:hover {
        background: #fff1f2;
      }
      @media (max-width: 430px) {
        .${className} {
          font-size: 0.78rem;
          padding: 0.35rem 0.5rem;
          gap: 0.3rem;
        }
        .${className}-menu {
          width: min(17rem, calc(100vw - 0.75rem));
        }
      }
    `}</style>
  );
}
