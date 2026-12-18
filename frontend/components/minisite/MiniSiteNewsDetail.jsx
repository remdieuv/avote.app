"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import { marketingContentMaxWidth } from "@/lib/marketingLayout";
import {
  absoluteMiniSiteUrl,
  formatFrenchDisplayText,
  resolveMiniSiteAccent,
} from "@/lib/miniSiteUi";
import { MiniSiteShare } from "@/components/minisite/MiniSiteShare";
import { ArticleBodyView } from "@/components/articles/ArticleBodyView";
import {
  ArticleParticipationProvider,
  useArticleParticipation,
} from "@/components/articles/ArticleParticipationContext";
import { ExchangesDiscussion } from "@/components/minisite/exchanges/ExchangesDiscussion";
import { ExchangesDiscussionIcon } from "@/components/minisite/exchanges/ExchangesDiscussionIcon";
import { isJournalCommentsVisible } from "@/lib/exchangesCapabilities";

/**
 * Page individuelle Journal — actualité courte ou article publié.
 * @param {{
 *   slug: string;
 *   messageId: string;
 *   landingPayload?: Record<string, unknown> | null;
 * }} props
 */
export function MiniSiteNewsDetail({ slug, messageId, landingPayload }) {
  const accent = resolveMiniSiteAccent(
    typeof landingPayload?.primaryColor === "string"
      ? landingPayload.primaryColor
      : null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [kind, setKind] = useState(/** @type {"news" | "article" | null} */ (null));
  const [news, setNews] = useState(/** @type {null | Record<string, unknown>} */ (null));
  const [article, setArticle] = useState(
    /** @type {null | Record<string, unknown>} */ (null),
  );
  const [participation, setParticipation] = useState(
    /** @type {null | Record<string, unknown>} */ (null),
  );
  const [articleResults, setArticleResults] = useState(
    /** @type {null | Record<string, object>} */ (null),
  );

  const load = useCallback(async () => {
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/slug/${encodeURIComponent(slug)}/landing/journal/${encodeURIComponent(messageId)}`,
        { cache: "no-store" },
      );
      const body = await res.json().catch(() => ({}));
      if (res.status === 401 && body?.code === "INVITE_REQUIRED") {
        window.location.replace(
          body.invitePath || `/invite/${encodeURIComponent(slug)}`,
        );
        return;
      }
      if (res.status === 404 && body?.code === "MINISITE_JOURNAL_DISABLED") {
        setError("L’onglet Journal n’est pas disponible pour cet événement.");
        setNews(null);
        setArticle(null);
        setParticipation(null);
        setArticleResults(null);
        setKind(null);
        return;
      }
      if (!res.ok) {
        setError(
          typeof body?.error === "string"
            ? body.error
            : "Publication introuvable.",
        );
        setNews(null);
        setArticle(null);
        setParticipation(null);
        setArticleResults(null);
        setKind(null);
        return;
      }
      if (body?.kind === "article" && body.article && typeof body.article === "object") {
        setKind("article");
        setArticle(body.article);
        setParticipation(
          body.participation && typeof body.participation === "object"
            ? body.participation
            : null,
        );
        setArticleResults(
          body.articleResults && typeof body.articleResults === "object"
            ? body.articleResults
            : null,
        );
        setNews(null);
      } else if (body?.news && typeof body.news === "object") {
        setKind("news");
        setNews(body.news);
        setArticle(null);
        setParticipation(null);
        setArticleResults(null);
      } else {
        setError("Publication introuvable.");
        setKind(null);
        setNews(null);
        setArticle(null);
        setParticipation(null);
        setArticleResults(null);
      }
      setError(null);
    } catch {
      setError("Impossible de charger la publication.");
      setNews(null);
      setArticle(null);
      setParticipation(null);
      setArticleResults(null);
      setKind(null);
    } finally {
      setLoading(false);
    }
  }, [slug, messageId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div
      style={{
        maxWidth: marketingContentMaxWidth(),
        margin: "0 auto",
        padding: "1.25rem clamp(1.15rem, 4vw, 2rem) 2.5rem",
        boxSizing: "border-box",
      }}
    >
      <p style={{ margin: "0 0 1rem" }}>
        <Link
          href={`/e/${encodeURIComponent(slug)}/journal`}
          style={{
            fontSize: "0.88rem",
            fontWeight: 700,
            color: accent,
            textDecoration: "none",
          }}
        >
          ← Retour au journal
        </Link>
      </p>

      {loading ? (
        <p style={{ color: "#64748b" }}>Chargement…</p>
      ) : error ? (
        <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>
          {error}
        </p>
      ) : kind === "article" && article ? (
        <ArticleDetailView
          slug={slug}
          messageId={messageId}
          article={article}
          accent={accent}
          participation={participation}
          articleResults={articleResults}
          landingPayload={landingPayload}
          primaryColor={
            typeof landingPayload?.primaryColor === "string"
              ? landingPayload.primaryColor
              : null
          }
        />
      ) : kind === "news" && news ? (
        <NewsDetailView
          slug={slug}
          messageId={messageId}
          news={news}
          accent={accent}
        />
      ) : (
        <p style={{ color: "#64748b" }}>Publication introuvable.</p>
      )}
    </div>
  );
}

function NewsDetailView({ slug, messageId, news, accent }) {
  const title =
    typeof news.title === "string" && news.title.trim()
      ? news.title.trim()
      : "Actualité";
  const bodyText = typeof news.body === "string" ? news.body : "";
  const image =
    typeof news.imageUrl === "string"
      ? resolveApiAssetUrlNullable(news.imageUrl.trim())
      : null;
  const sharePath =
    typeof news.sharePath === "string" && news.sharePath.startsWith("/")
      ? news.sharePath
      : `/e/${encodeURIComponent(slug)}/journal/${encodeURIComponent(messageId)}`;
  const shareUrl = absoluteMiniSiteUrl(sharePath);
  const createdAt = typeof news.createdAt === "string" ? news.createdAt : null;
  const dateLabel = createdAt ? formatNewsDate(createdAt) : "";

  return (
    <article data-testid="journal-news-detail">
      {dateLabel ? (
        <p
          style={{
            margin: 0,
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "#94a3b8",
          }}
        >
          {dateLabel}
        </p>
      ) : null}
      <h1
        style={{
          margin: "0.45rem 0 0",
          fontSize: "1.65rem",
          fontWeight: 780,
          letterSpacing: "-0.03em",
          color: "#0f172a",
          lineHeight: 1.25,
        }}
      >
        {formatFrenchDisplayText(title)}
      </h1>
      <div
        style={{
          marginTop: "0.85rem",
          display: "flex",
          flexWrap: "wrap",
          gap: "0.55rem",
          alignItems: "center",
        }}
      >
        <MiniSiteShare
          url={shareUrl}
          title={title}
          accent={accent}
          label="Partager"
        />
      </div>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          style={{
            display: "block",
            width: "100%",
            marginTop: "1.15rem",
            maxHeight: "min(62vw, 420px)",
            objectFit: "cover",
            borderRadius: 16,
            background: "#e2e8f0",
          }}
        />
      ) : null}
      {bodyText ? (
        <p
          style={{
            margin: "1.15rem 0 0",
            fontSize: "1.05rem",
            lineHeight: 1.65,
            color: "#334155",
            whiteSpace: "pre-wrap",
          }}
        >
          {formatFrenchDisplayText(bodyText)}
        </p>
      ) : null}
    </article>
  );
}

function ArticleDetailView({
  slug,
  messageId,
  article,
  accent,
  participation,
  articleResults,
  landingPayload,
  primaryColor,
}) {
  const [bodyDoc, setBodyDoc] = useState(
    /** @type {unknown} */ (article?.bodyDoc ?? null),
  );
  const [liveParticipation, setLiveParticipation] = useState(
    /** @type {null | Record<string, unknown>} */ (
      participation && typeof participation === "object" ? participation : null
    ),
  );
  const [liveArticleResults, setLiveArticleResults] = useState(
    /** @type {null | Record<string, object>} */ (
      articleResults && typeof articleResults === "object" ? articleResults : null
    ),
  );
  const [accessError, setAccessError] = useState(
    /** @type {string | null} */ (null),
  );

  useEffect(() => {
    setBodyDoc(article?.bodyDoc ?? null);
    setLiveParticipation(
      participation && typeof participation === "object" ? participation : null,
    );
    setLiveArticleResults(
      articleResults && typeof articleResults === "object" ? articleResults : null,
    );
    setAccessError(null);
  }, [article, participation, articleResults]);

  const onPublicArticleResync = useCallback((payload) => {
    if (!payload || typeof payload !== "object") return;
    if (payload.inaccessible) {
      setAccessError(
        typeof payload.error === "string" && payload.error.trim()
          ? payload.error.trim()
          : "Article inaccessible.",
      );
      setBodyDoc(null);
      setLiveParticipation(null);
      setLiveArticleResults(null);
      return;
    }
    if (payload.article && typeof payload.article === "object") {
      setBodyDoc(
        /** @type {Record<string, unknown>} */ (payload.article).bodyDoc ??
          null,
      );
    }
    if (payload.participation && typeof payload.participation === "object") {
      setLiveParticipation(payload.participation);
    }
    if (payload.articleResults && typeof payload.articleResults === "object") {
      setLiveArticleResults(
        /** @type {Record<string, object>} */ (payload.articleResults),
      );
    }
    setAccessError(null);
  }, []);

  const title =
    typeof article.title === "string" && article.title.trim()
      ? article.title.trim()
      : "Article";
  const dek =
    typeof article.dek === "string" && article.dek.trim()
      ? article.dek.trim()
      : "";
  const cover =
    typeof article.coverUrl === "string"
      ? resolveApiAssetUrlNullable(article.coverUrl.trim())
      : null;
  const sharePath =
    typeof article.sharePath === "string" && article.sharePath.startsWith("/")
      ? article.sharePath
      : `/e/${encodeURIComponent(slug)}/journal/${encodeURIComponent(messageId)}`;
  const shareUrl = absoluteMiniSiteUrl(sharePath);
  const publishedAt =
    typeof article.publishedAt === "string" ? article.publishedAt : null;
  const dateLabel = publishedAt ? formatNewsDate(publishedAt) : "";

  if (accessError) {
    return (
      <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>
        {accessError}
      </p>
    );
  }

  return (
    <ArticleParticipationProvider
      slug={slug}
      messageId={messageId}
      participation={liveParticipation}
      primaryColor={primaryColor}
      bodyDoc={bodyDoc}
      onPublicArticleResync={onPublicArticleResync}
    >
    <article
      data-testid="journal-article-detail"
      style={{
        // Pleine largeur du conteneur mini-site (marketingContentMaxWidth parent).
        width: "100%",
        maxWidth: "100%",
        margin: "0 auto",
        boxSizing: "border-box",
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: "0.72rem",
          fontWeight: 800,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: accent,
        }}
      >
        Article{dateLabel ? ` · ${dateLabel}` : ""}
      </p>
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover}
          alt=""
          style={{
            display: "block",
            width: "100%",
            marginTop: "0.85rem",
            aspectRatio: "16 / 9",
            objectFit: "cover",
            borderRadius: 16,
            background: "#e2e8f0",
          }}
        />
      ) : null}
      <h1
        style={{
          margin: cover ? "1.05rem 0 0" : "0.45rem 0 0",
          fontSize: "clamp(1.375rem, 2.8vw, 1.625rem)",
          fontWeight: 700,
          letterSpacing: "-0.03em",
          color: "#0f172a",
          lineHeight: 1.25,
        }}
      >
        {formatFrenchDisplayText(title)}
      </h1>
      {dek ? (
        <p
          style={{
            margin: "0.75rem 0 0",
            fontSize: "0.9375rem",
            lineHeight: 1.55,
            color: "#475569",
            fontWeight: 500,
          }}
        >
          {formatFrenchDisplayText(dek)}
        </p>
      ) : null}
      <div
        style={{
          marginTop: "0.85rem",
          display: "flex",
          flexWrap: "wrap",
          gap: "0.55rem",
          alignItems: "center",
        }}
      >
        <MiniSiteShare
          url={shareUrl}
          title={title}
          accent={accent}
          label="Partager"
        />
      </div>
      <div style={{ marginTop: "1.25rem", width: "100%" }}>
        <ArticleBodyInteractiveOrLiveCta
          slug={slug}
          bodyDoc={bodyDoc}
          accent={accent}
          articleResults={liveArticleResults}
        />
      </div>
      {isJournalCommentsVisible(landingPayload) &&
      typeof article?.id === "string" &&
      article.id.trim() ? (
        <section
          aria-label="Commentaires"
          id="commentaires"
          data-testid="article-exchanges-section"
          style={{
            marginTop: "2rem",
            paddingTop: "1.35rem",
            borderTop: "1px solid rgba(15,23,42,0.08)",
          }}
        >
          <h2
            style={{
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              fontSize: "1.15rem",
              fontWeight: 760,
              letterSpacing: "-0.02em",
              color: "#0f172a",
            }}
          >
            <span style={{ color: accent, display: "inline-flex" }}>
              <ExchangesDiscussionIcon size={18} />
            </span>
            Commentaires
          </h2>
          <ExchangesDiscussion
            slug={slug}
            context="ARTICLE"
            articleId={article.id.trim()}
            enabled
            accent={accent}
            returnPath={`/e/${encodeURIComponent(slug)}/journal/${encodeURIComponent(String(messageId || "").trim())}`}
            emptyLabel="Aucun commentaire pour le moment."
          />
        </section>
      ) : null}
    </article>
    </ArticleParticipationProvider>
  );
}

/**
 * Libre-service : blocs interactifs. Live animé : CTA unique « Rejoindre le live ».
 * V1.2 Lot 2 : articleResults pour les graphiques éditoriaux.
 */
function ArticleBodyInteractiveOrLiveCta({
  slug,
  bodyDoc,
  accent,
  articleResults,
}) {
  const ctx = useArticleParticipation();
  const inline = ctx?.articleInlineEnabled === true;
  const showCta = ctx?.showJoinLiveCta === true;
  const joinHref = `/join/${encodeURIComponent(slug)}`;

  return (
    <>
      <ArticleBodyView
        doc={bodyDoc}
        interactiveQuestions={inline}
        articleResults={articleResults}
        resultAccent={accent}
      />
      {showCta ? (
        <div
          data-testid="article-join-live-cta"
          style={{ marginTop: "1.35rem" }}
        >
          <Link
            href={joinHref}
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "0.9rem 1.35rem",
              borderRadius: "999px",
              background: accent,
              color: "#fff",
              fontWeight: 750,
              textDecoration: "none",
            }}
          >
            Rejoindre le live
          </Link>
          <p
            style={{
              margin: "0.65rem 0 0",
              fontSize: "0.9rem",
              color: "#64748b",
              lineHeight: 1.5,
            }}
          >
            La participation se déroule dans la salle interactive.
          </p>
        </div>
      ) : null}
    </>
  );
}

function formatNewsDate(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
