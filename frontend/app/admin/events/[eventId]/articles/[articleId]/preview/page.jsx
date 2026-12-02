"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { adminContentShellStyle } from "@/lib/adminLayout";
import { ArticleBodyView } from "@/components/articles/ArticleBodyView";
import { articleStatusLabel } from "@/lib/articleEditor";

/**
 * Aperçu privé organisateur — URL admin uniquement (pas d’accès public).
 */
export default function ArticlePrivatePreviewPage() {
  const params = useParams();
  const eventIdRaw = params?.eventId;
  const articleIdRaw = params?.articleId;
  const eventId =
    typeof eventIdRaw === "string" ? eventIdRaw : eventIdRaw?.[0] ?? null;
  const articleId =
    typeof articleIdRaw === "string"
      ? articleIdRaw
      : articleIdRaw?.[0] ?? null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [article, setArticle] = useState(/** @type {any | null} */ (null));
  const [pollById, setPollById] = useState(
    /** @type {Map<string, object>} */ (() => new Map()),
  );
  const [articleResults, setArticleResults] = useState(
    /** @type {Record<string, object> | null} */ (null),
  );

  const load = useCallback(async () => {
    if (!eventId || !articleId) return;
    try {
      const [articleRes, eventRes, resultsRes] = await Promise.all([
        adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(articleId)}`,
          { cache: "no-store" },
        ),
        adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}?scope=live`,
          { cache: "no-store" },
        ),
        adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(articleId)}/results`,
          { cache: "no-store" },
        ),
      ]);
      const body = await articleRes.json().catch(() => ({}));
      if (!articleRes.ok) {
        setError(
          typeof body?.error === "string" ? body.error : "Article introuvable.",
        );
        setArticle(null);
        setArticleResults(null);
        return;
      }
      setArticle(body.article || null);
      setError(null);

      const eventBody = await eventRes.json().catch(() => ({}));
      /** @type {Map<string, object>} */
      const map = new Map();
      if (eventRes.ok && Array.isArray(eventBody.polls)) {
        for (const p of eventBody.polls) {
          if (p && typeof p.id === "string") map.set(p.id, p);
        }
      }
      setPollById(map);

      const resultsBody = await resultsRes.json().catch(() => ({}));
      setArticleResults(
        resultsRes.ok &&
          resultsBody.articleResults &&
          typeof resultsBody.articleResults === "object"
          ? resultsBody.articleResults
          : null,
      );
    } catch {
      setError("Impossible de charger l’aperçu.");
      setArticle(null);
      setArticleResults(null);
    } finally {
      setLoading(false);
    }
  }, [articleId, eventId]);

  useEffect(() => {
    void load();
  }, [load]);

  const shell = adminContentShellStyle({
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  });

  if (!eventId || !articleId) {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <p style={{ color: "#b91c1c" }}>Lien invalide.</p>
      </main>
    );
  }

  const editHref = `/admin/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(articleId)}`;
  const listHref = `/admin/events/${encodeURIComponent(eventId)}/landing?section=journal#articles`;
  const cover =
    article && typeof article.coverUrl === "string"
      ? resolveApiAssetUrlNullable(article.coverUrl.trim())
      : null;
  const title =
    article && typeof article.title === "string" && article.title.trim()
      ? article.title.trim()
      : "Sans titre";
  const dek =
    article && typeof article.dek === "string" && article.dek.trim()
      ? article.dek.trim()
      : "";

  return (
    <main style={shell} data-testid="article-preview-page">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.85rem 1.25rem",
          marginBottom: "1rem",
          alignItems: "center",
        }}
      >
        <Link
          href={listHref}
          scroll={false}
          style={{
            color: "#0f766e",
            fontWeight: 700,
            textDecoration: "none",
            fontSize: "0.9rem",
          }}
          data-testid="preview-back-to-articles"
        >
          ← Retour aux articles
        </Link>
        <Link
          href={editHref}
          style={{
            color: "#334155",
            fontWeight: 650,
            textDecoration: "none",
            fontSize: "0.88rem",
          }}
        >
          Retour à l’édition
        </Link>
      </div>
      <p
        style={{
          margin: "0 0 1rem",
          fontSize: "0.72rem",
          fontWeight: 800,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: "#94a3b8",
        }}
      >
        Aperçu privé organisateur — non indexé · non public
        {article ? ` · ${articleStatusLabel(article.status)}` : ""}
      </p>
      <p
        style={{
          margin: "0 0 1.25rem",
          fontSize: "0.84rem",
          color: "#334155",
          background: "#f0fdfa",
          border: "1px solid #99f6e4",
          borderRadius: 10,
          padding: "0.5rem 0.7rem",
        }}
      >
        Aperçu privé organisateur. La diffusion publique suit le statut
        Publié et l’activation de l’onglet Journal.
      </p>

      {loading ? (
        <p style={{ color: "#64748b" }}>Chargement…</p>
      ) : error ? (
        <p role="alert" style={{ color: "#b91c1c", fontWeight: 650 }}>
          {error}
        </p>
      ) : !article ? (
        <p style={{ color: "#64748b" }}>Article introuvable.</p>
      ) : (
        <article
          data-testid="article-dedicated-preview"
          style={{
            // V1.2 Lot 3 : pleine largeur du shell admin (comme l’article public).
            width: "100%",
            maxWidth: "100%",
            margin: "0 auto",
            boxSizing: "border-box",
          }}
        >
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cover}
              alt=""
              style={{
                display: "block",
                width: "100%",
                aspectRatio: "16 / 9",
                objectFit: "cover",
                borderRadius: 16,
                background: "#e2e8f0",
                marginBottom: "1.15rem",
              }}
            />
          ) : null}
          <h1
            style={{
              margin: 0,
              fontSize: "clamp(1.45rem, 3vw, 1.9rem)",
              fontWeight: 780,
              letterSpacing: "-0.03em",
              color: "#0f172a",
              lineHeight: 1.2,
            }}
          >
            {title}
          </h1>
          {dek ? (
            <p
              style={{
                margin: "0.85rem 0 0",
                fontSize: "1.08rem",
                lineHeight: 1.55,
                color: "#475569",
                fontWeight: 500,
              }}
            >
              {dek}
            </p>
          ) : null}
          <div style={{ marginTop: "1.25rem" }}>
            <ArticleBodyView
              doc={article.bodyDoc}
              showQuestionBlocks
              showResultBlocks
              questionPreviewMode
              pollById={pollById}
              articleResults={articleResults}
            />
          </div>
        </article>
      )}
    </main>
  );
}
