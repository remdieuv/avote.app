"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { resolveApiAssetUrlNullable } from "@/lib/assetUrl";
import {
  LANDING_PHOTO_TOO_HEAVY_MESSAGE,
  prepareLandingPhotoForUpload,
} from "@/lib/compressLandingPhoto";
import { adminContentShellStyle } from "@/lib/adminLayout";
import {
  ARTICLE_BODY_TEXT_MAX,
  ARTICLE_DEK_MAX,
  ARTICLE_STATUS,
  ARTICLE_TITLE_MAX,
  EMPTY_ARTICLE_DOC,
  articleEditorIsDirty,
  articleStatusLabel,
  cloneJson,
  collectArticleResultPollIds,
  countTipTapTextChars,
} from "@/lib/articleEditor";
import { ArticleBodyView } from "@/components/articles/ArticleBodyView";

const ArticleTiptapEditor = dynamic(
  () =>
    import("@/components/articles/ArticleTiptapEditor").then(
      (m) => m.ArticleTiptapEditor,
    ),
  {
    ssr: false,
    loading: () => (
      <p style={{ color: "#64748b", margin: 0 }}>Chargement de l’éditeur…</p>
    ),
  },
);

const PUBLIC_DIFFUSION_HINT =
  "Visibilité publique : un article Publié apparaît dans le Journal du mini-site uniquement si l’onglet Journal est activé. Les brouillons et articles masqués restent privés.";

/**
 * Page de rédaction article (création ou édition).
 * @param {{
 *   eventId: string;
 *   articleId?: string | null;
 * }} props
 */
