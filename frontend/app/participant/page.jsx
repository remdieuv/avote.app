"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountAvatar } from "@/components/account/AccountAvatar";
import {
  AccountShell,
  ACCOUNT_CARD,
  ACCOUNT_CARD_TITLE,
} from "@/components/account/AccountShell";
import { DiscoverEventCard } from "@/components/discover/DiscoverEventCard";
import { accountUserDisplayName } from "@/lib/accountNav";
import { upcomingParticipantEvents } from "@/lib/participantOverview";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  commentContextLabel,
  commentStatusLabel,
} from "@/lib/exchangesStatus";

/**
 * Vue d’ensemble participant — compteurs et listes réels uniquement.
 */
export default function ParticipantOverviewPage() {
  const [user, setUser] = useState(/** @type {Record<string, any> | null} */ (null));
  const [favorites, setFavorites] = useState(
    /** @type {Array<Record<string, any>> | null} */ (null),
  );
  const [followingCount, setFollowingCount] = useState(
    /** @type {number | null} */ (null),
  );
  const [participationsCount, setParticipationsCount] = useState(
    /** @type {number | null} */ (null),
  );
  const [invitations, setInvitations] = useState(
    /** @type {Array<Record<string, any>> | null} */ (null),
  );
  const [contributionsCount, setContributionsCount] = useState(
    /** @type {number | null} */ (null),
  );
  const [recentContributions, setRecentContributions] = useState(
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
        if (!cancelled) setUser(res.ok ? body?.user || null : null);
      } catch {
        if (!cancelled) setUser(null);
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
        const res = await adminFetch(`${apiBaseBrowser()}/me/favorites`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) {
          if (!cancelled) setFavorites(null);
          return;
        }
        const list = Array.isArray(body.favorites) ? body.favorites : [];
        if (!cancelled) {
          setFavorites(
            list
              .map((row) => row?.event)
              .filter((ev) => ev && typeof ev.id === "string"),
          );
        }
      } catch {
        if (!cancelled) setFavorites(null);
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
        const res = await adminFetch(`${apiBaseBrowser()}/me/following`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) {
          if (!cancelled) setFollowingCount(null);
          return;
        }
        const list = Array.isArray(body.following) ? body.following : null;
        if (!cancelled) setFollowingCount(list == null ? null : list.length);
      } catch {
        if (!cancelled) setFollowingCount(null);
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
        const res = await adminFetch(`${apiBaseBrowser()}/me/participations`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) {
          if (!cancelled) setParticipationsCount(null);
          return;
        }
        const list = Array.isArray(body.participations)
          ? body.participations
          : null;
        if (!cancelled) {
          setParticipationsCount(list == null ? null : list.length);
        }
      } catch {
        if (!cancelled) setParticipationsCount(null);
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
        const res = await adminFetch(`${apiBaseBrowser()}/me/invitations`, {
          cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) {
          if (!cancelled) setInvitations(null);
          return;
        }
        if (!cancelled) {
          setInvitations(
            Array.isArray(body.invitations) ? body.invitations : [],
          );
        }
      } catch {
        if (!cancelled) setInvitations(null);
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
        const res = await adminFetch(
          `${apiBaseBrowser()}/me/contributions?limit=3`,
          { cache: "no-store" },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) {
          if (!cancelled) {
            setContributionsCount(null);
            setRecentContributions(null);
          }
          return;
        }
        const list = Array.isArray(body.contributions) ? body.contributions : [];
        const total =
          typeof body.total === "number" ? body.total : list.length;
        if (!cancelled) {
          setContributionsCount(total);
          setRecentContributions(list.slice(0, 3));
        }
      } catch {
        if (!cancelled) {
          setContributionsCount(null);
          setRecentContributions(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = String(user?.firstName || "").trim();
  const greeting = firstName
    ? `Bonjour ${firstName}`
    : `Bonjour ${accountUserDisplayName(user)}`;
  const favoritesCount = favorites == null ? null : favorites.length;
  const invitationsCount = invitations == null ? null : invitations.length;
  const upcoming =
    favorites == null && invitations == null
      ? []
      : upcomingParticipantEvents(favorites || [], invitations || []);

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
              }}
            >
              {greeting}
            </h2>
            <p
              style={{
                margin: "0.2rem 0 0",
                color: "#64748b",
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              Votre espace participant AVOTE.
            </p>
          </div>
          <div className="participant-welcome-actions">
            <Link href="/admin" style={createBtn}>
              + Créer un événement
            </Link>
            <Link href="/discover" style={secondaryBtn}>
              Découvrir les événements
            </Link>
          </div>
        </div>
      </section>

      <section
        className="account-overview-stats"
        data-testid="participant-overview-stats"
      >
        <StatCard
          label="Événements favoris"
          labelMobile="Favoris"
          value={favoritesCount == null ? "—" : String(favoritesCount)}
          href="/participant/favorites"
        />
        <StatCard
          label="Participations"
          labelMobile="Particip."
          value={participationsCount == null ? "—" : String(participationsCount)}
          href="/participant/participations"
        />
        <StatCard
          label="Invitations"
          labelMobile="Invit."
          value={invitationsCount == null ? "—" : String(invitationsCount)}
          href="/participant/invitations"
        />
        <StatCard
          label="Contributions"
          labelMobile="Contrib."
          value={contributionsCount == null ? "—" : String(contributionsCount)}
          href="/participant/contributions"
        />
        <StatCard
          label="Organisateurs suivis"
          labelMobile="Suivis"
          value={followingCount == null ? "—" : String(followingCount)}
          href="/admin/following"
        />
      </section>
      <style>{overviewStatsCss}</style>

      <section style={{ ...ACCOUNT_CARD, marginTop: "0.85rem" }}>
        <h2 style={ACCOUNT_CARD_TITLE}>Mes prochains événements</h2>
        {favorites == null && invitations == null ? (
          <p style={muted}>Aperçu indisponible pour le moment.</p>
        ) : upcoming.length === 0 ? (
          <p style={muted}>
            Aucun prochain événement pour le moment.{" "}
            <Link href="/discover" style={inlineLink}>
              Découvrir les événements
            </Link>
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: "1rem",
            }}
          >
            {upcoming.slice(0, 4).map((ev) => (
              <DiscoverEventCard
                key={ev.id}
                event={{ ...ev, isFavorite: true, favorited: true }}
                isFavorite
              />
            ))}
          </div>
        )}
      </section>

      <section style={{ ...ACCOUNT_CARD, marginTop: "0.85rem" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "0.65rem",
          }}
        >
          <h2 style={{ ...ACCOUNT_CARD_TITLE, margin: 0 }}>Mes dernières contributions</h2>
          <Link href="/participant/contributions" style={inlineLink}>
            Mes contributions
          </Link>
        </div>
        {recentContributions == null ? (
          <p style={muted}>Aperçu indisponible pour le moment.</p>
        ) : recentContributions.length === 0 ? (
          <p style={muted}>
            Aucune contribution pour le moment.{" "}
            <Link href="/participant/contributions" style={inlineLink}>
              Mes contributions
            </Link>
          </p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {recentContributions.map((row) => (
              <li
                key={row.id}
                style={{
                  borderTop: "1px solid #e2e8f0",
                  padding: "0.75rem 0",
                }}
              >
                <p style={{ margin: 0, fontWeight: 850 }}>
                  {row.event?.title || "Événement"}
                </p>
                <p
                  style={{
                    margin: "0.2rem 0 0",
                    color: "#64748b",
                    fontSize: "0.82rem",
                  }}
                >
                  {row.kind === "REPLY" ? "Réponse" : "Commentaire"}
                  {` · ${commentContextLabel(row.context)}`}
                  {` · ${commentStatusLabel(row.status)}`}
                </p>
                <p
                  style={{
                    margin: "0.35rem 0 0",
                    color: "#0f172a",
                    fontSize: "0.88rem",
                    lineHeight: 1.45,
                  }}
                >
                  {typeof row.body === "string" && row.body
                    ? row.body
                    : row.placeholder || "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section style={{ ...ACCOUNT_CARD, marginTop: "0.85rem" }}>
        <h2 style={ACCOUNT_CARD_TITLE}>Raccourcis</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
          <Shortcut href="/participant/favorites" label="Mes favoris" />
          <Shortcut href="/participant/participations" label="Mes participations" />
          <Shortcut href="/participant/invitations" label="Mes invitations" />
          <Shortcut href="/participant/contributions" label="Mes contributions" />
          <Shortcut href="/admin/following" label="Organisateurs suivis" />
          <Shortcut href="/admin/account/info" label="Mes informations" />
          <Shortcut href="/admin/account/recours" label="Recours de modération" />
          <Shortcut href="/admin" label="Créer un événement" />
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
      style={{ ...ACCOUNT_CARD, display: "block" }}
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

const muted = {
  margin: 0,
  color: "#64748b",
  fontWeight: 600,
  fontSize: "0.86rem",
};

const inlineLink = { color: "#6d28d9", fontWeight: 800 };

const createBtn = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 40,
  padding: "0.5rem 0.9rem",
  borderRadius: 10,
  border: "1px solid #7c3aed",
  background: "linear-gradient(180deg, #8b5cf6, #7c3aed)",
  color: "#fff",
  fontWeight: 800,
  fontSize: "0.84rem",
  textDecoration: "none",
};

const secondaryBtn = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 40,
  padding: "0.5rem 0.9rem",
  borderRadius: 10,
  border: "1px solid #ddd6fe",
  background: "#fff",
  color: "#5b21b6",
  fontWeight: 800,
  fontSize: "0.84rem",
  textDecoration: "none",
};

const overviewStatsCss = `
  .participant-welcome-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }
  .participant-welcome-actions a:focus-visible {
    outline: 2px solid #c4b5fd;
    outline-offset: 2px;
  }
  @media (max-width: 640px) {
    .participant-welcome-actions {
      width: 100%;
      flex-direction: column;
      align-items: stretch;
    }
  }
  .account-overview-stats {
    margin-top: 0.85rem;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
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
  }
  .account-overview-stat-label {
    margin-top: 0.2rem;
    font-size: 0.78rem;
    font-weight: 750;
    color: #64748b;
  }
  .account-overview-stat-label-mobile { display: none; }
  @media (max-width: 900px) {
    .account-overview-stats {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @media (max-width: 700px) {
    .account-overview-stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 430px) {
    .account-overview-stat-label-desktop { display: none; }
    .account-overview-stat-label-mobile { display: block; }
    .account-overview-stat-label { font-size: 0.7rem; }
  }
`;
