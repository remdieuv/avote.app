"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DiscoverEventCard } from "@/components/discover/DiscoverEventCard";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { ProfileSocialIcon } from "@/components/organizer/ProfileSocialIcon";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import {
  AVOTE_ACCENT,
  AVOTE_GRADIENT,
  mapOrganizerEventForDiscoverCard,
} from "@/lib/organizerProfileUi";
import { PROFILE_SOCIAL_NETWORKS } from "@/lib/organizerProfileCategories";
import { formatPublicLocationLine } from "@/lib/residenceCountries";

/**
 * Lot D/E / Lot 2 bis — page publique organisateur + Suivre.
 */
export default function OrganizerPublicPage() {
  const params = useParams();
  const router = useRouter();
  const slugParam = params?.slug;
  const slug =
    typeof slugParam === "string" ? slugParam : slugParam?.[0] ?? null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [notFound, setNotFound] = useState(false);
  const [payload, setPayload] = useState(
    /** @type {null | Record<string, any>} */ (null),
  );
  const [isAuthed, setIsAuthed] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/me`, {
          cache: "no-store",
        });
        if (!cancelled) setIsAuthed(res.ok);
      } catch {
        if (!cancelled) setIsAuthed(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!slug) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/organizers/${encodeURIComponent(slug)}`,
          { cache: "no-store" },
        );
        if (res.status === 404) {
          if (!cancelled) {
            setNotFound(true);
            setError(null);
            setPayload(null);
          }
          return;
        }
        if (!res.ok) {
          if (!cancelled) setError(`Erreur ${res.status}`);
          return;
        }
        const data = await res.json();
        if (!cancelled) setPayload(data);
      } catch {
        if (!cancelled) setError("Impossible de charger le profil.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const toggleFollow = useCallback(async () => {
    if (!slug) return;
    const loginNext = `/organizers/${encodeURIComponent(slug)}`;
    if (!isAuthed) {
      router.push(`/login?next=${encodeURIComponent(loginNext)}`);
      return;
    }
    const currently = Boolean(payload?.profile?.isFollowing);
    setFollowBusy(true);
    setPayload((prev) =>
      prev?.profile
        ? {
            ...prev,
            profile: { ...prev.profile, isFollowing: !currently },
          }
        : prev,
    );
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/organizers/${encodeURIComponent(slug)}/follow`,
        { method: currently ? "DELETE" : "POST" },
      );
      if (res.status === 401) {
        setIsAuthed(false);
        setPayload((prev) =>
          prev?.profile
            ? {
                ...prev,
                profile: { ...prev.profile, isFollowing: currently },
              }
            : prev,
        );
        router.push(`/login?next=${encodeURIComponent(loginNext)}`);
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Erreur ${res.status}`);
      }
      setPayload((prev) =>
        prev?.profile
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                isFollowing: Boolean(body?.isFollowing),
              },
            }
          : prev,
      );
    } catch (e) {
      setPayload((prev) =>
        prev?.profile
          ? {
              ...prev,
              profile: { ...prev.profile, isFollowing: currently },
            }
          : prev,
      );
      setError(e?.message || "Impossible de mettre à jour le suivi.");
    } finally {
      setFollowBusy(false);
    }
  }, [isAuthed, payload?.profile?.isFollowing, router, slug]);

  const profile = payload?.profile;
  const events = Array.isArray(payload?.events) ? payload.events : [];
  const discoverEvents = useMemo(
    () => events.map((ev) => mapOrganizerEventForDiscoverCard(ev)),
    [events],
  );
  const isFollowing = Boolean(profile?.isFollowing);
  const followReady = profile?.followAvailable !== false;
  const locationLine = profile
    ? formatPublicLocationLine({
        city: profile.city,
        countryCode: profile.countryCode,
      })
    : null;

  const socialLabel = (network) => {
    const hit = PROFILE_SOCIAL_NETWORKS.find((n) => n.key === network);
    return hit?.label || network;
  };

  return (
    <div className="av-org-public">
      <style>{publicCss}</style>
      <LandingHeader />
      <main
        style={{
          ...marketingContentShellStyle(),
          paddingTop: "2rem",
          paddingBottom: "3.25rem",
        }}
      >
        {loading ? <p className="av-org-muted">Chargement…</p> : null}

        {!loading && notFound ? (
          <section className="av-org-empty-state" aria-labelledby="org-missing">
            <h1 id="org-missing" className="av-org-empty-title">
              Profil introuvable
            </h1>
            <p className="av-org-muted">
              Ce profil n’existe pas ou n’est pas disponible.
            </p>
            <Link href="/discover" className="av-org-btn av-org-btn-primary">
              Découvrir les événements
            </Link>
          </section>
        ) : null}

        {!loading && error && !notFound ? (
          <div>
            <p className="av-org-error">{error}</p>
            <Link href="/">Retour à l’accueil</Link>
          </div>
        ) : null}

        {!loading && !error && !notFound && profile ? (
          <>
            <header className="av-org-header">
              {profile.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.imageUrl}
                  alt=""
                  width={112}
                  height={112}
                  className={
                    profile.type === "organization"
                      ? "av-org-logo av-org-logo-org"
                      : "av-org-logo"
                  }
                />
              ) : (
                <div
                  aria-hidden
                  className={
                    profile.type === "organization"
                      ? "av-org-logo av-org-logo-org av-org-logo-empty"
                      : "av-org-logo av-org-logo-empty"
                  }
                />
              )}
              <div className="av-org-header-main">
                <p className="av-org-eyebrow">
                  {profile.type === "organization"
                    ? profile.organizationCategoryLabel
                      ? `Organisation · ${profile.organizationCategoryLabel}`
                      : "Organisation"
                    : "Particulier"}
                </p>
                <h1 className="av-org-name">{profile.displayName}</h1>
                {locationLine ? (
                  <p className="av-org-location">{locationLine}</p>
                ) : null}

                {profile.bio ? (
                  <div className="av-org-bio">
                    {String(profile.bio)
                      .split(/\n+/)
                      .map((para) => para.trim())
                      .filter(Boolean)
                      .map((para, idx) => (
                        <p key={`bio-${idx}`}>{para}</p>
                      ))}
                  </div>
                ) : null}

                <ul className="av-org-contacts">
                  {profile.websiteUrl ? (
                    <li>
                      <a
                        href={profile.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Site internet
                      </a>
                    </li>
                  ) : null}
                  {profile.publicEmail ? (
                    <li>
                      <a href={`mailto:${profile.publicEmail}`}>
                        {profile.publicEmail}
                      </a>
                    </li>
                  ) : null}
                  {profile.publicPhone ? (
                    <li>
                      <a
                        href={`tel:${String(profile.publicPhone).replace(/\s+/g, "")}`}
                      >
                        {profile.publicPhone}
                      </a>
                    </li>
                  ) : null}
                </ul>

                {Array.isArray(profile.socialLinks) &&
                profile.socialLinks.length > 0 ? (
                  <ul className="av-org-socials">
                    {profile.socialLinks.map((s) => {
                      const network =
                        typeof s?.network === "string"
                          ? s.network.trim().toLowerCase()
                          : "";
                      const url = typeof s?.url === "string" ? s.url : "";
                      if (!url || !network) return null;
                      return (
                        <li key={`${network}-${url}`}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={socialLabel(network)}
                            title={socialLabel(network)}
                            className="av-org-social-link"
                          >
                            <ProfileSocialIcon network={network} size={18} />
                            <span>{socialLabel(network)}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}

                {followReady ? (
                  <button
                    type="button"
                    onClick={() => void toggleFollow()}
                    disabled={followBusy}
                    aria-pressed={isFollowing}
                    className={
                      isFollowing
                        ? "av-org-btn av-org-btn-ghost"
                        : "av-org-btn av-org-btn-primary"
                    }
                    style={{ marginTop: "0.35rem" }}
                    data-avote-follow-ready="true"
                  >
                    {followBusy
                      ? "…"
                      : isFollowing
                        ? "Ne plus suivre"
                        : "Suivre"}
                  </button>
                ) : null}
              </div>
            </header>

            <section className="av-org-events" aria-labelledby="org-events-title">
              <h2 id="org-events-title" className="av-org-events-title">
                Événements publics
              </h2>
              {discoverEvents.length === 0 ? (
                <div className="av-org-empty-events">
                  <p className="av-org-muted" style={{ margin: 0 }}>
                    Aucun événement public pour le moment.
                  </p>
                  <Link href="/discover" className="av-org-btn av-org-btn-ghost">
                    Parcourir Découvrir
                  </Link>
                </div>
              ) : (
                <ul className="av-org-event-grid">
                  {discoverEvents.map((ev) => (
                    <li key={ev.id}>
                      <DiscoverEventCard event={ev} compact />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

const publicCss = `
.av-org-public {
  min-height: 100vh;
  background: linear-gradient(180deg, #f8fafc 0%, #fff 42%);
  font-family: system-ui, sans-serif;
  color: #0f172a;
}
.av-org-muted { color: #64748b; font-size: 0.95rem; line-height: 1.5; }
.av-org-error { color: #b91c1c; font-weight: 700; }
.av-org-header {
  display: flex;
  gap: 1.15rem;
  align-items: flex-start;
  margin-bottom: 2rem;
  flex-wrap: wrap;
}
.av-org-logo {
  width: 112px;
  height: 112px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  background: #e2e8f0;
  border: 1px solid #e2e8f0;
}
.av-org-logo-org { border-radius: 18px; }
.av-org-logo-empty {
  background: linear-gradient(145deg, #ede9fe, #e2e8f0);
}
.av-org-header-main { flex: 1; min-width: min(100%, 220px); }
.av-org-eyebrow {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #64748b;
}
.av-org-name {
  margin: 0.25rem 0 0.35rem;
  font-size: clamp(1.55rem, 3vw, 2rem);
  font-weight: 900;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.av-org-location {
  margin: 0 0 0.75rem;
  color: #64748b;
  font-size: 0.95rem;
  font-weight: 650;
}
.av-org-bio {
  margin: 0 0 0.85rem;
  color: #334155;
  line-height: 1.55;
  max-width: 42rem;
}
.av-org-bio p { margin: 0 0 0.55rem; }
.av-org-bio p:last-child { margin-bottom: 0; }
.av-org-contacts {
  list-style: none;
  margin: 0 0 0.75rem;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 1rem;
  font-size: 0.92rem;
}
.av-org-contacts a {
  color: ${AVOTE_ACCENT};
  font-weight: 750;
  text-decoration: none;
}
.av-org-contacts a:hover { text-decoration: underline; }
.av-org-socials {
  list-style: none;
  margin: 0 0 0.85rem;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.av-org-social-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.38rem 0.7rem;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #fff;
  color: #334155;
  font-weight: 750;
  font-size: 0.82rem;
  text-decoration: none;
}
.av-org-social-link:hover {
  border-color: color-mix(in srgb, ${AVOTE_ACCENT} 35%, #e2e8f0);
  color: ${AVOTE_ACCENT};
}
.av-org-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 0.5rem 1rem;
  border-radius: 10px;
  font-weight: 800;
  font-size: 0.9rem;
  cursor: pointer;
  text-decoration: none;
  border: 1px solid transparent;
  box-sizing: border-box;
}
.av-org-btn-primary {
  border-color: ${AVOTE_ACCENT};
  background: ${AVOTE_GRADIENT};
  color: #fff;
}
.av-org-btn-ghost {
  border-color: #cbd5e1;
  background: #fff;
  color: #0f172a;
}
.av-org-events-title {
  font-size: 1.15rem;
  margin: 0 0 0.85rem;
  font-weight: 850;
}
.av-org-event-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.85rem;
}
.av-org-empty-events {
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
  padding: 1.25rem 1rem;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}
.av-org-empty-state {
  max-width: 28rem;
  padding: 1.5rem 0;
}
.av-org-empty-title {
  margin: 0 0 0.45rem;
  font-size: 1.45rem;
  font-weight: 900;
}
@media (max-width: 640px) {
  .av-org-logo { width: 88px; height: 88px; }
  .av-org-event-grid { grid-template-columns: 1fr; }
}
`;
