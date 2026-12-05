"use client";

import { useMemo, useState } from "react";
import {
  LandingPhotoLightbox,
  normalizeLightboxPhotos,
} from "@/components/event/LandingPhotoLightbox";
import { LANDING_CAPTION_MAX } from "@/lib/landingEventPresentation";
import {
  LANDING_ADMIN_PURPLE,
  LANDING_ADMIN_PURPLE_BORDER,
  landingAdminCardStyle,
} from "@/lib/landingAdminTheme";

/**
 * Galerie admin — grille responsive, lightbox, légendes, réordonnancement, suppression explicite.
 * @param {{
 *   photos: { id: string; url: string; caption?: string | null; sortOrder?: number }[];
 *   photoLimit: number;
 *   photoBusy?: boolean;
 *   captionDrafts: Record<string, string>;
 *   captionBusyId?: string | null;
 *   onCaptionDraftChange: (photoId: string, value: string) => void;
 *   onSaveCaption: (photoId: string, override?: string) => void | Promise<void>;
 *   onAddPhotos: (files: File[]) => void | Promise<void>;
 *   onRemovePhoto: (photoId: string) => void | Promise<void>;
 *   onReorder: (orderedIds: string[]) => void | Promise<void>;
 *   btnPrimaryStyle?: Record<string, string | number>;
 *   btnSecondaryStyle?: Record<string, string | number>;
 *   hintStyle?: Record<string, string | number>;
 * }} props
 */
