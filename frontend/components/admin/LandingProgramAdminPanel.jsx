"use client";

import { useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  LANDING_PROGRAM_TIME_MAX,
  LANDING_PROGRAM_TITLE_MAX,
  isValidProgramTitle,
  parseProgramBulkText,
  sortLandingProgramItems,
  timeInputValueToLabel,
  timeLabelToInputValue,
} from "@/lib/landingEventPresentation";

const LANDING_PROGRAM_MAX = 40;

/** @param {string | undefined} reason */
function bulkInvalidReasonLabel(reason) {
  if (reason === "heure") return "horaire invalide (00h00–23h59)";
  if (reason === "titre") return "titre manquant ou invalide";
  if (reason === "titre_trop_long") return "titre trop long";
  if (reason === "heure_ou_titre") {
    return "horaire incomplet ou titre manquant après l’horaire";
  }
  return "ligne invalide";
}

/**
 * Programme Accueil mini-site — saisie unitaire, bulk, réordonnancement.
 * @param {{
 *   eventId: string;
 *   programItems: Array<{
 *     id: string;
 *     timeLabel: string;
 *     title: string;
 *     sortOrder?: number;
 *     createdAt?: string;
 *   }>;
 *   setProgramItems: (next: any) => void;
 *   card: Record<string, unknown>;
 *   fieldHintStyle: Record<string, unknown>;
 *   btnPrimary: Record<string, unknown>;
 *   btnSecondary: Record<string, unknown>;
 *   setSaveError: (msg: string | null) => void;
 *   setToast: (msg: string | null) => void;
 *   bumpLandingPreview: () => void;
 *   mapApiError: (body: any, status: number, prefix?: string) => string;
 * }} props
 */
