"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountAvatar } from "@/components/account/AccountAvatar";
import {
  AccountShell,
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import {
  accountUserDisplayName,
  accountUserHasPersonName,
} from "@/lib/accountNav";
import { computeActivationBalance } from "@/lib/activationBalance";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/**
 * Vue d’ensemble — compteurs réels uniquement (pas de faux zéros si indisponible).
 */
export default function AccountOverviewPage() {
  const [user, setUser] = useState(/** @type {Record<string, any> | null} */ (null));
  const [activationsTotal, setActivationsTotal] = useState(
    /** @type {number | null} */ (null),
  );
  const [eventsCount, setEventsCount] = useState(/** @type {number | null} */ (null));
  const [profiles, setProfiles] = useState(
    /** @type {Array<Record<string, any>> | null} */ (null),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/me`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) return;
        setUser(body?.user || null);
        const balance = computeActivationBalance(
          body?.eventCredits ?? body?.user?.eventCredits,
          body?.activationsAvailable ??
            body?.activationsByPack ??
            body?.user?.activationsAvailable,
        );
        setActivationsTotal(
          balance.totalAvailable == null ? null : balance.totalAvailable,
        );
      } catch {
        if (!cancelled) {
          setUser(null);
          setActivationsTotal(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/events`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || cancelled) {
          if (!cancelled) setEventsCount(null);
          return;
        }
        const list = Array.isArray(body)
          ? body
          : Array.isArray(body?.events)
            ? body.events
            : null;
        if (!cancelled) {
          setEventsCount(list == null ? null : list.length);
        }
      } catch {
        if (!cancelled) setEventsCount(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/me/profiles`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) {
          if (!cancelled) setProfiles(null);
          return;
        }
        const list = Array.isArray(body?.profiles) ? body.profiles : null;
        if (!cancelled) setProfiles(list);
      } catch {
        if (!cancelled) setProfiles(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const displayName = accountUserDisplayName(user);
  const showEmailBesideName = accountUserHasPersonName(user) && Boolean(user?.email);
  const profilesCount = profiles == null ? null : profiles.length;

  return (
    <AccountShell>
      <section style={ACCOUNT_CARD}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.85rem",
            alignItems: "center",
          }}
        >
          <AccountAvatar user={user} size={56} />
          <div style={{ minWidth: 0, flex: "1 1 160px" }}>
            <h2
              style={{
                margin: 0,
                fontSize: "1.05rem",
                fontWeight: 850,
                color: "#0f172a",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {displayName}
            </h2>
            {showEmailBesideName ? (
              <p
                style={{
                  margin: "0.2rem 0 0",
                  color: "#64748b",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {user.email}
              </p>
            ) : null}
          </div>
          <Link
            href="/admin/account/activations"
            style={{
              display: "inline-flex",
              alignItems: "center",
              minHeight: 40,
              padding: "0.5rem 0.9rem",
              borderRadius: 10,
              border: "1px solid #7c3aed",
              background: "linear-gradient(180deg, #8b5cf6, #7c3aed)",
              color: "#fff",
              fontWeight: 800,
              fontSize: "0.84rem",
              textDecoration: "none",
            }}
          >
            Acheter des activations
          </Link>
        </div>
      </section>

      <section
        className="account-overview-stats"
        data-testid="account-overview-stats"
      >
        <StatCard
          label="Activations disponibles"
          labelMobile="Activations"
          value={activationsTotal == null ? "—" : String(activationsTotal)}
          href="/admin/account/activations"
        />
        <StatCard
          label="Événements organisés"
          labelMobile="Événements"
          value={eventsCount == null ? "—" : String(eventsCount)}
          href="/admin/events"
        />
        <StatCard
          label="Profils organisateurs"
          labelMobile="Profils"
          value={profilesCount == null ? "—" : String(profilesCount)}
          href="/admin/account/profiles"
        />
      </section>
      <style>{`
        .account-overview-stats {
          margin-top: 0.85rem;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.55rem;
          min-width: 0;
          max-width: 100%;
        }
        .account-overview-stat {
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          text-decoration: none;
          padding: 0.75rem 0.55rem;
          box-sizing: border-box;
        }
        .account-overview-stat-value {
          font-size: clamp(1rem, 4.2vw, 1.35rem);
          font-weight: 900;
          color: #5b21b6;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .account-overview-stat-label {
          margin-top: 0.2rem;
          font-size: 0.78rem;
          font-weight: 750;
          color: #64748b;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .account-overview-stat-label-mobile {
          display: none;
        }
        @media (max-width: 430px) {
          .account-overview-stats {
            gap: 0.4rem;
          }
          .account-overview-stat {
            padding: 0.65rem 0.35rem;
          }
          .account-overview-stat-label-desktop {
            display: none;
          }
          .account-overview-stat-label-mobile {
            display: block;
          }
          .account-overview-stat-label {
            font-size: 0.7rem;
          }
        }
      `}</style>

      <section style={{ ...ACCOUNT_CARD, marginTop: "0.85rem" }}>
        <h2 style={ACCOUNT_CARD_TITLE}>Profils organisateurs</h2>
        {profiles == null ? (
          <p style={{ margin: 0, color: "#64748b", fontWeight: 600, fontSize: "0.86rem" }}>
            Aperçu indisponible pour le moment.
          </p>
        ) : profiles.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontWeight: 600, fontSize: "0.86rem" }}>
            Aucun profil pour l’instant.{" "}
            <Link href="/admin/account/profiles" style={{ color: "#6d28d9", fontWeight: 800 }}>
              Créer un profil
            </Link>
          </p>
        ) : (
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: "0.45rem" }}>
            {profiles.slice(0, 4).map((p) => (
              <li
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "0.5rem",
                  padding: "0.55rem 0.65rem",
                  borderRadius: 10,
                  border: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  fontSize: "0.84rem",
                }}
              >
                <span style={{ fontWeight: 750, color: "#0f172a", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {p.displayName || p.slug || "Profil"}
                </span>
                <span style={{ color: "#64748b", fontWeight: 650, flexShrink: 0 }}>
                  {String(p.type || "").toLowerCase() === "organization"
                    ? "Organisation"
                    : "Personnel"}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p style={{ margin: "0.75rem 0 0" }}>
          <Link
            href="/admin/account/profiles"
            style={{ color: "#6d28d9", fontWeight: 800, fontSize: "0.84rem" }}
          >
            Gérer les profils →
          </Link>
        </p>
      </section>

      <section style={{ ...ACCOUNT_CARD, marginTop: "0.85rem" }}>
        <h2 style={ACCOUNT_CARD_TITLE}>Raccourcis</h2>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.45rem",
          }}
        >
          <Shortcut href="/admin/account/info" label="Mes informations" />
          <Shortcut href="/admin/account/purchases" label="Achats" />
          <Shortcut href="/admin/account/security" label="Sécurité" />
          <Shortcut href="/admin/following" label="Organisateurs suivis" />
          <Shortcut href="/admin/events" label="Mes événements" />
          <Shortcut href="/admin/leads" label="Mes contacts" />
        </div>
      </section>
    </AccountShell>
  );
}

function StatCard({ label, labelMobile, value, href }) {
  return (
    <Link
      href={href}
      className="account-overview-stat"
      style={{
        ...ACCOUNT_CARD,
        display: "block",
      }}
    >
      <div className="account-overview-stat-value">{value}</div>
      <div className="account-overview-stat-label account-overview-stat-label-desktop">
        {label}
      </div>
      <div className="account-overview-stat-label account-overview-stat-label-mobile">
        {labelMobile}
      </div>
    </Link>
  );
}

function Shortcut({ href, label }) {
  return (
    <Link
      href={href}
      style={{
        display: "inline-flex",
        alignItems: "center",
        minHeight: 36,
        padding: "0.4rem 0.7rem",
        borderRadius: 10,
        border: "1px solid #e2e8f0",
        background: "#fff",
        color: "#334155",
        fontWeight: 750,
        fontSize: "0.8rem",
        textDecoration: "none",
      }}
    >
      {label}
    </Link>
  );
}