export function ArticleEditor({ eventId, articleId = null }) {
  const router = useRouter();
  const isNew = !articleId;
  const [loading, setLoading] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [toast, setToast] = useState(/** @type {string | null} */ (null));
  const [mode, setMode] = useState(/** @type {"edit" | "preview"} */ ("edit"));
  const [status, setStatus] = useState(ARTICLE_STATUS.DRAFT);
  const [publishedAt, setPublishedAt] = useState(/** @type {string | null} */ (null));
  const [articleLimit, setArticleLimit] = useState(10);

  const [title, setTitle] = useState("");
  const [dek, setDek] = useState("");
  const [bodyDoc, setBodyDoc] = useState(() => cloneJson(EMPTY_ARTICLE_DOC));
  const [coverUrl, setCoverUrl] = useState(/** @type {string | null} */ (null));
  const [coverPreview, setCoverPreview] = useState(
    /** @type {string | null} */ (null),
  );
  const [currentId, setCurrentId] = useState(
    /** @type {string | null} */ (articleId),
  );
  const [eventPolls, setEventPolls] = useState(
    /** @type {Array<{
     *   id: string;
     *   question?: string | null;
     *   title?: string | null;
     *   type?: string | null;
     *   leadEnabled?: boolean;
     *   status?: string | null;
     *   landingResultHidden?: boolean;
     *   voteCount?: number;
     *   votersCount?: number;
     *   quizRevealed?: boolean;
     *   options?: object[];
     * }> } */ ([]),
  );
  const [articleResults, setArticleResults] = useState(
    /** @type {Record<string, object> | null} */ (null),
  );
  const [eventMeta, setEventMeta] = useState(
    /** @type {{
     *   liveState?: string | null;
     *   isLocked?: boolean;
     *   isLiveConsumed?: boolean | null;
     *   consultationMode?: string | null;
     *   landingKeepResultsAfter?: boolean | null;
     *   selfServiceSelectedPollIds?: string[] | null;
     * } | null} */ (null),
  );

  const [baseline, setBaseline] = useState(() => ({
    title: "",
    dek: "",
    bodyDoc: cloneJson(EMPTY_ARTICLE_DOC),
    coverUrl: /** @type {string | null} */ (null),
  }));

  const pollById = useMemo(() => {
    /** @type {Map<string, (typeof eventPolls)[number]>} */
    const map = new Map();
    for (const p of eventPolls) {
      if (p?.id) map.set(String(p.id), p);
    }
    return map;
  }, [eventPolls]);

  const dirty = useMemo(
    () =>
      articleEditorIsDirty(
        { title, dek, bodyDoc, coverUrl },
        baseline,
      ),
    [title, dek, bodyDoc, coverUrl, baseline],
  );

  const bodyChars = countTipTapTextChars(bodyDoc);
  const listHref = `/admin/events/${encodeURIComponent(eventId)}/landing?section=journal#articles`;

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const applyArticle = useCallback((article, limit) => {
    const t = typeof article.title === "string" ? article.title : "";
    const d = typeof article.dek === "string" ? article.dek : "";
    const doc =
      article.bodyDoc && typeof article.bodyDoc === "object"
        ? cloneJson(article.bodyDoc)
        : cloneJson(EMPTY_ARTICLE_DOC);
    const coverStored =
      typeof article.coverUrlStored === "string" && article.coverUrlStored.trim()
        ? article.coverUrlStored.trim()
        : null;
    const coverDeliverable =
      typeof article.coverUrl === "string" && article.coverUrl.trim()
        ? resolveApiAssetUrlNullable(article.coverUrl.trim())
        : null;
    setTitle(t);
    setDek(d);
    setBodyDoc(doc);
    setCoverUrl(coverStored);
    setCoverPreview(coverDeliverable);
    setStatus(String(article.status || ARTICLE_STATUS.DRAFT));
    setPublishedAt(
      typeof article.publishedAt === "string" ? article.publishedAt : null,
    );
    setCurrentId(String(article.id));
    if (typeof limit === "number") setArticleLimit(limit);
    setBaseline({
      title: t,
      dek: d,
      bodyDoc: cloneJson(doc),
      coverUrl: coverStored,
    });
  }, []);

  useEffect(() => {
    if (isNew || !articleId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(articleId)}`,
          { cache: "no-store" },
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setError(
            typeof body?.error === "string"
              ? body.error
              : "Article introuvable.",
          );
          return;
        }
        applyArticle(body.article, body.articleLimit);
        setError(null);
      } catch {
        if (!cancelled) setError("Impossible de charger l’article.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyArticle, articleId, eventId, isNew]);

  // Catalogue questions de l’événement (réutilisation GET régie, scope=live).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}?scope=live`,
          { cache: "no-store" },
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        const polls = Array.isArray(body.polls) ? body.polls : [];
        setEventMeta({
          liveState:
            typeof body.liveState === "string" ? body.liveState : null,
          isLocked: Boolean(body.isLocked),
          isLiveConsumed:
            body.isLiveConsumed == null ? null : Boolean(body.isLiveConsumed),
          consultationMode:
            typeof body.consultationMode === "string"
              ? body.consultationMode
              : null,
          landingKeepResultsAfter:
            body.landingKeepResultsAfter == null
              ? null
              : Boolean(body.landingKeepResultsAfter),
          selfServiceSelectedPollIds: Array.isArray(
            body.selfServiceSelectedPollIds,
          )
            ? body.selfServiceSelectedPollIds
                .map((x) => String(x || "").trim())
                .filter(Boolean)
            : [],
        });
        setEventPolls(
          polls
            .filter((p) => p && typeof p.id === "string")
            .map((p) => ({
              id: String(p.id),
              question: typeof p.question === "string" ? p.question : null,
              title: typeof p.title === "string" ? p.title : null,
              type: typeof p.type === "string" ? p.type : null,
              leadEnabled: Boolean(p.leadEnabled),
              status: typeof p.status === "string" ? p.status : null,
              landingResultHidden: Boolean(p.landingResultHidden),
              // Agrégats régie — nécessaires si le fetch article-results échoue.
              voteCount: Number(p.voteCount) || 0,
              votersCount:
                Number(p.votersCount) > 0 ? Number(p.votersCount) : undefined,
              quizRevealed: Boolean(p.quizRevealed),
              options: Array.isArray(p.options)
                ? p.options.map((o) => ({
                    id: o?.id != null ? String(o.id) : "",
                    label: typeof o?.label === "string" ? o.label : "",
                    order: typeof o?.order === "number" ? o.order : 0,
                    votes: Number(o?.votes ?? o?.voteCount) || 0,
                    voteCount: Number(o?.voteCount ?? o?.votes) || 0,
                    isCorrect: Boolean(o?.isCorrect),
                  }))
                : [],
            })),
        );
      } catch {
        /* catalogue optionnel pour l’éditeur */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  // Agrégats réels pour l’aperçu privé (même pipeline que le public).
  useEffect(() => {
    const ids = collectArticleResultPollIds(bodyDoc);
    if (!eventId || ids.length === 0) {
      setArticleResults(null);
      return;
    }
    let cancelled = false;
    const qs = encodeURIComponent(ids.join(","));
    (async () => {
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/article-results?pollIds=${qs}`,
          { cache: "no-store" },
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        setArticleResults(
          body.articleResults && typeof body.articleResults === "object"
            ? body.articleResults
            : null,
        );
      } catch {
        /* fallback : buildArticleResultViewModelFromPoll via pollById */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, bodyDoc]);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function confirmLeave() {
    if (!dirty) return true;
    return window.confirm(
      "Des modifications ne sont pas enregistrées. Quitter quand même ?",
    );
  }

  async function saveDraft() {
    const t = title.trim();
    if (!t) {
      setError(`Titre obligatoire (max ${ARTICLE_TITLE_MAX} caractères).`);
      return null;
    }
    if (bodyChars > ARTICLE_BODY_TEXT_MAX) {
      setError(`Corps limité à ${ARTICLE_BODY_TEXT_MAX} caractères.`);
      return null;
    }
    setBusy(true);
    setError(null);
    try {
      const payload = {
        title: t,
        dek: dek.trim() || null,
        bodyDoc,
      };
      let res;
      if (!currentId) {
        res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
      } else {
        res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(currentId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : "Enregistrement impossible.",
        );
        return null;
      }
      applyArticle(body.article, body.articleLimit);
      showToast("Brouillon enregistré");
      if (!currentId && body.article?.id) {
        router.replace(
          `/admin/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(String(body.article.id))}`,
        );
      }
      return body.article;
    } catch {
      setError("Enregistrement impossible.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function uploadCover(file) {
    let id = currentId;
    if (!id) {
      const created = await saveDraft();
      if (!created?.id) return;
      id = String(created.id);
    }
    setBusy(true);
    setError(null);
    try {
      /** prepareLandingPhotoForUpload renvoie un File (comme Galerie / partenaires). */
      let prepared;
      try {
        prepared = await prepareLandingPhotoForUpload(file);
      } catch {
        setError(LANDING_PHOTO_TOO_HEAVY_MESSAGE);
        return;
      }
      const fd = new FormData();
      fd.append("file", prepared, prepared.name || "cover.jpg");
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(id)}/cover`,
        { method: "POST", body: fd },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : "Upload couverture impossible.",
        );
        return;
      }
      applyArticle(body.article, body.articleLimit);
      showToast("Couverture enregistrée");
    } catch (e) {
      setError(
        typeof e?.message === "string" && e.message.trim()
          ? e.message
          : "Upload couverture impossible.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeCover() {
    if (!currentId) {
      setCoverUrl(null);
      setCoverPreview(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(currentId)}/cover`,
        { method: "DELETE" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : "Suppression impossible.",
        );
        return;
      }
      applyArticle(body.article, body.articleLimit);
      showToast("Couverture retirée");
    } catch {
      setError("Suppression couverture impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    const saved = dirty || !currentId ? await saveDraft() : { id: currentId };
    if (!saved?.id) return;
    setBusy(true);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(String(saved.id))}/publish`,
        { method: "POST", headers: { "Content-Type": "application/json" } },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : "Publication impossible.",
        );
        return;
      }
      applyArticle(body.article, body.articleLimit);
      showToast(
        status === ARTICLE_STATUS.HIDDEN
          ? "Article republié"
          : "Article publié",
      );
    } catch {
      setError("Publication impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function hide() {
    if (!currentId) return;
    if (dirty) {
      const saved = await saveDraft();
      if (!saved) return;
    }
    setBusy(true);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(currentId)}/hide`,
        { method: "POST", headers: { "Content-Type": "application/json" } },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : "Masquage impossible.",
        );
        return;
      }
      applyArticle(body.article, body.articleLimit);
      showToast("Article masqué");
    } catch {
      setError("Masquage impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function removeArticle() {
    if (!currentId) {
      if (confirmLeave()) router.push(listHref, { scroll: false });
      return;
    }
    if (
      !window.confirm(
        "Supprimer définitivement cet article ? Une place de quota sera libérée.",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/articles/${encodeURIComponent(currentId)}`,
        { method: "DELETE" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof body?.error === "string" ? body.error : "Suppression impossible.",
        );
        return;
      }
      setBaseline({
        title,
        dek,
        bodyDoc: cloneJson(bodyDoc),
        coverUrl,
      });
      router.push(listHref, { scroll: false });
    } catch {
      setError("Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  const shell = adminContentShellStyle({
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  });

  if (loading) {
    return (
      <main style={shell}>
        <p style={{ color: "#64748b" }}>Chargement…</p>
      </main>
    );
  }

  return (
    <main style={shell} data-testid="article-editor-page">
      <div
        style={{
          maxWidth: 1080,
          margin: "0 auto",
          width: "100%",
        }}
      >
        <p style={{ margin: "0 0 0.65rem" }}>
          <Link
            href={listHref}
            scroll={false}
            onClick={(e) => {
              if (!confirmLeave()) e.preventDefault();
            }}
            style={{
              color: "#0f766e",
              fontWeight: 700,
              textDecoration: "none",
              fontSize: "0.9rem",
            }}
            data-testid="article-back-to-articles"
          >
            ← Retour aux articles
          </Link>
        </p>

        <header
          style={{
            marginBottom: "0.85rem",
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: "clamp(1.4rem, 2.4vw, 1.7rem)",
              fontWeight: 780,
              letterSpacing: "-0.03em",
              color: "#0f172a",
            }}
          >
            {isNew && !currentId ? "Nouvel article" : "Rédiger un article"}
          </h1>
          <p style={{ margin: "0.35rem 0 0", color: "#64748b", fontSize: "0.88rem" }}>
            Statut : <strong>{articleStatusLabel(status)}</strong>
            {publishedAt
              ? ` · 1ʳᵉ publication ${new Date(publishedAt).toLocaleString("fr-FR")}`
              : ""}
            {" · "}
            Quota événement : {articleLimit} max
          </p>
          <p
            style={{
              margin: "0.55rem 0 0",
              fontSize: "0.82rem",
              color: "#334155",
              background: "#f0fdfa",
              border: "1px solid #99f6e4",
              borderRadius: 10,
              padding: "0.5rem 0.7rem",
            }}
          >
            {PUBLIC_DIFFUSION_HINT}
          </p>
        </header>

        <div
          data-testid="article-actions-bar"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 8,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.55rem",
            marginBottom: "0.9rem",
            padding: "0.55rem 0.65rem",
            borderRadius: 12,
            border: "1px solid #ccfbf1",
            background: "rgba(240,253,250,0.96)",
            backdropFilter: "blur(8px)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "0.8rem",
              fontWeight: 700,
              color: dirty ? "#b45309" : "#0f766e",
            }}
            data-testid="article-save-state"
          >
            {dirty ? "Modifications non enregistrées" : "Article enregistré"}
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.4rem",
              alignItems: "center",
            }}
          >
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode(mode === "edit" ? "preview" : "edit")}
              style={btnSecondary}
            >
              {mode === "edit" ? "Prévisualiser" : "Revenir à l’édition"}
            </button>
            <button
              type="button"
              disabled={busy || !dirty}
              onClick={() => void saveDraft()}
              style={{
                ...btnPrimary,
                opacity: busy || !dirty ? 0.65 : 1,
              }}
            >
              Enregistrer
            </button>
            {status !== ARTICLE_STATUS.PUBLISHED ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void publish()}
                style={btnPrimary}
              >
                {status === ARTICLE_STATUS.HIDDEN ? "Republier" : "Publier"}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void hide()}
                style={btnSecondary}
              >
                Masquer
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void removeArticle()}
              style={btnDanger}
            >
              Supprimer
            </button>
          </div>
        </div>

        {toast ? (
          <p
            style={{
              margin: "0 0 0.85rem",
              padding: "0.55rem 0.75rem",
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              borderRadius: 10,
              color: "#065f46",
              fontWeight: 650,
              fontSize: "0.88rem",
            }}
          >
            {toast}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            style={{
              margin: "0 0 0.85rem",
              color: "#b91c1c",
              fontWeight: 650,
            }}
          >
            {error}
          </p>
        ) : null}

        {mode === "preview" ? (
          <ArticlePreviewPanel
            title={title}
            dek={dek}
            bodyDoc={bodyDoc}
            coverPreview={coverPreview}
            pollById={pollById}
            articleResults={articleResults}
          />
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
              width: "100%",
            }}
          >
            <section style={{ ...fieldCard, padding: 0, overflow: "hidden" }}>
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: coverPreview ? "16 / 9" : undefined,
                  height: coverPreview ? undefined : 136,
                  maxHeight: coverPreview ? undefined : 150,
                  background: coverPreview
                    ? "#0f172a"
                    : "linear-gradient(145deg, #f0fdfa 0%, #e2e8f0 100%)",
                  borderBottom: coverPreview ? "1px solid #e2e8f0" : "none",
                }}
                data-testid="article-cover-zone"
                data-cover-state={coverPreview ? "filled" : "empty"}
              >
                {coverPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={coverPreview}
                    alt=""
                    style={{
                      display: "block",
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      flexDirection: "row",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.55rem 0.85rem",
                      padding: "0.75rem 1rem",
                      textAlign: "center",
                      color: "#64748b",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.88rem",
                          fontWeight: 700,
                          color: "#0f766e",
                        }}
                      >
                        Image de couverture
                      </p>
                      <p
                        style={{
                          margin: "0.2rem 0 0",
                          fontSize: "0.78rem",
                          maxWidth: 280,
                        }}
                      >
                        Format 16:9 recommandé · facultatif
                      </p>
                    </div>
                    <label
                      style={{
                        ...btnSecondary,
                        display: "inline-block",
                        cursor: busy ? "not-allowed" : "pointer",
                        background: "#fff",
                      }}
                    >
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        style={{ display: "none" }}
                        disabled={busy}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (f) void uploadCover(f);
                        }}
                      />
                      Ajouter une couverture
                    </label>
                  </div>
                )}
              </div>
              {coverPreview ? (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.45rem",
                    padding: "0.75rem 1rem",
                  }}
                >
                  <label
                    style={{
                      ...btnSecondary,
                      display: "inline-block",
                      cursor: busy ? "not-allowed" : "pointer",
                    }}
                  >
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      style={{ display: "none" }}
                      disabled={busy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void uploadCover(f);
                      }}
                    />
                    Remplacer
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeCover()}
                    style={btnDanger}
                  >
                    Supprimer
                  </button>
                </div>
              ) : null}
            </section>

            <section style={fieldCard}>
              <label style={labelStyle} htmlFor="article-title">
                Titre
              </label>
              <input
                id="article-title"
                type="text"
                value={title}
                maxLength={ARTICLE_TITLE_MAX}
                disabled={busy}
                onChange={(e) =>
                  setTitle(e.target.value.slice(0, ARTICLE_TITLE_MAX))
                }
                placeholder="Titre de l’article"
                style={inputStyle}
              />
              <p style={counterStyle}>
                {title.trim().length}/{ARTICLE_TITLE_MAX}
              </p>
            </section>

            <section style={fieldCard}>
              <label style={labelStyle} htmlFor="article-dek">
                Chapô (facultatif)
              </label>
              <textarea
                id="article-dek"
                value={dek}
                maxLength={ARTICLE_DEK_MAX}
                disabled={busy}
                rows={3}
                onChange={(e) => setDek(e.target.value.slice(0, ARTICLE_DEK_MAX))}
                placeholder="Court chapeau d’introduction…"
                style={{ ...inputStyle, resize: "vertical", minHeight: "4.5rem" }}
              />
              <p style={counterStyle}>
                {dek.trim().length}/{ARTICLE_DEK_MAX}
              </p>
            </section>

            <section style={fieldCard}>
              <label style={labelStyle}>Corps</label>
              <div
                style={{
                  marginTop: "0.45rem",
                  border: "1px solid #cbd5e1",
                  borderRadius: 12,
                  padding: "0.55rem 0.75rem 0.85rem",
                  background: "#fff",
                }}
              >
                <ArticleTiptapEditor
                  value={bodyDoc}
                  disabled={busy}
                  polls={eventPolls}
                  eventMeta={eventMeta}
                  onChange={(doc) => setBodyDoc(doc)}
                />
              </div>
              <p
                style={{
                  ...counterStyle,
                  color: bodyChars > ARTICLE_BODY_TEXT_MAX ? "#b91c1c" : "#94a3b8",
                }}
              >
                {bodyChars}/{ARTICLE_BODY_TEXT_MAX} caractères de texte
              </p>
            </section>
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 640px) {
          [data-testid="article-actions-bar"] {
            position: sticky;
            top: 0;
            padding: 0.45rem 0.5rem !important;
          }
          [data-testid="article-actions-bar"] button,
          [data-testid="article-actions-bar"] label {
            padding: 0.42rem 0.65rem !important;
            font-size: 0.78rem !important;
          }
          [data-testid="article-cover-zone"][data-cover-state="empty"] {
            height: 108px !important;
            max-height: 120px !important;
          }
        }
      `}</style>
    </main>
  );
}

function ArticlePreviewPanel({
  title,
  dek,
  bodyDoc,
  coverPreview,
  pollById,
  articleResults = null,
}) {
  return (
    <article
      data-testid="article-private-preview"
      style={{
        maxWidth: 1080,
        margin: "0 auto",
        width: "100%",
        padding: "0.5rem 0 2rem",
        boxSizing: "border-box",
      }}
    >
      <p
        style={{
          margin: "0 0 0.85rem",
          fontSize: "0.72rem",
          fontWeight: 800,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: "#94a3b8",
        }}
      >
        Aperçu privé — non public
      </p>
      {coverPreview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverPreview}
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
        {title.trim() || "Sans titre"}
      </h1>
      {dek.trim() ? (
        <p
          style={{
            margin: "0.85rem 0 0",
            fontSize: "1.08rem",
            lineHeight: 1.55,
            color: "#475569",
            fontWeight: 500,
          }}
        >
          {dek.trim()}
        </p>
      ) : null}
      <div style={{ marginTop: "1.25rem" }}>
        <ArticleBodyView
          doc={bodyDoc}
          showQuestionBlocks
          showResultBlocks
          questionPreviewMode
          pollById={pollById}
          articleResults={articleResults}
        />
      </div>
    </article>
  );
}

const fieldCard = {
  background: "#fff",
  border: "1px solid #e2e8f0",
  borderRadius: 16,
  padding: "1rem 1.1rem",
};

const labelStyle = {
  display: "block",
  fontSize: "0.72rem",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "#64748b",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  marginTop: "0.45rem",
  padding: "0.65rem 0.75rem",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  fontSize: "1rem",
  color: "#0f172a",
  fontFamily: "inherit",
};

const counterStyle = {
  margin: "0.35rem 0 0",
  fontSize: "0.72rem",
  color: "#94a3b8",
};

const btnPrimary = {
  padding: "0.5rem 0.9rem",
  borderRadius: 10,
  border: "none",
  background: "#0f766e",
  color: "#fff",
  fontWeight: 700,
  fontSize: "0.86rem",
  cursor: "pointer",
  fontFamily: "inherit",
};

const btnSecondary = {
  padding: "0.48rem 0.85rem",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#334155",
  fontWeight: 650,
  fontSize: "0.84rem",
  cursor: "pointer",
  fontFamily: "inherit",
};

const btnDanger = {
  padding: "0.48rem 0.85rem",
  borderRadius: 10,
  border: "1px solid #fecaca",
  background: "#fff",
  color: "#b91c1c",
  fontWeight: 700,
  fontSize: "0.84rem",
  cursor: "pointer",
  fontFamily: "inherit",
};
