"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { LANDING_CAPTION_MAX } from "@/lib/landingEventPresentation";
import { ArticlesAdminPanel } from "@/components/articles/ArticlesAdminPanel";

const MESSAGE_MAX = 500;
const TITLE_MAX = 120;

/**
 * Admin Landing — Fil de l’événement (actualités Journal, Moments, résultats).
 * Réutilise les API messages ; photos gérées via callbacks parent.
 *
 * @param {{
 *   eventId: string;
 *   photos: { id: string; url: string; createdAt?: string; caption?: string | null }[];
 *   photosMax?: number;
 *   photoBusy?: boolean;
 *   onAddPhotos?: (files: File[]) => void | Promise<void>;
 *   onRemovePhoto?: (photoId: string) => void | Promise<void>;
 *   onPhotoCaptionSaved?: (photoId: string, caption: string | null) => void;
 *   closedPolls?: {
 *     id: string;
 *     question?: string;
 *     title?: string;
 *     status?: string;
 *     type?: string;
 *     leadEnabled?: boolean;
 *     landingResultHidden?: boolean;
 *   }[];
 *   onToast?: (msg: string) => void;
 *   onChanged?: () => void;
 *   cardStyle?: Record<string, string | number>;
 *   btnPrimaryStyle?: Record<string, string | number>;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 *   panelMode?: "full" | "journal" | "results";
 *   journalTab?: "actualites" | "moments" | null;
 *   composeDefaultCollapsed?: boolean;
 *   hideArticles?: boolean;
 *   hideResults?: boolean;
 *   onNewsCount?: (count: number) => void;
 *   miniSiteTabResults?: boolean;
 * }} props
 */