export function LandingGalleryAdminPanel({
  photos,
  photoLimit,
  photoBusy = false,
  captionDrafts,
  captionBusyId = null,
  onCaptionDraftChange,
  onSaveCaption,
  onAddPhotos,
  onRemovePhoto,
  onReorder,
  btnPrimaryStyle,
  btnSecondaryStyle,
  hintStyle,
}) {
  const [lightboxIndex, setLightboxIndex] = useState(
    /** @type {number | null} */ (null),
  );
  const [reorderBusy, setReorderBusy] = useState(false);

  const lightboxPhotos = useMemo(
    () => normalizeLightboxPhotos(photos),
    [photos],
  );

  const primary = btnPrimaryStyle || {
    padding: "0.5rem 0.95rem",
    borderRadius: 10,
    border: "none",
    background: LANDING_ADMIN_PURPLE,
    color: "#fff",
    fontWeight: 700,
    fontSize: "0.88rem",
    fontFamily: "inherit",
  };
  const secondary = btnSecondaryStyle || {
    padding: "0.45rem 0.8rem",
    borderRadius: 10,
    border: `1px solid ${LANDING_ADMIN_PURPLE_BORDER}`,
    background: "#fff",
    color: "#334155",
    fontWeight: 650,
    fontSize: "0.84rem",
    fontFamily: "inherit",
  };
  const hint = hintStyle || {
    margin: 0,
    fontSize: "0.84rem",
    color: "#64748b",
    lineHeight: 1.45,
  };

  const atLimit = photos.length >= photoLimit;
  const actionsLocked = photoBusy || reorderBusy;

  async function movePhoto(photoId, direction) {
    if (actionsLocked) return;
    const ids = photos.map((p) => String(p.id));
    const idx = ids.indexOf(String(photoId));
    if (idx < 0) return;
    const swapWith = direction === "up" ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= ids.length) return;
    const next = [...ids];
    const tmp = next[idx];
    next[idx] = next[swapWith];
    next[swapWith] = tmp;
    setReorderBusy(true);
    try {
      await onReorder(next);
    } finally {
      setReorderBusy(false);
    }
  }

  return (
    <section style={landingAdminCardStyle} data-testid="landing-admin-galerie">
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
          Galerie
        </h2>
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
        >
          En ligne dès l’ajout
        </span>
      </div>
      <p style={{ ...hint, margin: "0 0 0.65rem" }}>
        Grille de l’onglet Galerie. Cliquez une photo pour l’agrandir. L’ordre
        est persisté sur le mini-site public. Quota inclus : {photoLimit} photos
        (aucun pack supplémentaire ici).
        {photos.length > photoLimit
          ? " Vos photos existantes sont conservées ; les ajouts sont bloqués jusqu’à repasser sous la limite."
          : ""}
      </p>

      <div
        style={{
          margin: "0 0 0.85rem",
          padding: "0.7rem 0.8rem",
          borderRadius: 12,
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
          <p
            style={{
              margin: 0,
              fontSize: "0.92rem",
              fontWeight: 750,
              color: "#0f172a",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {photos.length} / {photoLimit} photos
          </p>
          {atLimit ? (
            <p
              style={{
                margin: 0,
                fontSize: "0.78rem",
                fontWeight: 700,
                color: "#b45309",
              }}
            >
              Limite de photos atteinte
            </p>
          ) : null}
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={photoLimit}
          aria-valuenow={Math.min(photos.length, photoLimit)}
          aria-label="Capacité Galerie"
          style={{
            height: "0.4rem",
            borderRadius: "999px",
            background: "#e2e8f0",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${Math.min(
                100,
                photoLimit > 0 ? (photos.length / photoLimit) * 100 : 0,
              )}%`,
              borderRadius: "999px",
              background: atLimit ? "#f59e0b" : "#0f766e",
              transition: "width 0.2s ease",
            }}
          />
        </div>
        {atLimit ? (
          <p style={{ ...hint, margin: "0.5rem 0 0" }}>
            Supprimez une photo pour libérer un emplacement.
          </p>
        ) : null}
      </div>

      <label
        style={{
          ...primary,
          display: "inline-block",
          cursor: actionsLocked || atLimit ? "not-allowed" : "pointer",
          opacity: actionsLocked || atLimit ? 0.65 : 1,
          marginBottom: "0.85rem",
        }}
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          style={{ display: "none" }}
          disabled={actionsLocked || atLimit}
          onChange={(e) => {
            const raw = e.target.files;
            const files = raw?.length ? Array.from(raw) : [];
            e.target.value = "";
            if (files.length) void onAddPhotos(files);
          }}
        />
        {photoBusy ? "Envoi…" : "Ajouter des photos"}
      </label>

      {photos.length === 0 ? (
        <p style={{ ...hint, margin: 0 }}>Aucune photo pour l’instant.</p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(11.5rem, 1fr))",
            gap: "0.75rem",
          }}
          data-testid="landing-gallery-grid"
        >
          {photos.map((ph, index) => {
            const draft = captionDrafts[ph.id] ?? "";
            const saved =
              typeof ph.caption === "string" && ph.caption.trim()
                ? ph.caption.trim()
                : "";
            const dirty = draft.trim() !== saved;
            const saving = captionBusyId === ph.id;
            return (
              <li
                key={ph.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.45rem",
                  padding: "0.55rem",
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  background: "#fff",
                }}
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  aria-label="Agrandir la photo"
                  style={{
                    position: "relative",
                    border: "1px solid #e2e8f0",
                    borderRadius: 10,
                    overflow: "hidden",
                    aspectRatio: "1",
                    background: "#f8fafc",
                    padding: 0,
                    cursor: "zoom-in",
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
                </button>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.3rem",
                  }}
                >
                  <button
                    type="button"
                    style={secondary}
                    disabled={actionsLocked || index === 0}
                    onClick={() => void movePhoto(ph.id, "up")}
                    aria-label="Monter la photo"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    style={secondary}
                    disabled={actionsLocked || index === photos.length - 1}
                    onClick={() => void movePhoto(ph.id, "down")}
                    aria-label="Descendre la photo"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    style={{
                      ...secondary,
                      color: "#b91c1c",
                      borderColor: "#fecaca",
                      background: "#fff",
                    }}
                    disabled={actionsLocked}
                    onClick={() => {
                      const ok = window.confirm(
                        "Supprimer cette photo de la galerie ? Cette action est définitive.",
                      );
                      if (ok) void onRemovePhoto(ph.id);
                    }}
                  >
                    Supprimer
                  </button>
                </div>

                <label
                  style={{
                    display: "block",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    color: "#64748b",
                  }}
                >
                  Légende (facultative)
                  <textarea
                    value={draft}
                    maxLength={LANDING_CAPTION_MAX}
                    rows={2}
                    disabled={saving || actionsLocked}
                    onChange={(e) =>
                      onCaptionDraftChange(ph.id, e.target.value)
                    }
                    placeholder="Ex. Vue de la salle"
                    style={{
                      display: "block",
                      width: "100%",
                      boxSizing: "border-box",
                      marginTop: "0.25rem",
                      resize: "vertical",
                      minHeight: "2.4rem",
                      padding: "0.4rem 0.5rem",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      fontSize: "0.8rem",
                      fontFamily: "inherit",
                    }}
                  />
                </label>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.3rem",
                  }}
                >
                  <button
                    type="button"
                    style={{
                      ...secondary,
                      opacity: saving || actionsLocked || !dirty ? 0.65 : 1,
                      cursor:
                        saving || actionsLocked || !dirty
                          ? "not-allowed"
                          : "pointer",
                    }}
                    disabled={saving || actionsLocked || !dirty}
                    onClick={() => void onSaveCaption(ph.id)}
                  >
                    {saving ? "…" : "Enregistrer la légende"}
                  </button>
                  {saved || draft.trim() ? (
                    <button
                      type="button"
                      style={secondary}
                      disabled={saving || actionsLocked}
                      onClick={() => void onSaveCaption(ph.id, "")}
                    >
                      Effacer
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <LandingPhotoLightbox
        open={lightboxIndex != null}
        photos={lightboxPhotos}
        index={lightboxIndex ?? 0}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
      />
    </section>
  );
}
