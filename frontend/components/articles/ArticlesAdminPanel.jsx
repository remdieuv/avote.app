"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { ARTICLE_STATUS, articleStatusLabel } from "@/lib/articleEditor";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_HOVER,
  LANDING_ADMIN_SUCCESS,
  LANDING_ADMIN_SUCCESS_BG,
} from "@/lib/landingAdminTheme";

/**
 * Liste admin des articles + quota + lien rédaction.
 * @param {{
 *   eventId: string;
 *   onToast?: (msg: string) => void;
 *   onStats?: (stats: { used: number; limit: number; draftCount: number }) => void;
 *   variant?: "default" | "editorial";
 *   hideChrome?: boolean;
 *   createControl?: "internal" | "none";
 *   enableHashScroll?: boolean;
 *   cardStyle?: Record<string, string | number>;
 *   btnPrimaryStyle?: Record<string, string | number>;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 * }} props
 */
export function ArticlesAdminPanel({
  eventId,
  onToast,
  onStats,
  variant = "default",
  hideChrome = false,
  createControl = "internal",
  enableHashScroll = true,
  cardStyle,
  btnPrimaryStyle,
  btnSecondaryStyle,
  hintStyle,
}) {
  const editorial = variant === "editorial";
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
    background: editorial ? LANDING_ADMIN_PURPLE : "#0f766e",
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
  const [menuOpenId, setMenuOpenId] = useState(/** @type {string | null} */ (null));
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
      const rows = Array.isArray(body.articles) ? body.articles : [];
      setArticles(rows);
      const limit = Number(body.articleLimit) || 10;
      const used = Number(body.articleUsed) || 0;
      setArticleLimit(limit);
      setArticleUsed(used);
      const draftCount = rows.filter(
        (a) => String(a?.status || "") === ARTICLE_STATUS.DRAFT,
      ).length;
      onStats?.({ used, limit, draftCount });
      setError(null);
    } catch {
      setError("Impossible de charger les articles.");
    } finally {
      setLoading(false);
    }
  }, [eventId, onStats]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    // Lot 2c : désactivable dans le Journal (évite le saut vertical au changement d’onglet).
    if (!enableHashScroll) return;
    if (typeof window === "undefined") return;
    const hash = String(window.location.hash || "")
      .split("#")
      .filter(Boolean)
      .map((p) => p.toLowerCase());
    if (!hash.includes("articles")) return;
    const el = panelRef.current;
    if (!el) return;
    const t = window.setTimeout(() => {
      el.scrollIntoView({ behavior: "auto", block: "start" });
    }, 0);
    return () => window.clearTimeout(t);
  }, [loading, enableHashScroll]);

  useEffect(() => {
    if (!menuOpenId) return;
    function onDoc(e) {
      const t = e.target;
      if (t && typeof t.closest === "function" && t.closest("[data-article-menu]")) {
        return;
      }
      setMenuOpenId(null);
    }
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [menuOpenId]);

  const atLimit = articleUsed >= articleLimit;
  const remaining = Math.max(0, articleLimit - articleUsed);
  const draftCount = articles.filter(
    (a) => String(a?.status || "") === ARTICLE_STATUS.DRAFT,
  ).length;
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
      setMenuOpenId(null);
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

  const createBtn =
    createControl === "none" ? null : atLimit ? (
      <button
        type="button"
        disabled
        style={{ ...primary, opacity: 0.55, cursor: "not-allowed" }}
        title="Quota atteint"
      >
        {editorial ? "+ Nouvel article" : "Rédiger un article"}
      </button>
    ) : (
      <Link
        href={`${basePath}/new`}
        style={{
          ...primary,
          textDecoration: "none",
          display: "inline-flex",
          alignItems: "center",
          background: editorial ? LANDING_ADMIN_PURPLE : primary.background,
        }}
        data-testid="articles-write-link"
        onMouseEnter={(e) => {
          if (editorial) e.currentTarget.style.background = LANDING_ADMIN_PURPLE_HOVER;
        }}
        onMouseLeave={(e) => {
          if (editorial) e.currentTarget.style.background = LANDING_ADMIN_PURPLE;
        }}
      >
        {editorial ? "+ Nouvel article" : "Rédiger un article"}
      </Link>
    );

  return (
    <section
      ref={panelRef}
      // Évite le scroll navigateur natif vers #articles dans le Journal éditorial.
      id={enableHashScroll ? "articles" : "journal-articles-list"}
      style={
        editorial
          ? {
              background: "transparent",
              border: "none",
              boxShadow: "none",
              padding: 0,
              margin: 0,
            }
          : {
              ...card,
              marginTop: "0.85rem",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "0.85rem 0.95rem",
            }
      }
      data-testid="articles-admin-panel"
      data-variant={variant}
    >
      {!hideChrome ? (
        <>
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
            {createBtn}
            {atLimit ? (
              <span style={{ fontSize: "0.8rem", color: "#b45309", fontWeight: 600 }}>
                Quota atteint ({articleUsed}/{articleLimit}). Supprimez un article
                pour libérer une place ({remaining} restante
                {remaining > 1 ? "s" : ""}).
              </span>
            ) : null}
          </div>
        </>
      ) : (
        <span data-testid="articles-quota" style={{ display: "none" }}>
          {articleUsed}/{articleLimit} articles
        </span>
      )}

      {loading ? (
        <p style={{ color: "#64748b", margin: 0 }}>Chargement…</p>
      ) : error ? (
        <p role="alert" style={{ color: "#b91c1c", fontWeight: 600, margin: 0 }}>
          {error}
        </p>
      ) : articles.length === 0 ? (
        <div
          style={{
            padding: editorial ? "2rem 1.25rem" : 0,
            textAlign: editorial ? "center" : "left",
            border: editorial ? "1px dashed #ddd6fe" : "none",
            borderRadius: 14,
            background: editorial ? "#faf8ff" : "transparent",
          }}
        >
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.95rem" }}>
            Aucun article pour le moment.
          </p>
          {hideChrome && createControl !== "none" ? (
            <div style={{ marginTop: "0.85rem" }}>{createBtn}</div>
          ) : null}
        </div>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: editorial ? "0.75rem" : "0.65rem",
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
                : typeof a.updatedAt === "string" && a.updatedAt
                  ? formatDate(a.updatedAt)
                  : "—";
            const busy = busyId === id;
            const menuOpen = menuOpenId === id;
            return (
              <li
                key={id}
                style={{
                  display: "grid",
                  gridTemplateColumns: cover
                    ? editorial
                      ? "72px minmax(0, 1fr)"
                      : "64px minmax(0, 1fr)"
                    : "minmax(0, 1fr)",
                  gap: editorial ? "0.65rem" : "0.75rem",
                  alignItems: "start",
                  padding: editorial ? "0.55rem 0.65rem" : "0.75rem",
                  borderRadius: editorial ? 12 : 12,
                  border: "1px solid #e8e4f2",
                  background:
                    status === ARTICLE_STATUS.HIDDEN ? "#f8fafc" : "#fff",
                  opacity: status === ARTICLE_STATUS.HIDDEN ? 0.92 : 1,
                  boxShadow: editorial
                    ? "0 1px 2px rgba(15, 23, 42, 0.03)"
                    : "none",
                }}
              >
                {cover ? (
                  <div
                    style={{
                      width: editorial ? 72 : 64,
                      height: editorial ? 72 : 64,
                      borderRadius: 10,
                      overflow: "hidden",
                      background: "#e2e8f0",
                      flexShrink: 0,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cover}
                      alt=""
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  </div>
                ) : null}
                <div
                  style={{
                    minWidth: 0,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.65rem 1rem",
                  }}
                >
                  <div style={{ minWidth: 0, flex: "1 1 12rem" }}>
                    <p
                      style={{
                        margin: 0,
                        fontWeight: 750,
                        color: "#0f172a",
                        fontSize: editorial ? "1rem" : "0.95rem",
                        lineHeight: 1.35,
                      }}
                    >
                      {title}
                    </p>
                    <p
                      style={{
                        margin: "0.3rem 0 0",
                        fontSize: "0.8rem",
                        color: "#64748b",
                      }}
                    >
                      {pub}
                    </p>
                    <div
                      style={{
                        marginTop: "0.45rem",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.35rem",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.25rem",
                          fontSize: "0.72rem",
                          fontWeight: 750,
                          borderRadius: 999,
                          padding: "0.22rem 0.55rem",
                          background:
                            status === ARTICLE_STATUS.PUBLISHED
                              ? LANDING_ADMIN_SUCCESS_BG
                              : status === ARTICLE_STATUS.HIDDEN
                                ? "#f1f5f9"
                                : "#fff7ed",
                          color:
                            status === ARTICLE_STATUS.PUBLISHED
                              ? LANDING_ADMIN_SUCCESS
                              : status === ARTICLE_STATUS.HIDDEN
                                ? "#64748b"
                                : "#b45309",
                          border:
                            status === ARTICLE_STATUS.PUBLISHED
                              ? "1px solid #a7f3d0"
                              : "1px solid transparent",
                        }}
                      >
                        {status === ARTICLE_STATUS.PUBLISHED ? "✓ " : ""}
                        {articleStatusLabel(status)}
                      </span>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.4rem",
                      alignItems: "center",
                      position: "relative",
                    }}
                    data-article-menu
                  >
                    <Link
                      href={`${basePath}/${encodeURIComponent(id)}/preview`}
                      style={{
                        ...secondary,
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.3rem",
                      }}
                    >
                      {editorial ? "Aperçu" : "Aperçu"}
                    </Link>
                    <Link
                      href={`${basePath}/${encodeURIComponent(id)}`}
                      style={{
                        ...secondary,
                        textDecoration: "none",
                        display: "inline-flex",
                      }}
                    >
                      Modifier
                    </Link>
                    {editorial ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          onClick={() =>
                            setMenuOpenId((cur) => (cur === id ? null : id))
                          }
                          style={{
                            ...secondary,
                            minWidth: "2.2rem",
                            paddingInline: "0.55rem",
                            cursor: busy ? "not-allowed" : "pointer",
                          }}
                        >
                          ···
                        </button>
                        {menuOpen ? (
                          <div
                            role="menu"
                            style={{
                              position: "absolute",
                              right: 0,
                              top: "calc(100% + 0.3rem)",
                              zIndex: 20,
                              minWidth: "10.5rem",
                              background: "#fff",
                              border: "1px solid #e8e4f2",
                              borderRadius: 12,
                              boxShadow: "0 12px 28px rgba(15,23,42,0.12)",
                              padding: "0.35rem",
                            }}
                          >
                            {status !== ARTICLE_STATUS.PUBLISHED ? (
                              <button
                                type="button"
                                role="menuitem"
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
                                style={menuItemStyle}
                              >
                                {status === ARTICLE_STATUS.HIDDEN
                                  ? "Republier"
                                  : "Publier"}
                              </button>
                            ) : (
                              <button
                                type="button"
                                role="menuitem"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(id, "/hide", "Article masqué")
                                }
                                style={menuItemStyle}
                              >
                                Masquer
                              </button>
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              disabled={busy}
                              onClick={() => void removeArticle(id, title)}
                              style={{ ...menuItemStyle, color: "#b91c1c" }}
                            >
                              Supprimer
                            </button>
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <>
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
                      </>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editorial && !loading && !error ? (
        <p
          style={{
            margin: "0.85rem 0 0",
            fontSize: "0.8rem",
            color: "#94a3b8",
            fontWeight: 600,
          }}
        >
          {articleUsed} article{articleUsed > 1 ? "s" : ""}
          {" · "}
          {draftCount} brouillon{draftCount > 1 ? "s" : ""}
          {" · "}
          quota {articleUsed}/{articleLimit}
        </p>
      ) : null}
    </section>
  );
}

const menuItemStyle = {
  display: "block",
  width: "100%",
  textAlign: "left",
  border: "none",
  background: "transparent",
  padding: "0.5rem 0.65rem",
  borderRadius: 8,
  fontSize: "0.84rem",
  fontWeight: 650,
  color: "#334155",
  cursor: "pointer",
  fontFamily: "inherit",
};

function formatDate(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}