export function LandingFeedAdminPanel({
  eventId,
  photos = [],
  photosMax = 50,
  photoBusy = false,
  onAddPhotos,
  onRemovePhoto,
  onPhotoCaptionSaved,
  closedPolls = [],
  onToast,
  onChanged,
  cardStyle,
  btnPrimaryStyle,
  btnSecondaryStyle,
  hintStyle,
  panelMode = "full",
  journalTab = null,
  composeDefaultCollapsed = false,
  hideArticles = false,
  hideResults = false,
  onNewsCount,
  miniSiteTabResults = false,
}) {
  const mode = panelMode === "journal" || panelMode === "results" ? panelMode : "full";
  const tab = journalTab === "actualites" || journalTab === "moments" ? journalTab : null;
  const showMoments = mode === "full" || mode === "journal"
    ? !tab || tab === "moments"
    : false;
  const showNews = mode === "full" || mode === "journal"
    ? !tab || tab === "actualites"
    : false;
  const showJournalBlocks = showMoments || showNews;
  const showResultsBlock =
    (mode === "full" || mode === "results") && !hideResults;
  const [composeOpen, setComposeOpen] = useState(!composeDefaultCollapsed);
  const [messages, setMessages] = useState(
    /** @type {{ id: string; title: string | null; body: string; imageUrl: string | null; imageUrlStored: string | null; hidden: boolean; createdAt: string }[]} */ (
      []
    ),
  );
  /** Évite d’émettre onNewsCount(0) avant le premier chargement (flash compteur). */
  const [messagesReady, setMessagesReady] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draft, setDraft] = useState("");
  const [draftImageUrl, setDraftImageUrl] = useState(
    /** @type {string | null} */ (null),
  );
  const [draftImagePreview, setDraftImagePreview] = useState(
    /** @type {string | null} */ (null),
  );
  const [editingId, setEditingId] = useState(/** @type {string | null} */ (null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [resultBusyId, setResultBusyId] = useState(
    /** @type {string | null} */ (null),
  );
  const [pollHidden, setPollHidden] = useState(
    /** @type {Record<string, boolean>} */ ({}),
  );
  /** Brouillons légendes Moments (id → texte). */
  const [captionDrafts, setCaptionDrafts] = useState(
    /** @type {Record<string, string>} */ ({}),
  );
  const [captionBusyId, setCaptionBusyId] = useState(
    /** @type {string | null} */ (null),
  );
  const [bulkResultsBusy, setBulkResultsBusy] = useState(false);

  useEffect(() => {
    /** @type {Record<string, string>} */
    const next = {};
    for (const ph of photos) {
      const id = String(ph.id || "");
      if (!id) continue;
      next[id] =
        typeof ph.caption === "string" && ph.caption.trim()
          ? ph.caption.trim()
          : "";
    }
    setCaptionDrafts(next);
  }, [photos]);

  useEffect(() => {
    /** @type {Record<string, boolean>} */
    const next = {};
    for (const p of closedPolls) {
      next[String(p.id)] = Boolean(p.landingResultHidden);
    }
    setPollHidden(next);
  }, [closedPolls]);

  const loadMessages = useCallback(async () => {
    if (!eventId) return;
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        setMessages([]);
        setMessagesReady(true);
        return;
      }
      const data = await res.json();
      const rows = Array.isArray(data?.messages) ? data.messages : [];
      setMessages(
        rows.map((m) => ({
          id: String(m.id),
          title:
            typeof m.title === "string" && m.title.trim()
              ? m.title.trim()
              : null,
          body: String(m.body || ""),
          imageUrl:
            typeof m.imageUrl === "string" && m.imageUrl.trim()
              ? m.imageUrl.trim()
              : null,
          imageUrlStored:
            typeof m.imageUrlStored === "string" && m.imageUrlStored.trim()
              ? m.imageUrlStored.trim()
              : null,
          hidden: Boolean(m.hidden),
          createdAt: typeof m.createdAt === "string" ? m.createdAt : "",
        })),
      );
      setMessagesReady(true);
    } catch {
      setMessagesReady(true);
    }
  }, [eventId]);

  function resetDraft() {
    setDraftTitle("");
    setDraft("");
    setDraftImageUrl(null);
    setDraftImagePreview(null);
    setEditingId(null);
  }

  async function uploadJournalImage(file) {
    if (!eventId || !file || busy) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages/upload-image`,
        { method: "POST", body: fd },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : "Upload impossible.",
        );
      }
      const stored =
        typeof data.imageUrl === "string" && data.imageUrl.trim()
          ? data.imageUrl.trim()
          : null;
      const preview =
        typeof data.url === "string" && data.url.trim()
          ? data.url.trim()
          : stored;
      setDraftImageUrl(stored);
      setDraftImagePreview(preview);
      onToast?.("Image ajoutée");
    } catch (e) {
      setError(e?.message || "Upload impossible.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    // Compteur Journal : uniquement après un chargement fiable (pas l’état initial []).
    if (!messagesReady) return;
    onNewsCount?.(messages.length);
  }, [messages, messagesReady, onNewsCount]);

  const timeline = useMemo(() => {
    /** @type {{ key: string; type: "photo" | "message"; at: number; photo?: object; message?: object }[]} */
    const items = [];
    if (showMoments) {
      for (const ph of photos) {
        items.push({
          key: `photo:${ph.id}`,
          type: "photo",
          at: Date.parse(ph.createdAt || "") || 0,
          photo: ph,
        });
      }
    }
    if (showNews) {
      for (const m of messages) {
        items.push({
          key: `message:${m.id}`,
          type: "message",
          at: Date.parse(m.createdAt || "") || 0,
          message: m,
        });
      }
    }
    items.sort((a, b) => b.at - a.at);
    return items;
  }, [photos, messages, showMoments, showNews]);

  const resultRows = useMemo(() => {
    return (closedPolls || []).filter((p) => {
      const type = String(p?.type || "").toUpperCase();
      if (type === "CONTEST_ENTRY") return true;
      return !p?.leadEnabled;
    });
  }, [closedPolls]);

  const resultCounters = useMemo(() => {
    let visible = 0;
    let hidden = 0;
    for (const p of resultRows) {
      const pid = String(p.id);
      if (Boolean(pollHidden[pid])) hidden += 1;
      else visible += 1;
    }
    return {
      available: resultRows.length,
      visible,
      hidden,
    };
  }, [pollHidden, resultRows]);

  const shell = cardStyle || {
    background: "#fff",
    borderRadius: "14px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 1px 3px rgba(15, 23, 42, 0.06)",
    padding: "1.15rem 1.2rem",
    boxSizing: "border-box",
  };
  const primary = btnPrimaryStyle || {
    padding: "0.5rem 0.95rem",
    fontSize: "0.84rem",
    fontWeight: 700,
    borderRadius: "10px",
    border: "none",
    background: "linear-gradient(180deg, #2563eb, #1d4ed8)",
    color: "#fff",
    cursor: "pointer",
  };
  const secondary = btnSecondaryStyle || {
    padding: "0.35rem 0.65rem",
    fontSize: "0.72rem",
    fontWeight: 700,
    borderRadius: "999px",
    border: "1px solid #cbd5e1",
    background: "#fff",
    color: "#475569",
    cursor: "pointer",
  };
  const hint = hintStyle || {
    margin: "0 0 0.65rem",
    fontSize: "0.72rem",
    color: "#64748b",
    lineHeight: 1.45,
  };

  function mapMessageFromApi(data, fallbackBody) {
    return {
      id: String(data.id),
      title:
        typeof data.title === "string" && data.title.trim()
          ? data.title.trim()
          : null,
      body: String(data.body || fallbackBody || ""),
      imageUrl:
        typeof data.imageUrl === "string" && data.imageUrl.trim()
          ? data.imageUrl.trim()
          : null,
      imageUrlStored:
        typeof data.imageUrlStored === "string" && data.imageUrlStored.trim()
          ? data.imageUrlStored.trim()
          : null,
      hidden: Boolean(data.hidden),
      createdAt:
        typeof data.createdAt === "string"
          ? data.createdAt
          : new Date().toISOString(),
    };
  }

  async function publishMessage() {
    const body = draft.trim().slice(0, MESSAGE_MAX);
    if (!body || !eventId || busy) return;
    const title = draftTitle.trim().slice(0, TITLE_MAX);
    setBusy(true);
    setError(null);
    try {
      if (editingId) {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages/${encodeURIComponent(editingId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: title || null,
              body,
              imageUrl: draftImageUrl,
            }),
          },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof data?.error === "string"
              ? data.error
              : "Mise à jour impossible.",
          );
        }
        const mapped = mapMessageFromApi(data, body);
        setMessages((prev) =>
          prev.map((m) => (m.id === editingId ? { ...m, ...mapped } : m)),
        );
        resetDraft();
        onToast?.("Actualité mise à jour");
        onChanged?.();
        return;
      }
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title || null,
            body,
            imageUrl: draftImageUrl,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : "Publication impossible.",
        );
      }
      setMessages((prev) => [mapMessageFromApi(data, body), ...prev]);
      resetDraft();
      onToast?.("Actualité publiée");
      onChanged?.();
    } catch (e) {
      setError(e?.message || "Publication impossible.");
    } finally {
      setBusy(false);
    }
  }

  function startEditMessage(m) {
    setEditingId(m.id);
    setDraftTitle(m.title || "");
    setDraft(m.body || "");
    setDraftImageUrl(m.imageUrlStored || null);
    setDraftImagePreview(m.imageUrl || null);
    setComposeOpen(true);
  }

  async function setMessageHidden(messageId, hidden) {
    if (!eventId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages/${encodeURIComponent(messageId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hidden }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : "Mise à jour impossible.",
        );
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, hidden: Boolean(data.hidden) } : m,
        ),
      );
      onToast?.(hidden ? "Message masqué" : "Message réaffiché");
      onChanged?.();
    } catch (e) {
      setError(e?.message || "Mise à jour impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function removeMessage(messageId) {
    if (!eventId || busy) return;
    if (!window.confirm("Supprimer ce message du mini-site ?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/messages/${encodeURIComponent(messageId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          typeof data?.error === "string" ? data.error : "Suppression impossible.",
        );
      }
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      onToast?.("Message supprimé");
      onChanged?.();
    } catch (e) {
      setError(e?.message || "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleResultHidden(pollId, hidden, opts = {}) {
    if (!eventId || !pollId || resultBusyId) return false;
    const silent = Boolean(opts.silent);
    setResultBusyId(pollId);
    setError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/polls/${encodeURIComponent(pollId)}/landing-result`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hidden: Boolean(hidden) }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : "Mise à jour impossible.",
        );
      }
      setPollHidden((prev) => ({
        ...prev,
        [pollId]: Boolean(data.landingResultHidden),
      }));
      if (!silent) {
        onToast?.(
          hidden
            ? "Résultat masqué (mini-site et onglet Résultats)"
            : "Résultat visible (mini-site et onglet Résultats)",
        );
        onChanged?.();
      }
      return true;
    } catch (e) {
      if (!silent) setError(e?.message || "Mise à jour impossible.");
      return false;
    } finally {
      setResultBusyId(null);
    }
  }

  async function bulkSetResultsHidden(hidden) {
    if (!eventId || bulkResultsBusy || resultBusyId) return;
    const targets = resultRows.filter((p) => {
      const pid = String(p.id);
      return Boolean(pollHidden[pid]) !== Boolean(hidden);
    });
    if (targets.length === 0) {
      onToast?.(hidden ? "Tous les résultats sont déjà masqués" : "Tous les résultats sont déjà visibles");
      return;
    }
    setBulkResultsBusy(true);
    setError(null);
    let okCount = 0;
    try {
      for (const p of targets) {
        const ok = await toggleResultHidden(String(p.id), Boolean(hidden), {
          silent: true,
        });
        if (ok) okCount += 1;
      }
      onToast?.(
        hidden
          ? `${okCount} résultat${okCount > 1 ? "s" : ""} masqué${okCount > 1 ? "s" : ""}`
          : `${okCount} résultat${okCount > 1 ? "s" : ""} affiché${okCount > 1 ? "s" : ""}`,
      );
      onChanged?.();
    } finally {
      setBulkResultsBusy(false);
    }
  }

  async function savePhotoCaption(photoId, overrideText) {
    if (!eventId || !photoId || captionBusyId) return;
    const draft =
      overrideText !== undefined
        ? String(overrideText)
        : String(captionDrafts[photoId] ?? "");
    const existing = photos.find((p) => String(p.id) === String(photoId));
    const current =
      typeof existing?.caption === "string" && existing.caption.trim()
        ? existing.caption.trim()
        : "";
    const next = draft.trim();
    if (next === current) {
      onToast?.("Légende à jour");
      return;
    }
    setCaptionBusyId(photoId);
    setError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/landing/photos/${encodeURIComponent(photoId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ caption: next === "" ? null : next }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : "Légende non enregistrée.",
        );
      }
      const saved =
        typeof data.caption === "string" && data.caption.trim()
          ? data.caption.trim()
          : null;
      setCaptionDrafts((prev) => ({
        ...prev,
        [photoId]: saved || "",
      }));
      onPhotoCaptionSaved?.(photoId, saved);
      onToast?.(saved ? "Légende enregistrée" : "Légende retirée");
      onChanged?.();
    } catch (e) {
      setError(e?.message || "Légende non enregistrée.");
    } finally {
      setCaptionBusyId(null);
    }
  }

  const atMaxPhotos = photos.length >= photosMax;
  const actionsLocked = busy || photoBusy;

  const heading =
    mode === "journal"
      ? "Journal"
      : mode === "results"
        ? "Visibilité des résultats"
        : "Fil de l'événement";
  const headingHint =
    mode === "journal"
      ? `Actualités courtes, articles éditoriaux et Moments live. Photos Moments ${photos.length}/${photosMax}.`
      : mode === "results"
        ? "Questions terminées (hors Lead CRM). Le masquage s’applique au mini-site Accueil et à l’onglet public Résultats — distinct de l’activation de l’onglet dans Configuration générale."
        : `Actualités courtes, articles éditoriaux, Moments live et résultats terminés. Photos Moments ${photos.length}/${photosMax}.`;

  return (
    <section
      style={shell}
      data-testid="landing-feed-admin"
      data-panel-mode={mode}
      data-journal-tab={tab || undefined}
    >
      {!tab ? (
        <>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              marginBottom: "0.45rem",
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: "0.72rem",
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#64748b",
              }}
            >
              {heading}
            </h2>
          </div>
          <p style={hint}>{headingHint}</p>
        </>
      ) : null}

      {showJournalBlocks ? (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.75rem",
          marginBottom: "0.85rem",
        }}
      >
        {showMoments ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <p style={{ ...hint, margin: 0 }}>
            Photos Moments {photos.length}/{photosMax}.
          </p>
          <label
            style={{
              ...primary,
              display: "inline-block",
              cursor:
                actionsLocked || atMaxPhotos || !onAddPhotos
                  ? "not-allowed"
                  : "pointer",
              opacity: actionsLocked || atMaxPhotos || !onAddPhotos ? 0.65 : 1,
            }}
          >
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              style={{ display: "none" }}
              disabled={actionsLocked || atMaxPhotos || !onAddPhotos}
              onChange={(e) => {
                const raw = e.target.files;
                const files = raw?.length ? Array.from(raw) : [];
                e.target.value = "";
                if (files.length) void onAddPhotos?.(files);
              }}
            />
            {photoBusy ? "Publication…" : "Publier une photo"}
          </label>
        </div>
        ) : null}

        {showNews ? (
        <>
        {!composeOpen ? (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "flex-end",
              gap: "0.5rem",
            }}
          >
            <button
              type="button"
              style={primary}
              onClick={() => setComposeOpen(true)}
              data-testid="journal-news-compose-open"
            >
              + Nouvelle actualité
            </button>
          </div>
        ) : (
        <div
          style={{
            border: "1px solid #e2e8f0",
            borderRadius: 12,
            padding: "0.85rem 0.95rem",
            background: "#f8fafc",
          }}
          data-testid="journal-news-compose"
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              marginBottom: "0.45rem",
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "0.78rem",
                fontWeight: 800,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "#64748b",
              }}
            >
              Actualités
            </p>
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#0f766e",
                background: "#ecfdf5",
                border: "1px solid #a7f3d0",
                borderRadius: "999px",
                padding: "0.22rem 0.55rem",
              }}
              title="Les actualités et photos Moments sont visibles dès publication. Les articles brouillon restent privés."
            >
              En ligne dès l’ajout
            </span>
          </div>
          <p
            style={{
              margin: "0 0 0.55rem",
              fontSize: "0.8rem",
              color: "#64748b",
              lineHeight: 1.4,
            }}
          >
            Message court (texte simple), visible dès publication. Pour un
            contenu enrichi avec brouillon, utilisez « Rédiger un article »
            ci-dessous.
          </p>
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value.slice(0, TITLE_MAX))}
            placeholder="Titre de l’actualité (facultatif)"
            disabled={busy}
            style={{
              width: "100%",
              boxSizing: "border-box",
              marginBottom: "0.4rem",
              padding: "0.5rem 0.65rem",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              fontSize: "0.84rem",
              color: "#0f172a",
              fontFamily: "inherit",
            }}
          />
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MESSAGE_MAX))}
            rows={3}
            placeholder="Texte de l’actualité (ex. Merci d’être venus)…"
            disabled={busy}
            style={{
              width: "100%",
              boxSizing: "border-box",
              resize: "vertical",
              minHeight: "4rem",
              padding: "0.55rem 0.65rem",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              fontSize: "0.84rem",
              lineHeight: 1.4,
              color: "#0f172a",
              fontFamily: "inherit",
            }}
          />
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.5rem",
              marginTop: "0.45rem",
            }}
          >
            <label
              style={{
                ...secondary,
                display: "inline-block",
                cursor: busy ? "not-allowed" : "pointer",
                opacity: busy ? 0.65 : 1,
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
                  if (f) void uploadJournalImage(f);
                }}
              />
              Image facultative
            </label>
            {draftImagePreview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={draftImagePreview}
                  alt=""
                  style={{
                    width: 48,
                    height: 48,
                    objectFit: "cover",
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setDraftImageUrl(null);
                    setDraftImagePreview(null);
                  }}
                  style={{
                    ...secondary,
                    cursor: busy ? "not-allowed" : "pointer",
                  }}
                >
                  Retirer l’image
                </button>
              </>
            ) : null}
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              marginTop: "0.4rem",
            }}
          >
            <span style={{ fontSize: "0.65rem", color: "#94a3b8" }}>
              {draft.length}/{MESSAGE_MAX}
              {editingId ? " · édition" : ""}
            </span>
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              {editingId ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => resetDraft()}
                  style={{
                    ...secondary,
                    cursor: busy ? "not-allowed" : "pointer",
                  }}
                >
                  Annuler
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy || draft.trim().length === 0}
                onClick={() => void publishMessage()}
                style={{
                  ...primary,
                  opacity: busy || draft.trim().length === 0 ? 0.65 : 1,
                  cursor:
                    busy || draft.trim().length === 0
                      ? "not-allowed"
                      : "pointer",
                }}
              >
                {busy
                  ? "…"
                  : editingId
                    ? "Enregistrer l’actualité"
                    : "Publier l’actualité"}
              </button>
              {composeDefaultCollapsed && !editingId ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    resetDraft();
                    setComposeOpen(false);
                  }}
                  style={{
                    ...secondary,
                    cursor: busy ? "not-allowed" : "pointer",
                  }}
                >
                  Fermer
                </button>
              ) : null}
            </div>
          </div>
        </div>
        )}
        </>
        ) : null}
      </div>
      ) : null}

      {showJournalBlocks ? (
        <>
      {!hideArticles ? (
      <ArticlesAdminPanel
        eventId={eventId}
        onToast={onToast}
        btnPrimaryStyle={primary}
        btnSecondaryStyle={secondary}
        hintStyle={hint}
      />
      ) : null}

      {error ? (
        <p
          role="alert"
          style={{
            margin: "0 0 0.65rem",
            fontSize: "0.78rem",
            color: "#b91c1c",
            fontWeight: 600,
          }}
        >
          {error}
        </p>
      ) : null}

      {!tab || timeline.length > 0 || showNews || showMoments ? (
      <p
        style={{
          margin: "0 0 0.45rem",
          fontSize: "0.68rem",
          fontWeight: 800,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: "#94a3b8",
        }}
      >
        {tab === "moments"
          ? "Photos publiées"
          : tab === "actualites"
            ? "Actualités publiées"
            : "Publications (récent → ancien)"}
      </p>
      ) : null}

      {timeline.length === 0 ? (
        <div
          style={{
            margin: "0 0 0.85rem",
            padding: tab ? "1.75rem 1.25rem" : 0,
            textAlign: tab ? "center" : "left",
            border: tab ? "1px dashed #ddd6fe" : "none",
            borderRadius: tab ? 14 : 0,
            background: tab ? "#faf8ff" : "transparent",
          }}
          data-testid="landing-feed-empty"
        >
          <p style={{ ...hint, margin: 0 }}>
            {tab === "moments"
              ? "Aucun Moment publié pour l’instant — publiez une photo pour enrichir le fil."
              : tab === "actualites"
                ? "Aucune actualité pour l’instant — créez-en une pour informer vos participants."
                : "Aucune publication pour l’instant — ajoutez une photo ou un message."}
          </p>
        </div>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: "0 0 1rem",
            padding: 0,
            display: "grid",
            gap: "0.55rem",
          }}
        >
          {timeline.map((item) => {
            if (item.type === "photo" && item.photo) {
              const ph = item.photo;
              const pid = String(ph.id);
              const captionDraft = captionDrafts[pid] ?? "";
              const savedCaption =
                typeof ph.caption === "string" && ph.caption.trim()
                  ? ph.caption.trim()
                  : "";
              const captionDirty = captionDraft.trim() !== savedCaption;
              const captionSaving = captionBusyId === pid;
              return (
                <li
                  key={item.key}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "72px 1fr",
                    gap: "0.65rem",
                    alignItems: "start",
                    padding: "0.5rem",
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    background: "#fff",
                  }}
                >
                  <div
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: "10px",
                      overflow: "hidden",
                      background: "#f1f5f9",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ph.url}
                      alt=""
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.35rem",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.65rem",
                          fontWeight: 800,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          color: "#94a3b8",
                        }}
                      >
                        Moment
                      </span>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 750,
                          borderRadius: 999,
                          padding: "0.18rem 0.5rem",
                          background: "#ecfdf5",
                          color: "#0f766e",
                          border: "1px solid #a7f3d0",
                        }}
                      >
                        Publié
                      </span>
                    </div>
                    <label
                      style={{
                        display: "block",
                        margin: "0.35rem 0 0.25rem",
                        fontSize: "0.72rem",
                        fontWeight: 600,
                        color: "#64748b",
                      }}
                    >
                      Légende (facultative)
                    </label>
                    <textarea
                      value={captionDraft}
                      maxLength={LANDING_CAPTION_MAX}
                      rows={2}
                      disabled={captionSaving || actionsLocked}
                      onChange={(e) =>
                        setCaptionDrafts((prev) => ({
                          ...prev,
                          [pid]: e.target.value,
                        }))
                      }
                      placeholder="Ex. Arrivée des invités"
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        resize: "vertical",
                        minHeight: "2.6rem",
                        padding: "0.4rem 0.5rem",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        fontSize: "0.8rem",
                        fontFamily: "inherit",
                        color: "#0f172a",
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.35rem",
                        marginTop: "0.4rem",
                        alignItems: "center",
                      }}
                    >
                      <button
                        type="button"
                        disabled={
                          captionSaving || actionsLocked || !captionDirty
                        }
                        onClick={() => void savePhotoCaption(pid)}
                        style={{
                          ...secondary,
                          cursor:
                            captionSaving || actionsLocked || !captionDirty
                              ? "not-allowed"
                              : "pointer",
                          opacity:
                            captionSaving || actionsLocked || !captionDirty
                              ? 0.65
                              : 1,
                        }}
                      >
                        {captionSaving ? "…" : "Enregistrer la légende"}
                      </button>
                      {savedCaption || captionDraft.trim() ? (
                        <button
                          type="button"
                          disabled={captionSaving || actionsLocked}
                          onClick={() => void savePhotoCaption(pid, "")}
                          style={{
                            ...secondary,
                            color: "#64748b",
                            cursor:
                              captionSaving || actionsLocked
                                ? "not-allowed"
                                : "pointer",
                          }}
                        >
                          Effacer
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={actionsLocked}
                        onClick={() => void onRemovePhoto?.(pid)}
                        style={{
                          ...secondary,
                          color: "#b91c1c",
                          borderColor: "#fecaca",
                          background: "#fff",
                          cursor: actionsLocked ? "not-allowed" : "pointer",
                        }}
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                </li>
              );
            }
            if (item.type === "message" && item.message) {
              const m = item.message;
              return (
                <li
                  key={item.key}
                  style={{
                    display: "grid",
                    gridTemplateColumns: m.imageUrl
                      ? "72px minmax(0, 1fr)"
                      : "minmax(0, 1fr)",
                    gap: "0.65rem",
                    alignItems: "start",
                    padding: "0.55rem 0.65rem",
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    background: m.hidden ? "#f8fafc" : "#fff",
                    opacity: m.hidden ? 0.78 : 1,
                  }}
                >
                  {m.imageUrl ? (
                    <div
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: 10,
                        overflow: "hidden",
                        background: "#f1f5f9",
                        flexShrink: 0,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={m.imageUrl}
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
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.35rem",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.65rem",
                          fontWeight: 800,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          color: "#94a3b8",
                        }}
                      >
                        Actualité
                      </span>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 750,
                          borderRadius: 999,
                          padding: "0.18rem 0.5rem",
                          background: m.hidden ? "#f1f5f9" : "#ecfdf5",
                          color: m.hidden ? "#64748b" : "#0f766e",
                          border: m.hidden
                            ? "1px solid #e2e8f0"
                            : "1px solid #a7f3d0",
                        }}
                      >
                        {m.hidden ? "Masquée" : "Publiée"}
                      </span>
                    </div>
                    {m.title ? (
                      <p
                        style={{
                          margin: "0.35rem 0 0",
                          fontSize: "0.92rem",
                          fontWeight: 700,
                          color: "#0f172a",
                          lineHeight: 1.35,
                        }}
                      >
                        {m.title}
                      </p>
                    ) : null}
                    <p
                      style={{
                        margin: "0.35rem 0 0.5rem",
                        fontSize: "0.88rem",
                        color: "#0f172a",
                        lineHeight: 1.45,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {m.body}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.35rem",
                      }}
                    >
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEditMessage(m)}
                        style={{
                          ...secondary,
                          cursor: busy ? "not-allowed" : "pointer",
                        }}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setMessageHidden(m.id, !m.hidden)}
                        style={{
                          ...secondary,
                          cursor: busy ? "not-allowed" : "pointer",
                        }}
                      >
                        {m.hidden ? "Réafficher" : "Masquer"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removeMessage(m.id)}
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
            }
            return null;
          })}
        </ul>
      )}
        </>
      ) : null}

      {showResultsBlock ? (
        <>
      {mode === "full" ? (
        <>
          <p
            style={{
              margin: "0 0 0.45rem",
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#94a3b8",
            }}
          >
            Publication des résultats
          </p>
          <p style={{ ...hint, marginBottom: "0.55rem" }}>
            Questions terminées publiées automatiquement (hors Lead CRM). Masquez
            individuellement si besoin.
          </p>
        </>
      ) : null}

      {mode === "results" ? (
        <div
          style={{
            display: "grid",
            gap: "0.65rem",
            marginBottom: "0.85rem",
          }}
          data-testid="landing-results-counters"
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(7.5rem, 1fr))",
              gap: "0.45rem",
            }}
          >
            {[
              {
                id: "available",
                label: "Disponibles",
                value: resultCounters.available,
              },
              {
                id: "visible",
                label: "Visibles",
                value: resultCounters.visible,
              },
              {
                id: "hidden",
                label: "Masqués",
                value: resultCounters.hidden,
              },
            ].map((c) => (
              <div
                key={c.id}
                data-testid={`landing-results-counter-${c.id}`}
                style={{
                  padding: "0.55rem 0.65rem",
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  background: "#f8fafc",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.68rem",
                    fontWeight: 800,
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                    color: "#94a3b8",
                  }}
                >
                  {c.label}
                </p>
                <p
                  style={{
                    margin: "0.2rem 0 0",
                    fontSize: "1.15rem",
                    fontWeight: 800,
                    color: "#0f172a",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {c.value}
                </p>
              </div>
            ))}
          </div>
          <p style={{ ...hint, margin: 0 }}>
            {miniSiteTabResults
              ? "Onglet public Résultats : activé (Configuration générale). Masquer un résultat le retire du mini-site Accueil et de cet onglet."
              : "Onglet public Résultats : désactivé (Configuration générale). Les bascules ci-dessous préparent la visibilité mini-site + onglet une fois l’onglet activé."}
          </p>
          {resultRows.length > 0 ? (
            <div
              style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}
              data-testid="landing-results-bulk-actions"
            >
              <button
                type="button"
                style={secondary}
                disabled={bulkResultsBusy || Boolean(resultBusyId)}
                onClick={() => void bulkSetResultsHidden(false)}
                data-testid="landing-results-show-all"
              >
                {bulkResultsBusy ? "…" : "Tout afficher"}
              </button>
              <button
                type="button"
                style={secondary}
                disabled={bulkResultsBusy || Boolean(resultBusyId)}
                onClick={() => void bulkSetResultsHidden(true)}
                data-testid="landing-results-hide-all"
              >
                {bulkResultsBusy ? "…" : "Tout masquer"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {resultRows.length === 0 ? (
        <p style={{ ...hint, margin: 0 }}>
          Aucune question terminée pour l’instant.
        </p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gap: "0.45rem",
          }}
        >
          {resultRows.map((p) => {
            const pid = String(p.id);
            const hidden = Boolean(pollHidden[pid]);
            const label =
              (typeof p.question === "string" && p.question.trim()) ||
              (typeof p.title === "string" && p.title.trim()) ||
              "Question";
            const toggling = resultBusyId === pid;
            return (
              <li
                key={pid}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.5rem",
                  padding: "0.55rem 0.65rem",
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  background: hidden ? "#f8fafc" : "#fff",
                }}
              >
                <div style={{ minWidth: 0, flex: "1 1 12rem" }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.35rem",
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.65rem",
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "#94a3b8",
                      }}
                    >
                      Résultat
                    </span>
                    <span
                      data-testid={`landing-result-visibility-${pid}`}
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 750,
                        borderRadius: 999,
                        padding: "0.18rem 0.5rem",
                        background: hidden ? "#f1f5f9" : "#ecfdf5",
                        color: hidden ? "#64748b" : "#0f766e",
                        border: hidden
                          ? "1px solid #e2e8f0"
                          : "1px solid #a7f3d0",
                      }}
                    >
                      {hidden
                        ? "Masqué (mini-site + onglet Résultats)"
                        : "Visible (mini-site + onglet Résultats)"}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: "0.35rem 0 0",
                      fontSize: "0.84rem",
                      fontWeight: 600,
                      color: "#0f172a",
                      lineHeight: 1.35,
                    }}
                  >
                    {label}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(resultBusyId) || bulkResultsBusy}
                  onClick={() => void toggleResultHidden(pid, !hidden)}
                  style={{
                    ...secondary,
                    cursor:
                      resultBusyId || bulkResultsBusy
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      (resultBusyId || bulkResultsBusy) && !toggling
                        ? 0.65
                        : 1,
                  }}
                >
                  {toggling
                    ? "…"
                    : hidden
                      ? "Réafficher"
                      : "Masquer"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
        </>
      ) : null}
    </section>
  );
}