export function LandingProgramAdminPanel({
  eventId,
  programItems,
  setProgramItems,
  card,
  fieldHintStyle,
  btnPrimary,
  btnSecondary,
  setSaveError,
  setToast,
  bumpLandingPreview,
  mapApiError,
}) {
  const [draftTime, setDraftTime] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState(/** @type {string | null} */ (null));
  const [editTime, setEditTime] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkPreview, setBulkPreview] = useState(
    /** @type {null | ReturnType<typeof parseProgramBulkText>} */ (null),
  );

  const remainingSlots = Math.max(0, LANDING_PROGRAM_MAX - programItems.length);
  const sortedItems = useMemo(
    () => sortLandingProgramItems(programItems),
    [programItems],
  );

  function flashToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  }

  async function addProgramItem() {
    if (!eventId || busy) return;
    const timeLabel = timeInputValueToLabel(draftTime);
    const title = draftTitle.trim();
    if (!isValidProgramTitle(title)) {
      setSaveError("Titre requis pour une étape du programme.");
      return;
    }
    if (programItems.length >= LANDING_PROGRAM_MAX) {
      setSaveError(`Programme limité à ${LANDING_PROGRAM_MAX} étapes.`);
      return;
    }
    setBusy(true);
    setSaveError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/landing/program`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timeLabel: timeLabel.slice(0, LANDING_PROGRAM_TIME_MAX),
            title: title.slice(0, LANDING_PROGRAM_TITLE_MAX),
          }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status, "Programme"));
      }
      setProgramItems((prev) =>
        sortLandingProgramItems([
          ...prev,
          {
            id: String(body.id),
            timeLabel: String(body.timeLabel ?? timeLabel),
            title: String(body.title || title),
            sortOrder:
              typeof body.sortOrder === "number" ? body.sortOrder : 0,
            createdAt:
              typeof body.createdAt === "string" ? body.createdAt : "",
          },
        ]),
      );
      setDraftTime("");
      setDraftTitle("");
      flashToast("Étape ajoutée au programme");
      bumpLandingPreview();
    } catch (e) {
      setSaveError(e.message || "Ajout programme impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProgramEdit() {
    if (!eventId || !editId || busy) return;
    const timeLabel = timeInputValueToLabel(editTime);
    const title = editTitle.trim();
    if (!isValidProgramTitle(title)) {
      setSaveError("Titre requis.");
      return;
    }
    setBusy(true);
    setSaveError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/landing/program/${encodeURIComponent(editId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timeLabel: timeLabel.slice(0, LANDING_PROGRAM_TIME_MAX),
            title: title.slice(0, LANDING_PROGRAM_TITLE_MAX),
          }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status, "Programme"));
      }
      setProgramItems((prev) =>
        sortLandingProgramItems(
          prev.map((step) =>
            step.id === editId
              ? {
                  ...step,
                  timeLabel: String(body.timeLabel ?? timeLabel),
                  title: String(body.title || title),
                  sortOrder:
                    typeof body.sortOrder === "number"
                      ? body.sortOrder
                      : step.sortOrder,
                }
              : step,
          ),
        ),
      );
      setEditId(null);
      setEditTime("");
      setEditTitle("");
      flashToast("Étape mise à jour");
      bumpLandingPreview();
    } catch (e) {
      setSaveError(e.message || "Modification programme impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function removeProgramItem(itemId) {
    if (!eventId || !itemId || busy) return;
    setBusy(true);
    setSaveError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/landing/program/${encodeURIComponent(itemId)}`,
        { method: "DELETE" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      setProgramItems((prev) => prev.filter((step) => step.id !== itemId));
      if (editId === itemId) {
        setEditId(null);
        setEditTime("");
        setEditTitle("");
      }
      flashToast("Étape retirée");
      bumpLandingPreview();
    } catch (e) {
      setSaveError(e.message || "Suppression programme impossible.");
    } finally {
      setBusy(false);
    }
  }

  function previewBulk() {
    setSaveError(null);
    const parsed = parseProgramBulkText(bulkText);
    setBulkPreview(parsed);
  }

  async function confirmBulkAdd() {
    if (!eventId || busy || !bulkPreview) return;
    const items = bulkPreview.items;
    if (items.length === 0) {
      setSaveError("Aucune étape valide à ajouter.");
      return;
    }
    if (items.length > remainingSlots) {
      setSaveError(
        `Places insuffisantes : ${remainingSlots} disponible(s), ${items.length} détectée(s). Limite ${LANDING_PROGRAM_MAX}.`,
      );
      return;
    }
    setBusy(true);
    setSaveError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/landing/program/bulk`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status, "Programme"));
      }
      const created = Array.isArray(body.items) ? body.items : [];
      setProgramItems((prev) =>
        sortLandingProgramItems([
          ...prev,
          ...created.map((row) => ({
            id: String(row.id),
            timeLabel: String(row.timeLabel || ""),
            title: String(row.title || ""),
            sortOrder:
              typeof row.sortOrder === "number" ? row.sortOrder : 0,
            createdAt:
              typeof row.createdAt === "string" ? row.createdAt : "",
          })),
        ]),
      );
      setBulkOpen(false);
      setBulkText("");
      setBulkPreview(null);
      flashToast(
        created.length > 1
          ? `${created.length} étapes ajoutées`
          : "Étape ajoutée au programme",
      );
      bumpLandingPreview();
    } catch (e) {
      setSaveError(e.message || "Ajout en masse impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function moveProgramItem(itemId, direction) {
    if (!eventId || busy) return;
    const ordered = sortLandingProgramItems(programItems);
    const index = ordered.findIndex((step) => step.id === itemId);
    if (index < 0) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    const orderedIds = next.map((step) => step.id);
    setBusy(true);
    setSaveError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/landing/program/reorder`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderedIds }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status, "Programme"));
      }
      const items = Array.isArray(body.items)
        ? body.items.map((row) => ({
            id: String(row.id),
            timeLabel: String(row.timeLabel || ""),
            title: String(row.title || ""),
            sortOrder:
              typeof row.sortOrder === "number" ? row.sortOrder : 0,
            createdAt:
              typeof row.createdAt === "string" ? row.createdAt : "",
          }))
        : next.map((step, i) => ({ ...step, sortOrder: i }));
      setProgramItems(sortLandingProgramItems(items));
      bumpLandingPreview();
    } catch (e) {
      setSaveError(e.message || "Réorganisation impossible.");
    } finally {
      setBusy(false);
    }
  }

  const bulkCanConfirm =
    Boolean(bulkPreview) &&
    bulkPreview.items.length > 0 &&
    bulkPreview.invalidLines.length === 0 &&
    bulkPreview.items.length <= remainingSlots;

  return (
    <section style={card} data-testid="landing-program-admin">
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
          Programme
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
      <p style={{ ...fieldHintStyle, margin: "0 0 0.65rem" }}>
        Heure facultative (24 h) + titre obligatoire. L’ordre manuel est
        respecté sur /e. {programItems.length}/{LANDING_PROGRAM_MAX} étapes
        ({remainingSlots} place
        {remainingSlots > 1 ? "s" : ""} restante
        {remainingSlots > 1 ? "s" : ""}).
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "7rem 1fr auto",
          gap: "0.45rem",
          marginBottom: "0.55rem",
          alignItems: "end",
        }}
      >
        <div>
          <label
            style={{
              display: "block",
              fontSize: "0.72rem",
              fontWeight: 600,
              color: "#64748b",
              marginBottom: "0.25rem",
            }}
          >
            Heure (facultatif)
          </label>
          <input
            type="time"
            value={draftTime}
            onChange={(e) => setDraftTime(e.target.value)}
            disabled={busy}
            data-testid="landing-program-draft-time"
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "0.45rem 0.5rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontSize: "0.84rem",
            }}
          />
        </div>
        <div>
          <label
            style={{
              display: "block",
              fontSize: "0.72rem",
              fontWeight: 600,
              color: "#64748b",
              marginBottom: "0.25rem",
            }}
          >
            Titre
          </label>
          <input
            type="text"
            value={draftTitle}
            maxLength={LANDING_PROGRAM_TITLE_MAX}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Cocktail d’accueil"
            disabled={busy}
            data-testid="landing-program-draft-title"
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "0.45rem 0.5rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontSize: "0.84rem",
            }}
          />
        </div>
        <button
          type="button"
          data-testid="landing-program-add"
          style={{
            ...btnPrimary,
            opacity: busy || !draftTitle.trim() ? 0.65 : 1,
            cursor: busy || !draftTitle.trim() ? "not-allowed" : "pointer",
          }}
          disabled={busy || !draftTitle.trim()}
          onClick={() => void addProgramItem()}
        >
          Ajouter
        </button>
      </div>
      {draftTime ? (
        <button
          type="button"
          data-testid="landing-program-clear-draft-time"
          style={{
            ...btnSecondary,
            marginBottom: "0.65rem",
            padding: "0.35rem 0.65rem",
            fontSize: "0.78rem",
          }}
          disabled={busy}
          onClick={() => setDraftTime("")}
        >
          Retirer l’heure
        </button>
      ) : null}

      <div style={{ marginBottom: "0.75rem" }}>
        <button
          type="button"
          data-testid="landing-program-bulk-open"
          style={btnSecondary}
          disabled={busy || remainingSlots <= 0}
          onClick={() => {
            setBulkOpen((v) => !v);
            setBulkPreview(null);
          }}
        >
          {bulkOpen ? "Fermer l’ajout multiple" : "Ajouter plusieurs étapes"}
        </button>
      </div>

      {bulkOpen ? (
        <div
          data-testid="landing-program-bulk-panel"
          style={{
            marginBottom: "0.85rem",
            padding: "0.75rem",
            borderRadius: "12px",
            border: "1px solid #e9d5ff",
            background: "#faf5ff",
          }}
        >
          {!bulkPreview ? (
            <>
              <p style={{ ...fieldHintStyle, margin: "0 0 0.5rem" }}>
                Collez une étape par ligne. Formats acceptés : « 18h00 - Titre
                », « 18:30 Titre », ou titre seul sans horaire.
              </p>
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                rows={7}
                disabled={busy}
                data-testid="landing-program-bulk-text"
                placeholder={`18h00 - Accueil des participants\n18h15 - Présentation\nRestitution des premières tendances`}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "0.55rem 0.65rem",
                  borderRadius: "8px",
                  border: "1px solid #d8b4fe",
                  fontSize: "0.84rem",
                  fontFamily: "inherit",
                  resize: "vertical",
                  marginBottom: "0.55rem",
                }}
              />
              <button
                type="button"
                data-testid="landing-program-bulk-preview"
                style={btnPrimary}
                disabled={busy || !bulkText.trim()}
                onClick={previewBulk}
              >
                Prévisualiser les étapes
              </button>
            </>
          ) : (
            <>
              <p
                style={{
                  margin: "0 0 0.55rem",
                  fontSize: "0.84rem",
                  color: "#334155",
                  fontWeight: 600,
                }}
                data-testid="landing-program-bulk-summary"
              >
                {bulkPreview.items.length} étape
                {bulkPreview.items.length > 1 ? "s" : ""} détectée
                {bulkPreview.items.length > 1 ? "s" : ""}
                {" · "}
                {remainingSlots} place
                {remainingSlots > 1 ? "s" : ""} disponible
                {remainingSlots > 1 ? "s" : ""}
                {bulkPreview.invalidLines.length
                  ? ` · ${bulkPreview.invalidLines.length} ligne(s) invalide(s)`
                  : ""}
              </p>
              {bulkPreview.invalidLines.length > 0 ? (
                <p
                  role="alert"
                  style={{
                    margin: "0 0 0.55rem",
                    fontSize: "0.8rem",
                    color: "#b91c1c",
                    fontWeight: 600,
                  }}
                >
                  Des lignes sont invalides. Corrigez la saisie : aucune étape
                  ne sera ajoutée tant que le lot n’est pas entièrement valide.
                </p>
              ) : null}
              {bulkPreview.items.length > remainingSlots ? (
                <p
                  role="alert"
                  style={{
                    margin: "0 0 0.55rem",
                    fontSize: "0.8rem",
                    color: "#b91c1c",
                    fontWeight: 600,
                  }}
                >
                  Trop d’étapes pour la limite de {LANDING_PROGRAM_MAX}. Corrigez
                  la saisie : aucun ajout partiel ne sera effectué.
                </p>
              ) : null}
              <ul
                style={{
                  listStyle: "none",
                  margin: "0 0 0.55rem",
                  padding: 0,
                  display: "grid",
                  gap: "0.35rem",
                  maxHeight: "14rem",
                  overflow: "auto",
                }}
              >
                {bulkPreview.items.map((item, idx) => (
                  <li
                    key={`ok-${idx}-${item.title}`}
                    style={{
                      fontSize: "0.82rem",
                      color: "#0f172a",
                      padding: "0.35rem 0.5rem",
                      borderRadius: "8px",
                      background: "#fff",
                      border: "1px solid #e9d5ff",
                    }}
                  >
                    {item.timeLabel ? (
                      <strong>{item.timeLabel}</strong>
                    ) : (
                      <span style={{ color: "#94a3b8" }}>Sans horaire</span>
                    )}
                    {" · "}
                    {item.title}
                  </li>
                ))}
              </ul>
              {bulkPreview.invalidLines.length > 0 ? (
                <div style={{ marginBottom: "0.55rem" }}>
                  <p
                    style={{
                      margin: "0 0 0.3rem",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "#b45309",
                    }}
                  >
                    Lignes invalides
                  </p>
                  <ul
                    data-testid="landing-program-bulk-invalid"
                    style={{
                      listStyle: "none",
                      margin: 0,
                      padding: 0,
                      display: "grid",
                      gap: "0.25rem",
                    }}
                  >
                    {bulkPreview.invalidLines.map((line, idx) => (
                      <li
                        key={`bad-${idx}`}
                        style={{
                          fontSize: "0.78rem",
                          color: "#92400e",
                          background: "#fffbeb",
                          border: "1px solid #fde68a",
                          borderRadius: "8px",
                          padding: "0.3rem 0.45rem",
                        }}
                      >
                        <strong>{line.raw || "(vide)"}</strong>
                        {" — "}
                        {bulkInvalidReasonLabel(line.reason)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.4rem",
                }}
              >
                <button
                  type="button"
                  style={btnSecondary}
                  disabled={busy}
                  onClick={() => setBulkPreview(null)}
                >
                  Revenir à la saisie
                </button>
                <button
                  type="button"
                  data-testid="landing-program-bulk-confirm"
                  style={{
                    ...btnPrimary,
                    opacity: busy || !bulkCanConfirm ? 0.65 : 1,
                    cursor:
                      busy || !bulkCanConfirm ? "not-allowed" : "pointer",
                  }}
                  disabled={busy || !bulkCanConfirm}
                  onClick={() => void confirmBulkAdd()}
                >
                  Ajouter les {bulkPreview.items.length} étape
                  {bulkPreview.items.length > 1 ? "s" : ""}
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {sortedItems.length === 0 ? (
        <p style={{ ...fieldHintStyle, margin: 0 }}>
          Aucune étape pour l’instant.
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
          {sortedItems.map((step, index) => {
            const editing = editId === step.id;
            const canUp = index > 0;
            const canDown = index < sortedItems.length - 1;
            return (
              <li
                key={step.id}
                style={{
                  padding: "0.55rem 0.65rem",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  background: "#fff",
                }}
              >
                {editing ? (
                  <div style={{ display: "grid", gap: "0.4rem" }}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "7rem 1fr",
                        gap: "0.4rem",
                      }}
                    >
                      <input
                        type="time"
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                        disabled={busy}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "0.4rem 0.5rem",
                          borderRadius: "8px",
                          border: "1px solid #cbd5e1",
                          fontSize: "0.84rem",
                        }}
                      />
                      <input
                        type="text"
                        value={editTitle}
                        maxLength={LANDING_PROGRAM_TITLE_MAX}
                        onChange={(e) => setEditTitle(e.target.value)}
                        disabled={busy}
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "0.4rem 0.5rem",
                          borderRadius: "8px",
                          border: "1px solid #cbd5e1",
                          fontSize: "0.84rem",
                        }}
                      />
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.35rem",
                      }}
                    >
                      {editTime ? (
                        <button
                          type="button"
                          style={btnSecondary}
                          disabled={busy}
                          onClick={() => setEditTime("")}
                        >
                          Retirer l’heure
                        </button>
                      ) : null}
                      <button
                        type="button"
                        style={btnPrimary}
                        disabled={busy || !editTitle.trim()}
                        onClick={() => void saveProgramEdit()}
                      >
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        style={btnSecondary}
                        disabled={busy}
                        onClick={() => {
                          setEditId(null);
                          setEditTime("");
                          setEditTitle("");
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.88rem",
                        color: "#0f172a",
                      }}
                    >
                      {String(step.timeLabel || "").trim() ? (
                        <>
                          <strong style={{ fontWeight: 700 }}>
                            {step.timeLabel}
                          </strong>
                          {" · "}
                        </>
                      ) : null}
                      {step.title}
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
                        aria-label="Monter l’étape"
                        data-testid="landing-program-move-up"
                        style={{
                          ...btnSecondary,
                          padding: "0.3rem 0.5rem",
                          fontSize: "0.75rem",
                          opacity: canUp && !busy ? 1 : 0.45,
                        }}
                        disabled={!canUp || busy}
                        onClick={() => void moveProgramItem(step.id, "up")}
                      >
                        Monter
                      </button>
                      <button
                        type="button"
                        aria-label="Descendre l’étape"
                        data-testid="landing-program-move-down"
                        style={{
                          ...btnSecondary,
                          padding: "0.3rem 0.5rem",
                          fontSize: "0.75rem",
                          opacity: canDown && !busy ? 1 : 0.45,
                        }}
                        disabled={!canDown || busy}
                        onClick={() => void moveProgramItem(step.id, "down")}
                      >
                        Descendre
                      </button>
                      <button
                        type="button"
                        style={btnSecondary}
                        disabled={busy}
                        onClick={() => {
                          setEditId(step.id);
                          setEditTime(timeLabelToInputValue(step.timeLabel));
                          setEditTitle(step.title);
                        }}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        style={{
                          ...btnSecondary,
                          color: "#b91c1c",
                          borderColor: "#fecaca",
                        }}
                        disabled={busy}
                        onClick={() => void removeProgramItem(step.id)}
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
