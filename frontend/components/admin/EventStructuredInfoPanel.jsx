"use client";

import { useEffect, useMemo, useState } from "react";
import { EventStructuredInfoFields } from "@/components/admin/EventStructuredInfoFields";
import { EventVisibilityControls } from "@/components/admin/EventVisibilityControls";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  buildDiscoverMetaPatchBody,
  listDiscoverEligibilityGaps,
  resolvePublicationVisibilityStatus,
  structuredInfoFromEvent,
} from "@/lib/eventDiscoverMeta";
import { isPublicVisibility } from "@/lib/eventVisibility";

const EVENT_TITLE_MAX_LEN = 200;

const labelStyle = {
  display: "block",
  fontSize: "0.78rem",
  fontWeight: 700,
  color: "#334155",
  marginBottom: "0.28rem",
};

const inputStyle = {
  width: "100%",
  minHeight: "38px",
  padding: "0.45rem 0.6rem",
  fontSize: "0.86rem",
  borderRadius: "9px",
  border: "1px solid #cbd5e1",
  boxSizing: "border-box",
  background: "#fff",
  outline: "none",
};

/**
 * Section « Informations de l’événement ».
 * Réutilise PATCH discover-meta (+ titre / visibilité optionnels).
 * Indépendant de l’activation du mini-site.
 *
 * @param {{
 *   event: Record<string, unknown>;
 *   disabled?: boolean;
 *   onUpdated?: (eventId: string, patch: Record<string, unknown>) => void;
 *   includeTitle?: boolean;
 *   includeVisibility?: boolean;
 *   onTitleUpdated?: (eventId: string, title: string) => void;
 *   onVisibilityChange?: (
 *     eventId: string,
 *     next: "public" | "private",
 *     opts: { confirmPublic: boolean },
 *   ) => Promise<void>;
 *   compact?: boolean;
 * }} props
 */
