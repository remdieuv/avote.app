"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { ARTICLE_STATUS, articleStatusLabel } from "@/lib/articleEditor";

/**
 * Liste admin des articles + quota + lien rédaction.
 * @param {{
 *   eventId: string;
 *   onToast?: (msg: string) => void;
 *   cardStyle?: Record<string, string | number>;
 *   btnPrimaryStyle?: Record<string, string | number>;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 * }} props
 */
export function ArticlesAdminPanel({
  eventId,
  onToast,
  cardStyle,
  btnPrimaryStyle,
  btnSecondaryStyle,
  hintStyle,
}) {
  const card = cardStyle || {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: 16,
    padding: "1rem 1.1rem",
  };
  const primary = btnPrimaryStyle || {
    padding: "0.45rem 0.85rem",
    borderRadius: 10,
    border: "none",
    background: "#0f766e",
    color: "#fff",
    fontWeight: 700,
    fontSize: "0.84rem",
    fontFamily: "inherit",
  };
  const secondary = btnSecondaryStyle || {
    padding: "0.4rem 0.75rem",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    background: "#fff",
    color: "#334155",
    fontWeight: 650,
    fontSize: "0.82rem",
    fontFamily: "inherit",
  };
  const hint = hintStyle || {
    margin: "0 0 0.75rem",
    fontSize: "0.82rem",
    color: "#64748b",
    lineHeight: 1.45,
  };

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(/** @type {string | null} */ (null));
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [articles, setArticles] = useState(/** @type {any[]} */ ([]));
  const [articleLimit, setArticleLimit] = useState(10);
  const [articleUsed, setArticleUsed] = useState(0);
  const panelRef = useRef(/** @type {HTMLElement | null} */ (null));

  const load = useCallback(async () => {
    if (!eventId) return;
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : `Erreur ${res.status}`,
        );
        return;
      }
      setArticles(Array.isArray(body.articles) ? body.articles : []);
      setArticleLimit(Number(body.articleLimit) || 10);
      setArticleUsed(Number(body.articleUsed) || 0);
      setError(null);
    } catch {
      setError("Impossible de charger les articles.");
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#articles") return;
    const el = panelRef.current;
    if (!el) return;
    // Instantané : pas d’animation après le rechargement de la landing.
    const t = window.setTimeout(() => {
      el.scrollIntoView({ behavior: "auto", block: "start" });
    }, 0);
    return () => window.clearTimeout(t);
  }, [loading]);

  const atLimit = articleUsed >= articleLimit;
  const remaining = Math.max(0, articleLimit - articleUsed);
  const basePath = `/admin/events/${encodeURIComponent(eventId)}/articles`;

  async function runAction(articleId, pathSuffix, okMsg) {
    setBusyId(articleId);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(articleId)}${pathSuffix}`,
        {
          method: pathSuffix === "" ? "DELETE" : "POST",
          headers:
            pathSuffix === ""
              ? undefined
              : { "Content-Type": "application/json" },
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.(
          typeof body?.error === "string" ? body.error : "Action impossible.",
        );
        return;
      }
      onToast?.(okMsg);
      await load();
    } catch {
      onToast?.("Action impossible.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeArticle(articleId, title) {
    const label = title || "cet article";
    if (
      !window.confirm(
        `Supprimer définitivement « ${label} » ? Cette action libère une place de quota et est irréversible.`,
      )
    ) {
      return;
    }
    await runAction(articleId, "", "Article supprimé");
  }

  return (
    <section
      ref={panelRef}
      id="articles"
      style={{
        ...card,
        marginTop: "0.85rem",
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        borderRadius: 12,
        padding: "0.85rem 0.95rem",
      }}
      data-testid="articles-admin-panel"
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.55rem",
          marginBottom: "0.45rem",
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: "0.78rem",
            fontWeight: 800,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          Articles
        </h3>
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            color: atLimit ? "#b45309" : "#0f766e",
            background: atLimit ? "#fffbeb" : "#ecfdf5",
            border: atLimit ? "1px solid #fde68a" : "1px solid #a7f3d0",
            borderRadius: 999,
            padding: "0.22rem 0.55rem",
          }}
          data-testid="articles-quota"
        >
          {articleUsed}/{articleLimit} articles
        </span>
      </div>
      <p style={{ ...hint, margin: "0 0 0.75rem" }}>
        Contenu éditorial enrichi (brouillon, publication, masquage). Les
        articles publiés apparaissent dans le Journal public si l’onglet
        Journal est activé sur le mini-site. Les brouillons et articles
        masqués restent privés.
      </p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem",
          marginBottom: "0.85rem",
          alignItems: "center",
        }}
      >
        {atLimit ? (
          <button
            type="button"
            disabled
            style={{ ...primary, opacity: 0.55, cursor: "not-allowed" }}
            title="Quota atteint"
          >
            Rédiger un article
          </button>
        ) : (
          <Link
            href={`${basePath}/new`}
            style={{
              ...primary,
              textDecoration: "none",
              display: "inline-block",
            }}
            data-testid="articles-write-link"
          >
            Rédiger un article
          </Link>
        )}
        {atLimit ? (
          <span style={{ fontSize: "0.8rem", color: "#b45309", fontWeight: 600 }}>
            Quota atteint ({articleUsed}/{articleLimit}). Supprimez un article
            pour libérer une place ({remaining} restante
            {remaining > 1 ? "s" : ""}).
          </span>
        ) : null}
      </div>

      {loading ? (
        <p style={{ color: "#64748b", margin: 0 }}>Chargement…</p>
      ) : error ? (
        <p role="alert" style={{ color: "#b91c1c", fontWeight: 600, margin: 0 }}>
          {error}
        </p>
      ) : articles.length === 0 ? (
        <p style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}>
          Aucun article pour le moment.
        </p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          {articles.map((a) => {
            const id = String(a.id);
            const title =
              typeof a.title === "string" && a.title.trim()
                ? a.title.trim()
                : "Sans titre";
            const cover =
              typeof a.coverUrl === "string"
                ? resolveApiAssetUrlNullable(a.coverUrl.trim())
                : null;
            const status = String(a.status || ARTICLE_STATUS.DRAFT);
            const pub =
              typeof a.publishedAt === "string" && a.publishedAt
                ? formatDate(a.publishedAt)
                : "—";
            const busy = busyId === id;
            return (
              <li
                key={id}
                style={{
                  display: "grid",
                  gridTemplateColumns: cover
                    ? "64px minmax(0, 1fr)"
                    : "minmax(0, 1fr)",
                  gap: "0.75rem",
                  alignItems: "start",
                  padding: "0.75rem",
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  background:
                    status === ARTICLE_STATUS.HIDDEN ? "#f8fafc" : "#fff",
                  opacity: status === ARTICLE_STATUS.HIDDEN ? 0.9 : 1,
                }}
              >
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={cover}
                    alt=""
                    style={{
                      width: 64,
                      height: 64,
                      objectFit: "cover",
                      borderRadius: 10,
                      background: "#e2e8f0",
                    }}
                  />
                ) : null}
                <div style={{ minWidth: 0 }}>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.68rem",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "#94a3b8",
                    }}
                  >
                    {articleStatusLabel(status)}
                    {status !== ARTICLE_STATUS.DRAFT ? ` · ${pub}` : ""}
                  </p>
                  <p
                    style={{
                      margin: "0.3rem 0 0",
                      fontWeight: 700,
                      color: "#0f172a",
                      fontSize: "0.95rem",
                      lineHeight: 1.35,
                    }}
                  >
                    {title}
                  </p>
                  <div
                    style={{
                      marginTop: "0.55rem",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.4rem",
                    }}
                  >
                    <Link
                      href={`${basePath}/${encodeURIComponent(id)}`}
                      style={{
                        ...secondary,
                        textDecoration: "none",
                        display: "inline-block",
                      }}
                    >
                      Modifier
                    </Link>
                    <Link
                      href={`${basePath}/${encodeURIComponent(id)}/preview`}
                      style={{
                        ...secondary,
                        textDecoration: "none",
                        display: "inline-block",
                      }}
                    >
                      Aperçu
                    </Link>
                    {status !== ARTICLE_STATUS.PUBLISHED ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            id,
                            "/publish",
                            status === ARTICLE_STATUS.HIDDEN
                              ? "Article republié"
                              : "Article publié",
                          )
                        }
                        style={{
                          ...secondary,
                          cursor: busy ? "not-allowed" : "pointer",
                        }}
                      >
                        {status === ARTICLE_STATUS.HIDDEN
                          ? "Republier"
                          : "Publier"}
                      </button>
                    ) : null}
                    {status === ARTICLE_STATUS.PUBLISHED ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(id, "/hide", "Article masqué")
                        }
                        style={{
                          ...secondary,
                          cursor: busy ? "not-allowed" : "pointer",
                        }}
                      >
                        Masquer
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void removeArticle(id, title)}
                      style={{
                        ...secondary,
                        color: "#b91c1c",
                        borderColor: "#fecaca",
                        cursor: busy ? "not-allowed" : "pointer",
                      }}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function formatDate(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}
