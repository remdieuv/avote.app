"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ADMIN_CONTENT_MAX_WORKSPACE } from "@/lib/adminLayout";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { fetchModerationAvailability } from "@/lib/internalModerationApi";
import {
  INTERNAL_ADMIN_NAV_GROUPS,
  internalAdminActiveHref,
  internalAdminNavItems,
} from "@/lib/internalAdminNav";
import { InternalAdminMfaPanel } from "@/components/internal-admin/InternalAdminMfaPanel";
import { CguAcceptanceGate } from "@/components/legal/CguAcceptanceGate";

const INTERNAL_SHELL_MAX = `${ADMIN_CONTENT_MAX_WORKSPACE}px`;

/** Conservé pour le contrat de navigation Modération (EE.5 / EE.6). */
const MODERATION_NAV_ITEM = { href: "/admin-internal/moderation", label: "Modération" };

export function InternalAdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  /** EE.5 / EE.6 — nav Modération (toujours selon droits admin). */
  const [showModerationNav, setShowModerationNav] = useState(false);
  const [mfa, setMfa] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const [cguRequired, setCguRequired] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const path =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search || ""}`
        : "/admin-internal";

    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/me`);
        if (cancelled) return;
        if (!res.ok) {
          router.replace(`/login?next=${encodeURIComponent(path)}`);
          return;
        }
        const data = await res.json().catch(() => ({}));
        const u = data?.user;
        if (!u?.id || !u?.email) {
          router.replace(`/login?next=${encodeURIComponent(path)}`);
          return;
        }
        if (String(u.role || "").toUpperCase() !== "ADMIN") {
          router.replace("/admin/events");
          return;
        }
        setUser(u);
        setCguRequired(data?.cgu?.required === true);
        const mfaRes = await adminFetch(`${apiBaseBrowser()}/internal/mfa/status`);
        const mfaBody = await mfaRes.json().catch(() => ({}));
        if (cancelled) return;
        if (!mfaRes.ok) {
          setMfa({ enrolled: false, verified: false, unavailable: true });
          setReady(true);
          return;
        }
        const nextMfa = {
          enrolled: mfaBody?.enrolled === true,
          verified: mfaBody?.verified === true,
        };
        setMfa(nextMfa);
        setReady(true);
        if (!nextMfa.enrolled || !nextMfa.verified) return;
        try {
          const avail = await fetchModerationAvailability();
          if (!cancelled) {
            // EE.6 — nav Modération selon payload admin (available / continuity).
            setShowModerationNav(
              avail.res.ok &&
                (avail.body?.showModerationNav === true ||
                  avail.body?.dossierContinuity === true ||
                  avail.body?.available === true),
            );
          }
        } catch {
          if (!cancelled) setShowModerationNav(false);
        }
      } catch {
        if (!cancelled) router.replace(`/login?next=${encodeURIComponent(path)}`);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const nav = useMemo(() => internalAdminNavItems(showModerationNav), [showModerationNav]);

  const activeHref = useMemo(
    () => internalAdminActiveHref(pathname, nav),
    [pathname, nav],
  );

  async function logout() {
    try {
      await adminFetch(`${apiBaseBrowser()}/auth/logout`, { method: "POST" });
    } catch {
      /* noop */
    }
    router.replace("/login");
  }

  if (!ready || !user) {
    return (
      <div
        style={{
          minHeight: "50vh",
          display: "grid",
          placeItems: "center",
          color: "#64748b",
        }}
      >
        Vérification de l’accès admin interne…
      </div>
    );
  }

  if (cguRequired) {
    return (
      <CguAcceptanceGate
        onAccepted={() => setCguRequired(false)}
        onLogout={logout}
      />
    );
  }

  const mfaReady = Boolean(mfa?.enrolled && mfa?.verified);

  const navTree = (
    <nav aria-label="Navigation administration générale" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      {INTERNAL_ADMIN_NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => {
          if (!item.moderation) return true;
          return showModerationNav && item.href === MODERATION_NAV_ITEM.href;
        });
        if (!items.length) return null;
        return (
          <div key={group.id}>
            <div
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                color: "#64748b",
                marginBottom: "0.35rem",
              }}
            >
              {group.label}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
              {items.map((item) => {
                const active = item.href === activeHref;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setNavOpen(false)}
                    style={{
                      textDecoration: "none",
                      fontSize: "0.9rem",
                      fontWeight: active ? 700 : 600,
                      color: active ? "#1d4ed8" : "#334155",
                      background: active ? "#eff6ff" : "transparent",
                      borderRadius: "8px",
                      padding: "0.4rem 0.55rem",
                    }}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc" }}>
      <style>{`
        .avote-admin-frame { display: flex; min-height: 100vh; max-width: ${INTERNAL_SHELL_MAX}; margin: 0 auto; }
        .avote-admin-side { width: 232px; flex: 0 0 232px; background: #fff; border-right: 1px solid #e2e8f0; padding: 1rem 0.8rem; }
        .avote-admin-main { flex: 1; min-width: 0; }
        .avote-admin-menu { display: none; }
        @media (max-width: 860px) {
          .avote-admin-frame { display: block; }
          .avote-admin-side { display: none; width: auto; border-right: 0; border-bottom: 1px solid #e2e8f0; }
          .avote-admin-side.is-open { display: block; }
          .avote-admin-menu { display: inline-flex; }
        }
      `}</style>
      <div className="avote-admin-frame">
        <aside className={`avote-admin-side${navOpen ? " is-open" : ""}`}>
          <Link href="/" style={{ display: "inline-flex", marginBottom: "0.8rem" }}>
            <img src="/avote-wordmark.png" alt="AVOTE" style={{ height: "1.7rem", width: "auto", display: "block" }} />
          </Link>
          {mfaReady ? navTree : null}
        </aside>
        <div className="avote-admin-main">
          <header
            style={{
              position: "sticky",
              top: 0,
              zIndex: 30,
              borderBottom: "1px solid #e2e8f0",
              background: "#fff",
              padding: "0.7rem clamp(16px, 3vw, 24px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
              <button
                type="button"
                className="avote-admin-menu"
                onClick={() => setNavOpen((open) => !open)}
                style={{ padding: "0.35rem 0.55rem", borderRadius: "8px", border: "1px solid #e2e8f0", background: "#fff" }}
              >
                Menu
              </button>
              <span style={{ fontSize: "0.82rem", color: "#64748b" }}>Administration générale</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
              <Link href="/admin/events" style={{ fontSize: "0.82rem", color: "#475569", textDecoration: "none" }}>
                Retour app
              </Link>
              <span style={{ fontSize: "0.8rem", color: "#334155", padding: "0.22rem 0.5rem", borderRadius: "9999px", background: "#eff6ff", border: "1px solid #bfdbfe" }}>
                ADMIN
              </span>
              <button type="button" onClick={logout} style={{ padding: "0.38rem 0.6rem", borderRadius: "8px", border: "1px solid #e2e8f0", background: "#fff", cursor: "pointer", fontSize: "0.78rem" }}>
                Déconnexion
              </button>
            </div>
          </header>
          <main style={{ padding: "1rem clamp(16px, 3vw, 24px)", overflowX: "hidden" }}>
            {mfaReady ? (
              children
            ) : mfa?.unavailable ? (
              <p style={{ margin: 0, color: "#475569" }}>
                La double authentification administrative n’est pas encore disponible sur ce serveur.
              </p>
            ) : (
              <InternalAdminMfaPanel
                enrolled={Boolean(mfa?.enrolled)}
                onVerified={() => window.location.reload()}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