export function EventStructuredInfoPanel({
  event,
  disabled = false,
  onUpdated,
  includeTitle = false,
  includeVisibility = false,
  onTitleUpdated,
  onVisibilityChange,
  compact = true,
}) {
  const eventId = typeof event?.id === "string" ? event.id : "";
  const eventTitle =
    typeof event?.title === "string" ? event.title.trim() : "";
  const [themes, setThemes] = useState(
    /** @type {Array<{ id: string; slug?: string; label?: string }>} */ ([]),
  );
  const [profiles, setProfiles] = useState(
    /** @type {Array<{ id: string; displayName?: string; type?: string; isPublic?: boolean }>} */ (
      []
    ),
  );
  const [form, setForm] = useState(() => structuredInfoFromEvent(event));
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify(structuredInfoFromEvent(event)),
  );
  const [titleDraft, setTitleDraft] = useState(eventTitle);
  const [titleBaseline, setTitleBaseline] = useState(eventTitle);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [visibilityBusy, setVisibilityBusy] = useState(false);

  useEffect(() => {
    const next = structuredInfoFromEvent(event);
    setForm(next);
    setBaseline(JSON.stringify(next));
  }, [
    event?.id,
    event?.city,
    event?.startsAt,
    event?.primaryThemeId,
    event?.secondaryThemeId,
    event?.organizerProfileId,
  ]);

  useEffect(() => {
    if (!includeTitle) return;
    setTitleDraft(eventTitle);
    setTitleBaseline(eventTitle);
  }, [includeTitle, event?.id, eventTitle]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [themesRes, profilesRes] = await Promise.all([
          adminFetch(`${apiBaseBrowser()}/discover/themes`, {
            cache: "no-store",
          }),
          adminFetch(`${apiBaseBrowser()}/me/profiles`, { cache: "no-store" }),
        ]);
        const themesBody = await themesRes.json().catch(() => ({}));
        const profilesBody = await profilesRes.json().catch(() => ({}));
        if (cancelled) return;
        const themeList = Array.isArray(themesBody?.themes)
          ? themesBody.themes
          : Array.isArray(themesBody)
            ? themesBody
            : [];
        setThemes(
          themeList.map((t) => ({
            id: String(t.id),
            slug: t.slug,
            label: t.label,
          })),
        );
        setProfiles(
          Array.isArray(profilesBody?.profiles) ? profilesBody.profiles : [],
        );
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const metaDirty = JSON.stringify(form) !== baseline;
  const titleDirty =
    includeTitle && titleDraft.trim() !== titleBaseline.trim();
  const dirty = metaDirty || titleDirty;
  const isPublic = isPublicVisibility(event?.visibility);
  const gaps = useMemo(
    () =>
      listDiscoverEligibilityGaps({
        startsAtLocal: form.startsAtLocal,
        primaryThemeId: form.primaryThemeId,
        organizerProfileId: form.organizerProfileId,
        profiles,
      }),
    [form, profiles],
  );
  const publicationStatus = useMemo(
    () =>
      resolvePublicationVisibilityStatus({
        visibility: event?.visibility,
        startsAtLocal: form.startsAtLocal,
        primaryThemeId: form.primaryThemeId,
        organizerProfileId: form.organizerProfileId,
        profiles,
      }),
    [
      event?.visibility,
      form.startsAtLocal,
      form.primaryThemeId,
      form.organizerProfileId,
      profiles,
    ],
  );

  async function saveTitleIfNeeded() {
    if (!includeTitle || !eventId || !titleDirty) {
      return { ok: true, title: titleBaseline };
    }
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      return { ok: false, error: "Le nom de l’événement ne peut pas être vide." };
    }
    if (trimmed.length > EVENT_TITLE_MAX_LEN) {
      return {
        ok: false,
        error: `Maximum ${EVENT_TITLE_MAX_LEN} caractères.`,
      };
    }
    const res = await adminFetch(
      `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      },
    );
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: body?.error || body?.message || `Erreur ${res.status}`,
      };
    }
    const newTitle =
      typeof body?.title === "string" && body.title.trim()
        ? body.title.trim()
        : trimmed;
    setTitleDraft(newTitle);
    setTitleBaseline(newTitle);
    onTitleUpdated?.(eventId, newTitle);
    return { ok: true, title: newTitle };
  }

  async function save() {
    if (!eventId || busy) return;
    const built = buildDiscoverMetaPatchBody(form);
    if (!built.ok) {
      setError(built.error);
      return;
    }
    setBusy(true);
    setError("");
    setSavedMsg("");
    try {
      const titleResult = await saveTitleIfNeeded();
      if (!titleResult.ok) {
        throw new Error(titleResult.error || "Nom invalide.");
      }

      let patch = {};
      if (metaDirty) {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/discover-meta`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(built.body),
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body?.error || body?.message || `Erreur ${res.status}`);
        }
        patch = {
          city: body.city ?? built.body.city,
          startsAt: body.startsAt ?? built.body.startsAt,
          primaryThemeId:
            body.primaryTheme?.id ?? built.body.primaryThemeId ?? null,
          secondaryThemeId:
            body.secondaryTheme?.id ?? built.body.secondaryThemeId ?? null,
          organizerProfileId:
            body.organizerProfile?.id ?? built.body.organizerProfileId ?? null,
          discoverEligible:
            typeof body.discoverEligible === "boolean"
              ? body.discoverEligible
              : undefined,
        };
        const hydrated = structuredInfoFromEvent({ ...event, ...patch });
        setForm(hydrated);
        setBaseline(JSON.stringify(hydrated));
      }

      if (includeTitle && titleResult.title) {
        patch = { ...patch, title: titleResult.title };
      }
      if (Object.keys(patch).length > 0) {
        onUpdated?.(eventId, patch);
      }
      setSavedMsg("Informations enregistrées.");
      window.setTimeout(() => setSavedMsg(""), 2200);
    } catch (e) {
      setError(e?.message || "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVisibilityChange(next, opts) {
    if (!eventId || !onVisibilityChange) return;
    setVisibilityBusy(true);
    try {
      await onVisibilityChange(eventId, next, opts);
    } finally {
      setVisibilityBusy(false);
    }
  }

  return (
    <div
      data-testid="event-structured-info-panel"
      style={{
        margin: "0 0 0.85rem",
        padding: "0.7rem 0.75rem 0.75rem",
        borderRadius: "10px",
        border: "1px solid #e2e8f0",
        background: "#f8fafc",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "0.35rem",
          marginBottom: "0.45rem",
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: "0.78rem",
            fontWeight: 800,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: "#475569",
          }}
        >
          Informations de l’événement
        </h3>
        <span
          data-testid="event-info-publish-status"
          data-status={publicationStatus.key}
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            color:
              publicationStatus.key === "private"
                ? "#475569"
                : publicationStatus.key === "public-incomplete"
                  ? "#92400e"
                  : "#166534",
          }}
        >
          {publicationStatus.key === "private"
            ? "Privé"
            : publicationStatus.key === "public-incomplete"
              ? "Public — À compléter"
              : "Public"}
        </span>
      </div>

      <div
        data-testid="event-info-publish-explainer"
        style={{
          margin: "0 0 0.65rem",
          padding: "0.45rem 0.55rem",
          borderRadius: "8px",
          border: !isPublic
            ? "1px solid rgba(100, 116, 139, 0.28)"
            : gaps.length > 0
              ? "1px solid rgba(245, 158, 11, 0.4)"
              : "1px solid rgba(22, 163, 74, 0.35)",
          background: !isPublic
            ? "rgba(100, 116, 139, 0.08)"
            : gaps.length > 0
              ? "rgba(255, 251, 235, 0.85)"
              : "rgba(22, 163, 74, 0.08)",
          fontSize: "0.74rem",
          color: !isPublic
            ? "#475569"
            : gaps.length > 0
              ? "#92400e"
              : "#166534",
          lineHeight: 1.4,
        }}
      >
        {!isPublic
          ? "Cet événement est privé : il n’apparaît pas dans l’annuaire AVOTE (noindex)."
          : gaps.length > 0
            ? "Cet événement est public, mais des informations manquent pour l’annuaire."
            : "Cet événement est public et remplit les conditions de publication dans l’annuaire AVOTE."}
      </div>

      {includeTitle ? (
        <div style={{ marginBottom: compact ? "0.55rem" : "0.7rem" }}>
          <label style={labelStyle} htmlFor={`ev-meta-${eventId || "x"}-title`}>
            Nom de l’événement
          </label>
          <input
            id={`ev-meta-${eventId || "x"}-title`}
            type="text"
            value={titleDraft}
            maxLength={EVENT_TITLE_MAX_LEN}
            disabled={disabled || busy}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="Ex. Ma ville de demain"
            style={inputStyle}
            data-testid="event-info-title-input"
          />
        </div>
      ) : null}

      <EventStructuredInfoFields
        value={form}
        onChange={setForm}
        themes={themes}
        profiles={profiles}
        disabled={disabled || busy}
        idPrefix={`ev-meta-${eventId || "x"}`}
        compact={compact}
      />

      {isPublic && gaps.length > 0 ? (
        <div
          data-testid="event-info-publish-gaps"
          style={{
            marginTop: "0.55rem",
            padding: "0.45rem 0.55rem",
            borderRadius: "8px",
            border: "1px solid rgba(245, 158, 11, 0.4)",
            background: "rgba(255, 251, 235, 0.85)",
            fontSize: "0.74rem",
            color: "#92400e",
          }}
        >
          <p style={{ margin: "0 0 0.25rem", fontWeight: 750 }}>
            Pour apparaître dans l’annuaire AVOTE, il manque :
          </p>
          <ul style={{ margin: 0, paddingLeft: "1rem" }}>
            {gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div
        style={{
          marginTop: "0.6rem",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.45rem",
        }}
      >
        <button
          type="button"
          disabled={disabled || busy || !dirty}
          onClick={() => void save()}
          data-testid="event-info-save"
          style={{
            padding: "0.4rem 0.75rem",
            fontSize: "0.8rem",
            fontWeight: 750,
            borderRadius: "8px",
            border: "none",
            background: disabled || busy || !dirty ? "#94a3b8" : "#1d4ed8",
            color: "#fff",
            cursor: disabled || busy || !dirty ? "not-allowed" : "pointer",
          }}
        >
          {busy ? "Enregistrement…" : "Enregistrer"}
        </button>
        {savedMsg ? (
          <span style={{ fontSize: "0.76rem", color: "#166534", fontWeight: 650 }}>
            {savedMsg}
          </span>
        ) : null}
        {error ? (
          <span style={{ fontSize: "0.76rem", color: "#b91c1c", fontWeight: 700 }}>
            {error}
          </span>
        ) : null}
      </div>

      {includeVisibility ? (
        <div style={{ marginTop: "0.85rem" }} data-testid="event-info-visibility">
          <p
            style={{
              margin: "0 0 0.4rem",
              fontSize: "0.78rem",
              fontWeight: 700,
              color: "#334155",
            }}
          >
            Visibilité publique ou privée
          </p>
          <EventVisibilityControls
            visibility={
              typeof event?.visibility === "string" ? event.visibility : undefined
            }
            disabled={disabled || busy}
            busy={visibilityBusy}
            onChangeVisibility={
              onVisibilityChange
                ? (next, opts) => handleVisibilityChange(next, opts)
                : undefined
            }
          />
        </div>
      ) : null}
    </div>
  );
}
