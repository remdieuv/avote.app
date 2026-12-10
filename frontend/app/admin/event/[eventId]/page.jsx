"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { io } from "socket.io-client";
import {
  QUESTION_TIMER_MAX_SEC,
  chronoRestantSecondes,
  decomposeTimerSeconds,
  formatCountdownCompact,
  formatCountdownVerbose,
  getRegieChronoControlFlags,
  getRegieChronoControlMode,
  getRegieChronoEnabledLabel,
  getRegieChronoRunningHint,
  isRegieChronoEnabled,
  syncQuestionTimerClockOffset,
} from "@/lib/chronoFormat";
import { AjouterQuestionLiveModal } from "@/components/AjouterQuestionLiveModal";
import { FormBuilderPanel } from "@/components/admin/FormBuilderPanel";
import { LiveMicroLabel } from "@/components/admin/LiveMicroIcon";
import { RegieFinishEventModal } from "@/components/admin/RegieFinishEventModal";
import {
  CONTEST_DEFAULT_OPTIONS,
  LEAD_DEFAULT_OPTIONS,
  QUESTION_TYPE_META,
} from "@/lib/createEventForm";
import { defaultFormStateForPollKind } from "@/lib/forms/formBuilder";
import {
  collectUsedFormIdsFromLeadRows,
  regieFormPollKind,
} from "@/lib/forms/formUsage";
import { computeActivationBalance } from "@/lib/activationBalance";
import {
  PARTICIPANT_PACK_SIZES,
  PARTICIPANT_PACKS,
  parseParticipantPackSize,
} from "@/lib/participantPacks";
import {
  mergeRegieLiveScopeEvent,
  REGIE_LIVE_REFETCH_DEBOUNCE_MS,
  resolveRegieSocketPollIdsKey,
  shouldClearRegieEventLoadingAfterFetch,
  shouldRefetchRegieAfterPollUpdated,
  shouldRenderRegieEventBody,
} from "@/lib/regieEventLoad";
import {
  computeRegiePublicPreviewPhoneSize,
  getRegiePublicPreviewFitMode,
  getRegiePublicPreviewPhoneFrameStyle,
  getRegiePublicPreviewPhoneStageStyle,
  getRegiePublicPreviewShellStyle,
  getRegiePublicPreviewTitleFontSize,
} from "@/lib/regiePublicPreview";
import {
  getStartRealConfirmMessage,
  getStartRealFreeConfirmMessage,
} from "@/lib/startRealResetClient";
import {
  FREE_OFFER_LABEL,
  FREE_PARTICIPANTS_LIMIT,
  FREE_PLAN_TYPE,
} from "@/lib/freeOffer";
import {
  EVENT_PAGE_DISABLED_LABEL,
  EVENT_PAGE_LABEL,
  EVENT_PAGE_NAV_EMOJI,
  EVENT_PAGE_NAV_SHORT_EMOJI,
  EVENT_PAGE_VIEW_CTA,
} from "@/lib/eventPageLabels";
import {
  REGIE_NO_ACTIVATION_HINT,
  REGIE_NO_ACTIVATION_STATUS,
  REGIE_PRICING_CTA_LABEL,
  REGIE_START_REAL_CTA_LABEL,
  REGIE_START_REAL_FREE_CTA_LABEL,
  REGIE_START_REAL_MODAL_INTRO,
  getRegieTestModeHelpLine,
  isActivationShortageError,
  messageForStartRealErrorCode,
} from "@/lib/testModeActivationCopy";
import { withRehearsalQuery } from "@/lib/publicTestParticipation";
import { adminFetch, apiBaseBrowser, SOCKET_URL as SOCKET } from "@/lib/config";
import {
  LANDING_PHOTO_TOO_HEAVY_MESSAGE,
  prepareLandingPhotoForUpload,
} from "@/lib/compressLandingPhoto";
import {
  getEventUxPanelStyles,
  getEventUxSceneBadge,
  getEventUxSceneBadgeFromKey,
  getEventUxState,
} from "@/lib/eventUxState";
import {
  getRegieDisplayStateLabel,
  getRegieIdleProjectionHint,
  resolveScreenReturnToLiveAction,
} from "@/lib/regieProjectionLabels";
import {
  buildScreenBPath,
  readScreenBIndependent,
  shouldShowScreenBDisplayGap,
  writeScreenBIndependent,
} from "@/lib/screenBFollowMode";
import {
  CONTEST_WINNER_STATUS_REPLACED,
  canOfferContestWinnerReplace,
  filterActiveContestWinners,
  normalizeContestWinnerStatus,
  shouldScheduleAutoRevealForPoll,
} from "@/lib/leadContestLiveFlow";
import {
  REGIE_ZONE_PILOTAGE,
  REGIE_ZONE_PROJECTION_AVANCEE,
  getRegieAllowedLiveActions,
  getRegieLiveBannerLabel,
  getRegiePilotageStepLabel,
  getRegiePollStatusLabel,
  getRegiePollTypeLabel,
  getRegieOpenVoteButtonCopy,
  getRegiePrimaryLiveAction,
  getRegiePrimaryLiveActionLabel,
  getRegieQuestionNumberLabel,
  getRegieConsultBannerState,
  getRegieSelfServicePlaylistBadge,
  isRegieConsultSelectionOnly,
  sortPollsByPlaylistOrder,
} from "@/lib/regieDesktopLayout";
import {
  REGIE_FINISH_EVENT_TITLE,
  deriveRegieLiveFlowStep,
  getRegieLiveFlowModeLine,
  getRegieLiveFlowNextHint,
  getRegiePrimaryLiveActionTitle,
  getRegieToolGlossary,
} from "@/lib/regieLiveFlowSteps";
import { RegieLiveFlowStepper } from "@/components/admin/RegieLiveFlowStepper";
import { RegieTopBar } from "@/components/admin/RegieTopBar";
import {
  getProjectionAdvancedScreensLabel,
  resolveConnectedScreensPresence,
} from "@/lib/regieScreenPresenceCopy";
import {
  formatAutoRevealCountdownLabel,
  getAutoRevealCountdownSec,
  isAutoRevealCountdownPending,
} from "@/lib/participantLiveFlow";
import {
  normalizePollOptions,
  optionVoteCount,
} from "@/lib/normalizeLivePayload";
import {
  canOfferReplayTestPoll,
  getReplayTestPollBlockedLabel,
  getReplayTestPollConfirmMessage,
} from "@/lib/testModeReplayPoll";
import {
  getQuizCorrectAnswerEditStatus,
  getSavedQuizCorrectAnswer,
} from "@/lib/regieQuizEdit";
import { getRegiePollEditGuardState } from "@/lib/regiePollEditGuards";
import { getRegiePlaylistActionState } from "@/lib/regiePlaylistGuards";
import {
  formatRegieOptionStatMeta,
  getRegieOptionStatBarStyles,
} from "@/lib/regieOptionStats";
import { pollTypeAllowsOptionEdit } from "@/lib/pollOptionsForm";
import {
  assertPollEditOptionsPersisted,
  buildRegiePollEditPayload,
} from "@/lib/regiePollEditPayload";
import {
  buildSkipPollRequestBody,
  getRegieSkipQuestionState,
} from "@/lib/regieSkipQuestion";
import {
  buildRegieModeHref,
  getTelecommandeChronoAction,
  getTelecommandeNextAction,
  getTelecommandeVoteToggle,
  readForceFullRegieFromSearch,
  shouldUseTelecommandeChrome,
} from "@/lib/regieTelecommande";
import { RegieTelecommande } from "@/components/admin/RegieTelecommande";
import { SelfServiceRegieWorkspace } from "@/components/admin/SelfServiceRegieWorkspace";
import {
  TelecommandeIcon,
  TelecommandeQrModal,
} from "@/components/admin/TelecommandeQrModal";
import { TELECOMMANDE_QR_COPY } from "@/lib/telecommandeQr";
import { isSelfServiceMode } from "@/lib/consultationMode";
import { resolveRegieParticipantsCounterDisplay } from "@/lib/regieParticipantsDisplay";

const VOTE_STATE_LABELS = {
  open: "Vote ouvert",
  closed: "Vote fermé",
};

const AUTO_ROTATE_SEC_MIN = 3;
const AUTO_ROTATE_SEC_MAX = 120;

function mapApiError(body, status) {
  const code = String(body?.error || "").trim();
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (code === "EVENT_ALREADY_ACTIVE") {
    return "Vous avez déjà un événement actif. Terminez-le avant d’en créer un nouveau.";
  }
  {
    const mapped = messageForStartRealErrorCode(code);
    if (mapped) return mapped;
  }
  if (code === "EVENT_LOCKED") {
    return "Cet événement est terminé et verrouillé.";
  }
  return message || code || `Erreur ${status}`;
}

/** @param {unknown} n */
function clampAutoRotateSec(n) {
  const x =
    typeof n === "number" ? n : parseInt(String(n ?? "").trim(), 10);
  if (!Number.isFinite(x)) return AUTO_ROTATE_SEC_MIN;
  return Math.min(
    AUTO_ROTATE_SEC_MAX,
    Math.max(AUTO_ROTATE_SEC_MIN, Math.floor(x)),
  );
}

/** @param {string | undefined} live */
function deriveRegieDisplayFallback(live) {
  const s = String(live || "").toLowerCase();
  if (s === "results") return "results";
  if (s === "voting") return "question";
  if (s === "paused") return "black";
  return "waiting";
}

/** Normalise la valeur affichée côté UI avant getEventUxState. */
function normalizeRegieLiveStateForUx(raw) {
  if (raw == null) return undefined;
  const s = String(raw).trim();
  if (s === "" || s === "—") return undefined;
  return s;
}

const QR_EXPORT_SOURCE_SIZE = 1024;

function downloadBlobFile(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function parseSvgMarkup(svgMarkup) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
  return doc.documentElement;
}

function buildPrintableQrSvg({ qrSvgMarkup, mirror = false }) {
  const qrRoot = parseSvgMarkup(qrSvgMarkup);
  const sourceViewBox =
    qrRoot.getAttribute("viewBox") || `0 0 ${QR_EXPORT_SOURCE_SIZE} ${QR_EXPORT_SOURCE_SIZE}`;
  const pageW = 1600;
  const pageH = 2000;
  const qrSize = 1240;
  const qrX = Math.round((pageW - qrSize) / 2);
  const qrY = 180;
  const qrInnerMarkup = qrRoot.innerHTML || "";
  const qrGroupTransform = `translate(${qrX} ${qrY})`;
  const quietZone = 92;

  const quietRect = `<rect x="${qrX - quietZone}" y="${qrY - quietZone}" width="${qrSize + quietZone * 2}" height="${qrSize + quietZone * 2}" fill="#ffffff" />`;
  const qrGroup = [
    `<g transform="${qrGroupTransform}">`,
    `<svg width="${qrSize}" height="${qrSize}" viewBox="${sourceViewBox}" preserveAspectRatio="xMidYMid meet">`,
    qrInnerMarkup,
    `</svg>`,
    `</g>`,
  ].join("");
  const labelText = `<text x="${pageW / 2}" y="${qrY + qrSize + 160}" text-anchor="middle" fill="#0f172a" font-size="84" font-family="Arial, Helvetica, sans-serif" font-weight="700">Scannez pour participer</text>`;
  const printableBody = `${quietRect}${qrGroup}${labelText}`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}" viewBox="0 0 ${pageW} ${pageH}">`,
    `<rect x="0" y="0" width="${pageW}" height="${pageH}" fill="#ffffff" />`,
    mirror
      ? `<g transform="translate(${pageW} 0) scale(-1 1)">${printableBody}</g>`
      : printableBody,
    `</svg>`,
  ].join("");
}

async function svgToPngBlob(svgMarkup, size = 2400) {
  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = async () => {
        try {
          if (typeof el.decode === "function") await el.decode();
        } catch {
          // decode optional
        }
        resolve(el);
      };
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = Math.round((img.height / img.width) * size);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponible.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png", 1),
    );
    if (!blob) throw new Error("PNG indisponible.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** ≥1024px : dashboard 3 colonnes (équivalent lg) */
function useBreakpointMin(px) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const apply = () => setOk(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [px]);
  return ok;
}

const PREMIUM_BORDER = "1px solid rgba(148, 163, 184, 0.18)";
const PREMIUM_BORDER_STRONG = "1px solid rgba(148, 163, 184, 0.26)";
const PREMIUM_SHADOW = "0 18px 40px rgba(15, 23, 42, 0.08)";
const PREMIUM_SHADOW_SOFT = "0 10px 28px rgba(15, 23, 42, 0.06)";

/** Carte type dashboard */
const CARD = {
  borderRadius: "18px",
  boxShadow: PREMIUM_SHADOW_SOFT,
  border: PREMIUM_BORDER,
  background: "#fff",
  padding: "1rem",
  boxSizing: "border-box",
};

function badgeStyle(status) {
  switch (status) {
    case "ACTIVE":
      return { bg: "#dcfce7", color: "#166534", border: "#22c55e" };
    case "CLOSED":
      return { bg: "#f3f4f6", color: "#374151", border: "#9ca3af" };
    case "DRAFT":
      return { bg: "#e0f2fe", color: "#075985", border: "#38bdf8" };
    case "SCHEDULED":
      return { bg: "#fef3c7", color: "#92400e", border: "#f59e0b" };
    case "ARCHIVED":
      return { bg: "#f5f5f4", color: "#57534e", border: "#a8a29e" };
    default:
      return { bg: "#f3f4f6", color: "#374151", border: "#d1d5db" };
  }
}

function isContestPoll(poll) {
  return String(poll?.type || "").toUpperCase() === "CONTEST_ENTRY";
}

function isQuizPoll(poll) {
  return String(poll?.type || "").toUpperCase() === "QUIZ";
}

function isLeadPoll(poll) {
  return Boolean(poll?.leadEnabled) && !isContestPoll(poll);
}

function isStandardPoll(poll) {
  return !isContestPoll(poll) && !isLeadPoll(poll) && !isQuizPoll(poll);
}

function pollKindStyle(poll) {
  const label = getRegiePollTypeLabel(poll);
  if (isContestPoll(poll)) {
    return {
      label,
      bg: "#faf5ff",
      border: "#d8b4fe",
      color: "#6d28d9",
      cardBg: "#fcfaff",
    };
  }
  if (isLeadPoll(poll)) {
    return {
      label,
      bg: "#ecfeff",
      border: "#99f6e4",
      color: "#0f766e",
      cardBg: "#f7feff",
    };
  }
  if (isQuizPoll(poll)) {
    return {
      label,
      bg: "#ecfdf5",
      border: "#86efac",
      color: "#166534",
      cardBg: "#f7fff9",
    };
  }
  if (String(poll?.type || "").toUpperCase() === "MULTIPLE_CHOICE") {
    return {
      label,
      bg: "#eff6ff",
      border: "#93c5fd",
      color: "#1d4ed8",
      cardBg: "#f8fbff",
    };
  }
  return {
    label,
    bg: "#f8fafc",
    border: "#cbd5e1",
    color: "#475569",
    cardBg: "#ffffff",
  };
}

function normalizeContestWinnerCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.floor(n));
}

function formatContestDrawSummary(summary, poll) {
  const winners = Number(summary?.totalWinners || 0);
  const quota = normalizeContestWinnerCount(poll?.contestWinnerCount);
  return `Gagnants tirés : ${Math.max(0, winners)} / ${quota}`;
}

/** Régie organisateur — identité complète collectée (pas de masquage). */
function formatWinnerFullName(winner) {
  const first = String(winner?.firstName || "").trim();
  const last = String(winner?.lastName || "").trim();
  if (first && last) return `${first} ${last}`;
  if (first) return first;
  if (last) return last;
  return "Participant";
}

function formatWinnerRegieContact(winner) {
  const parts = [];
  const phone = String(winner?.phone || "").trim();
  const email = String(winner?.email || "").trim();
  if (phone) parts.push(phone);
  if (email) parts.push(email);
  return parts.join(" · ");
}

function PollCard({
  poll,
  isActive,
  busy,
  liveState,
  activePollId,
  /** État vote événement (open | closed) — la question peut être ACTIVE sans vote ouvert */
  voteState,
  displayState = null,
  onOpen,
  onCloseRegie,
  onResults,
  onContestShortcut,
  onLeadShortcut,
  onEdit,
  /** Libellé bouton édition — « Consulter » si événement verrouillé. */
  editActionLabel = "Modifier",
  contestDrawSummary,
  desktop,
  compact = false,
  /**
   * LOT-3 — false = carte Questions (info + Modifier / leads CRM).
   * Les actions Live restent uniquement dans le Pilotage central.
   */
  liveActions = true,
  /** LOT-3 QA — sélection playlist (consultation) distincte de l’antenne. */
  isSelected = false,
  onSelect = null,
  /** Libellé « Question N/Total » (ordre playlist). */
  questionNumberLabel = null,
  /** Étape 3 — réordonner / supprimer (playlist gauche). */
  playlistIndex = 0,
  playlistTotal = 0,
  isLocked = false,
  isLiveConsumed = null,
  onMoveUp = null,
  onMoveDown = null,
  onDelete = null,
  /** "live" | "self_service" — badges antenne vs publication publique. */
  playlistVariant = "live",
}) {
  const isSsPlaylist = playlistVariant === "self_service";
  const statusLabel = isSsPlaylist
    ? getRegieSelfServicePlaylistBadge({
        pollStatus: poll.status,
        selected: String(poll.status || "").toUpperCase() === "ACTIVE",
      })
    : getRegiePollStatusLabel({
        pollStatus: poll.status,
        isActive,
        voteState: isActive ? voteState : null,
        displayState: isActive ? displayState : null,
        pollType: poll.type,
        leadEnabled: poll.leadEnabled,
      });
  const badge = badgeStyle(
    statusLabel === "En cours" ||
      statusLabel === "Publiée" ||
      statusLabel === "Visible"
      ? "ACTIVE"
      : statusLabel === "Résultats" || statusLabel === "Tirage"
        ? "SCHEDULED"
        : statusLabel === "Fermée" ||
            statusLabel === "Terminée" ||
            statusLabel === "Masquée"
          ? "CLOSED"
          : statusLabel === "En attente d'ouverture"
            ? "SCHEDULED"
            : "DRAFT",
  );
  const kind = pollKindStyle(poll);
  void liveState;
  const voteOuvertSurCeSondage =
    String(activePollId || "") === String(poll.id) &&
    String(voteState || "").toLowerCase().trim() === "open";
  const disableLancer =
    busy ||
    poll.status === "ARCHIVED" ||
    voteOuvertSurCeSondage;
  const disableStop = busy || poll.status !== "ACTIVE";
  const isLeadOrContest = isLeadPoll(poll) || isContestPoll(poll);
  /** LOT-2 — Afficher hors parcours principal Lead / Concours. */
  const disableResultats = busy || isLeadOrContest;
  const resultsButtonTitle = isLeadOrContest
    ? isContestPoll(poll)
      ? "Concours : utilisez « Tirer un gagnant » après fermeture (pas d’Afficher)."
      : "Lead : collecte CRM sans résultats publics. Consultez « Voir les contacts »."
    : isQuizPoll(poll)
      ? "Affiche les résultats finaux à la salle et à l’écran. Si le vote est fermé, révèle aussi la bonne réponse et le verdict participant."
      : "Affiche les résultats finaux à la salle et à l’écran (le vote peut rester ouvert).";
  const contestDrawDisabled = busy || voteOuvertSurCeSondage;

  const boutons = liveActions ? (
    <>
      <button
        type="button"
        disabled={disableLancer}
        onClick={() => onOpen(poll.id)}
        style={btnLancerVote(disableLancer)}
        title={
          voteOuvertSurCeSondage
            ? "Le vote est déjà lancé sur cette question."
            : undefined
        }
      >
        Ouvrir
      </button>
      <button
        type="button"
        disabled={disableStop}
        onClick={() => onCloseRegie(poll.id)}
        style={btnStopVote(disableStop)}        title={
          poll.status !== "ACTIVE"
            ? "Cette question n’est pas ouverte au vote."
            : undefined
        }
      >
        Fermer
      </button>
      {!isLeadOrContest ? (
        <button
          type="button"
          disabled={disableResultats}
          onClick={() => onResults(poll.id)}
          style={btnAfficherResultats(disableResultats)}
          title={resultsButtonTitle}
        >
          Afficher les résultats
        </button>
      ) : null}
    </>
  ) : null;

  const quickAction =
    liveActions && isContestPoll(poll) ? (
    <button
      type="button"
      disabled={contestDrawDisabled}
      onClick={() => onContestShortcut?.(poll)}
      style={btnSecondaryAction(contestDrawDisabled)}
      title={
        voteOuvertSurCeSondage
          ? "Fermez d’abord les participations avant de tirer au sort."
          : "Raccourci vers le tirage concours"
      }
    >
      Tirer au sort
    </button>
  ) : isLeadPoll(poll) ? (
    <button
      type="button"
      disabled={busy}
      onClick={() => onLeadShortcut?.(poll)}
      style={btnSecondaryAction(busy)}
      title="Ouvrir la page contacts de cet événement"
    >
      Voir les contacts
    </button>
  ) : null;
  const editLabel =
    String(editActionLabel || "Modifier").trim() || "Modifier";
  const editAction = (
    <button
      type="button"
      disabled={busy}
      onClick={() => onEdit?.(poll)}
      style={btnSecondaryAction(busy)}
      title={
        editLabel === "Consulter"
          ? "Consulter cette question (événement verrouillé)"
          : "Modifier cette question"
      }
    >
      {editLabel}
    </button>
  );

  const playlistActions = getRegiePlaylistActionState({
    isLocked,
    isLiveConsumed,
    isActivePoll: isActive,
    indexZeroBased: playlistIndex,
    totalPolls: playlistTotal,
    voteCount: poll.voteCount,
    status: poll.status,
    leadsCount: poll.leadsCount ?? poll.leads?.length,
    contestDrawsCount: poll.contestDrawsCount,
    contestWinnersCount: poll.contestWinnersCount,
    quizRevealed: poll.quizRevealed,
  });
  const showPlaylistManage =
    typeof onMoveUp === "function" ||
    typeof onMoveDown === "function" ||
    typeof onDelete === "function";
  const playlistManageRow = showPlaylistManage ? (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.28rem",
        marginTop: compact ? "0.28rem" : "0.35rem",
      }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        disabled={busy || !playlistActions.canMoveUp}
        onClick={() => onMoveUp?.(poll.id)}
        title={
          playlistActions.reorderBlockedReason ||
          (playlistActions.canMoveUp
            ? "Monter dans la playlist"
            : "Déjà en première position")
        }
        aria-label="Monter la question"
        style={{
          width: "1.7rem",
          height: "1.7rem",
          padding: 0,
          borderRadius: "8px",
          border: "1px solid #cbd5e1",
          background: busy || !playlistActions.canMoveUp ? "#f8fafc" : "#ffffff",
          color: busy || !playlistActions.canMoveUp ? "#94a3b8" : "#334155",
          fontSize: "0.72rem",
          fontWeight: 800,
          cursor: busy || !playlistActions.canMoveUp ? "not-allowed" : "pointer",
          lineHeight: 1,
        }}
      >
        ↑
      </button>
      <button
        type="button"
        disabled={busy || !playlistActions.canMoveDown}
        onClick={() => onMoveDown?.(poll.id)}
        title={
          playlistActions.reorderBlockedReason ||
          (playlistActions.canMoveDown
            ? "Descendre dans la playlist"
            : "Déjà en dernière position")
        }
        aria-label="Descendre la question"
        style={{
          width: "1.7rem",
          height: "1.7rem",
          padding: 0,
          borderRadius: "8px",
          border: "1px solid #cbd5e1",
          background:
            busy || !playlistActions.canMoveDown ? "#f8fafc" : "#ffffff",
          color: busy || !playlistActions.canMoveDown ? "#94a3b8" : "#334155",
          fontSize: "0.72rem",
          fontWeight: 800,
          cursor:
            busy || !playlistActions.canMoveDown ? "not-allowed" : "pointer",
          lineHeight: 1,
        }}
      >
        ↓
      </button>
      <button
        type="button"
        disabled={busy || !playlistActions.canDelete}
        onClick={() => onDelete?.(poll, playlistActions)}
        title={
          playlistActions.deleteBlockedReason ||
          (playlistActions.requiresWipeConfirm
            ? "Supprimer (remise à zéro des votes test requise)"
            : "Supprimer cette question")
        }
        style={{
          marginLeft: "auto",
          padding: "0.22rem 0.45rem",
          borderRadius: "8px",
          border: "1px solid transparent",
          background: "transparent",
          color: busy || !playlistActions.canDelete ? "#94a3b8" : "#9f1239",
          fontSize: "0.64rem",
          fontWeight: 650,
          cursor: busy || !playlistActions.canDelete ? "not-allowed" : "pointer",
          textDecoration: "underline",
          textUnderlineOffset: "2px",
        }}
      >
        Supprimer
      </button>
    </div>
  ) : null;

  const metaRow = (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: desktop ? "0.45rem" : "0.5rem",
        marginBottom: desktop ? "0.45rem" : "0.55rem",
      }}
    >
      {!isSsPlaylist && isActive ? (
        <span
          title="Question actuellement reliée à l’événement (affiches & commandes). Peut être ouverte ou fermée au vote."
          style={{
            fontSize: "0.6rem",
            fontWeight: 800,
            letterSpacing: "0.06em",
            padding: "0.16rem 0.45rem",
            borderRadius: "999px",
            background: "#dbeafe",
            color: "#1d4ed8",
            border: "1px solid #bfdbfe",
          }}
        >
          Antenne
        </span>
      ) : null}
      {!isSsPlaylist && isSelected && !isActive ? (
        <span
          title="Question consultée dans la régie (sans effet sur l’antenne)."
          style={{
            fontSize: "0.6rem",
            fontWeight: 800,
            letterSpacing: "0.06em",
            padding: "0.16rem 0.45rem",
            borderRadius: "999px",
            background: "#fef3c7",
            color: "#92400e",
            border: "1px solid #fde68a",
          }}
        >
          Consultation
        </span>
      ) : null}
      <span
        style={{
          fontSize: "0.7rem",
          fontWeight: 700,
          padding: "0.2rem 0.5rem",
          borderRadius: "999px",
          background: badge.bg,
          color: badge.color,
          border: `1px solid ${badge.border}`,
        }}
      >
        {statusLabel}
      </span>
      <span style={{ fontSize: "0.78rem", color: "#6b7280", fontWeight: 700 }}>
        {questionNumberLabel || `Ordre ${poll.order}`}
      </span>
      <span
        style={{
          fontSize: "0.64rem",
          fontWeight: 800,
          padding: "0.18rem 0.46rem",
          borderRadius: "999px",
          background: kind.bg,
          color: kind.color,
          border: `1px solid ${kind.border}`,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
        }}
      >
        {kind.label}
      </span>
      <span
        style={{
          fontSize: "0.82rem",
          color: "#4b5563",
          marginLeft: desktop ? undefined : "auto",
        }}
      >
        <strong>{poll.voteCount ?? 0}</strong> vote
        {(poll.voteCount ?? 0) !== 1 ? "s" : ""}
      </span>
    </div>
  );

  const titre = (
    <>
      <p
        style={{
          margin: compact ? "0.35rem 0 0 0" : desktop ? "0" : "0 0 0.85rem 0",
          fontWeight: 600,
          fontSize: compact ? "0.8rem" : desktop ? "1rem" : "0.98rem",
          color: "#111827",
          lineHeight: 1.35,
        }}
      >
        {poll.question || poll.title}
      </p>
      {isContestPoll(poll) ? (
        <>
          {poll?.contestPrize ? (
            <p
              style={{
                margin: compact ? "0.18rem 0 0 0" : "0.22rem 0 0 0",
                fontSize: compact ? "0.66rem" : "0.74rem",
                color: "#4b5563",
                lineHeight: 1.35,
              }}
            >
              Lot : {poll.contestPrize}
            </p>
          ) : null}
          <p
            style={{
              margin: compact ? "0.2rem 0 0 0" : "0.24rem 0 0 0",
              fontSize: compact ? "0.68rem" : "0.76rem",
              color: "#6b7280",
              lineHeight: 1.35,
            }}
          >
            {formatContestDrawSummary(contestDrawSummary, poll)}
          </p>
        </>
      ) : null}
    </>
  );

  if (compact) {
    const selectable = typeof onSelect === "function";
    const compactBorder = isSelected
      ? "1px solid rgba(217, 119, 6, 0.55)"
      : isActive
        ? "1px solid rgba(59, 130, 246, 0.35)"
        : PREMIUM_BORDER;
    const compactBg = isSelected
      ? "linear-gradient(180deg, rgba(255, 251, 235, 0.98) 0%, #ffffff 100%)"
      : isActive
        ? "linear-gradient(180deg, rgba(239, 246, 255, 0.96) 0%, #ffffff 100%)"
        : "#ffffff";
    const compactShadow = isSelected
      ? "0 14px 28px rgba(217, 119, 6, 0.12)"
      : isActive
        ? "0 16px 30px rgba(37, 99, 235, 0.10)"
        : "0 8px 20px rgba(15, 23, 42, 0.04)";
    return (
      <div
        id={`regie-poll-${poll.id}`}
        role={selectable ? "button" : undefined}
        tabIndex={selectable ? 0 : undefined}
        aria-pressed={selectable ? isSelected : undefined}
        aria-label={
          selectable
            ? `Consulter ${questionNumberLabel || "cette question"} — ${poll.question || poll.title || ""}`
            : undefined
        }
        onClick={
          selectable
            ? () => {
                onSelect(poll.id);
              }
            : undefined
        }
        onKeyDown={
          selectable
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(poll.id);
                }
              }
            : undefined
        }
        style={{
          border: compactBorder,
          borderRadius: "16px",
          padding: "0.68rem 0.72rem",
          marginBottom: "0.5rem",
          background: compactBg,
          boxShadow: compactShadow,
          cursor: selectable ? "pointer" : "default",
          outline: isSelected ? "2px solid rgba(245, 158, 11, 0.35)" : "none",
          outlineOffset: isSelected ? "1px" : undefined,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.35rem",
            marginBottom: "0.2rem",
          }}
        >
          <span
            style={{
              fontSize: "0.62rem",
              fontWeight: 800,
              color: "#334155",
              letterSpacing: "0.02em",
            }}
          >
            {questionNumberLabel || `Ordre ${poll.order}`}
          </span>
          {!isSsPlaylist && isActive ? (
            <span
              title="Question à l’antenne (pilotage live). Distinct de la consultation."
              style={{
                fontSize: "0.56rem",
                fontWeight: 800,
                letterSpacing: "0.05em",
                padding: "0.13rem 0.4rem",
                borderRadius: "999px",
                background: "#dbeafe",
                color: "#1d4ed8",
                border: "1px solid #bfdbfe",
              }}
            >
              Antenne
            </span>
          ) : null}
          {!isSsPlaylist && isSelected && !isActive ? (
            <span
              title="Consultation régie — aucun effet sur la salle / Screen / Overlay."
              style={{
                fontSize: "0.56rem",
                fontWeight: 800,
                letterSpacing: "0.05em",
                padding: "0.13rem 0.4rem",
                borderRadius: "999px",
                background: "#fef3c7",
                color: "#92400e",
                border: "1px solid #fde68a",
              }}
            >
              Consultation
            </span>
          ) : null}
          <span
            style={{
              fontSize: "0.62rem",
              fontWeight: 700,
              padding: "0.15rem 0.42rem",
              borderRadius: "999px",
              background: badge.bg,
              color: badge.color,
              border: `1px solid ${badge.border}`,
            }}
          >
            {statusLabel}
          </span>
          <span style={{ fontSize: "0.68rem", color: "#6b7280", marginLeft: "auto" }}>
            <strong style={{ color: "#374151" }}>{poll.voteCount ?? 0}</strong> vote
            {(poll.voteCount ?? 0) !== 1 ? "s" : ""}
          </span>
          <span
            style={{
              fontSize: "0.58rem",
              fontWeight: 800,
              padding: "0.13rem 0.36rem",
              borderRadius: "999px",
              background: kind.bg,
              color: kind.color,
              border: `1px solid ${kind.border}`,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            {kind.label}
          </span>
        </div>
        {titre}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.3rem",
            marginTop: "0.4rem",
          }}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {liveActions ? (
            <>
              <button
                type="button"
                disabled={disableLancer}
                onClick={() => onOpen(poll.id)}
                style={{
                  ...btnLancerVote(disableLancer),
                  width: "100%",
                  padding: "0.38rem 0.5rem",
                  fontSize: "0.72rem",
                }}
              >
                Ouvrir
              </button>
              <button
                type="button"
                disabled={disableStop}
                onClick={() => onCloseRegie(poll.id)}
                style={{
                  ...btnStopVote(disableStop),
                  width: "100%",
                  padding: "0.38rem 0.5rem",
                  fontSize: "0.72rem",
                }}
              >
                Fermer
              </button>
              {!isLeadOrContest ? (
                <button
                  type="button"
                  disabled={disableResultats}
                  onClick={() => onResults(poll.id)}
                  title={resultsButtonTitle}
                  style={{
                    ...btnAfficherResultats(disableResultats),
                    width: "100%",
                    padding: "0.38rem 0.5rem",
                    fontSize: "0.72rem",
                  }}
                >
                  Afficher les résultats
                </button>
              ) : null}
              {isContestPoll(poll) ? (
                <button
                  type="button"
                  disabled={contestDrawDisabled}
                  onClick={() => onContestShortcut?.(poll)}
                  style={{
                    ...btnSecondaryAction(contestDrawDisabled),
                    width: "100%",
                    padding: "0.38rem 0.5rem",
                    fontSize: "0.72rem",
                  }}
                  title={
                    voteOuvertSurCeSondage
                      ? "Fermez d’abord les participations avant de tirer au sort."
                      : undefined
                  }
                >
                  Tirer au sort
                </button>
              ) : null}
            </>
          ) : null}
          {isLeadPoll(poll) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onLeadShortcut?.(poll)}
              style={{
                ...btnSecondaryAction(busy),
                width: "100%",
                padding: "0.38rem 0.5rem",
                fontSize: "0.72rem",
              }}
            >
              Voir les contacts
            </button>
          ) : null}
          {editAction ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit?.(poll)}
              style={{
                ...btnSecondaryAction(busy),
                width: "100%",
                padding: "0.38rem 0.5rem",
                fontSize: "0.72rem",
              }}
              title={
                editLabel === "Consulter"
                  ? "Consulter cette question (événement verrouillé)"
                  : "Modifier cette question"
              }
            >
              {editLabel}
            </button>
          ) : null}
          {playlistManageRow}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        border: isActive ? "1px solid rgba(59, 130, 246, 0.35)" : PREMIUM_BORDER,
        borderRadius: "18px",
        padding: desktop ? "0.95rem 1.15rem" : "0.85rem 0.98rem",
        marginBottom: desktop ? "0.6rem" : "0.7rem",
        background: isActive
          ? "linear-gradient(180deg, rgba(239, 246, 255, 0.95) 0%, #ffffff 100%)"
          : "#ffffff",
        boxShadow: isActive
          ? "0 16px 32px rgba(37, 99, 235, 0.10)"
          : "0 10px 24px rgba(15, 23, 42, 0.05)",
      }}
    >
      {desktop ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "0.75rem 1rem",
          }}
        >
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            {metaRow}
            {titre}
            {playlistManageRow}
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.45rem",
              justifyContent: "flex-end",
              alignItems: "center",
              flex: "0 1 340px",
            }}
          >
            {boutons}
            {quickAction}
            {editAction}
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
            {!isSsPlaylist && isActive ? (
              <span
                title="Question actuellement reliée à l’événement (affiches & commandes). Peut être ouverte ou fermée au vote."
                style={{
                  fontSize: "0.62rem",
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  padding: "0.15rem 0.4rem",
                  borderRadius: "4px",
                  background: "#1d4ed8",
                  color: "#fff",
                }}
              >
                Antenne
              </span>
            ) : null}
            <span
              title="Statut Prisma de la question (ACTIVE = vote possible si session ouverte, CLOSED = vote arrêté sur cette question)."
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                padding: "0.25rem 0.5rem",
                borderRadius: "6px",
                background: badge.bg,
                color: badge.color,
                border: `1px solid ${badge.border}`,
              }}
            >
              {poll.status}
            </span>
            <span style={{ fontSize: "0.8rem", color: "#6b7280" }}>
              Ordre {poll.order} · {poll.type}
            </span>
            <span
              style={{
                fontSize: "0.62rem",
                fontWeight: 800,
                padding: "0.15rem 0.4rem",
                borderRadius: "999px",
                background: kind.bg,
                color: kind.color,
                border: `1px solid ${kind.border}`,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              {kind.label}
            </span>
            <span style={{ fontSize: "0.85rem", color: "#4b5563", marginLeft: "auto" }}>
              <strong>{poll.voteCount ?? 0}</strong> vote
              {(poll.voteCount ?? 0) !== 1 ? "s" : ""}
            </span>
          </div>
          {titre}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            {boutons}
            {quickAction}
            {editAction}
          </div>
        </>
      )}
    </div>
  );
}

function btnPrimary(disabled) {
  return {
    padding: "0.58rem 1.05rem",
    fontSize: "0.875rem",
    fontWeight: 700,
    borderRadius: "12px",
    border: `1px solid ${disabled ? "#bfdbfe" : "#1d4ed8"}`,
    background: disabled ? "#dbeafe" : "linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)",
    color: "#fff",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.65 : 1,
    boxShadow: disabled ? "none" : "0 10px 20px rgba(37, 99, 235, 0.18)",
  };
}

function btnSecondary(disabled) {
  return {
    padding: "0.56rem 1rem",
    fontSize: "0.875rem",
    fontWeight: 600,
    borderRadius: "12px",
    border: PREMIUM_BORDER_STRONG,
    background: disabled ? "#f8fafc" : "#fff",
    color: "#374151",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.65 : 1,
    boxShadow: disabled ? "none" : "0 6px 18px rgba(15, 23, 42, 0.04)",
  };
}

function btnLancerVote(disabled) {
  return {
    padding: "0.56rem 1rem",
    fontSize: "0.875rem",
    fontWeight: 700,
    borderRadius: "12px",
    border: `1px solid ${disabled ? "#bbf7d0" : "#15803d"}`,
    background: disabled ? "#f0fdf4" : "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)",
    color: disabled ? "#94a3b8" : "#fff",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.7 : 1,
    boxShadow: disabled ? "none" : "0 10px 20px rgba(22, 163, 74, 0.16)",
  };
}

function btnStopVote(disabled) {
  return {
    padding: "0.56rem 1rem",
    fontSize: "0.875rem",
    fontWeight: 700,
    borderRadius: "12px",
    border: `1px solid ${disabled ? "#e5e7eb" : "#f87171"}`,
    background: disabled ? "#f9fafb" : "#fff5f5",
    color: disabled ? "#9ca3af" : "#b91c1c",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.75 : 1,
    boxShadow: disabled ? "none" : "0 8px 18px rgba(239, 68, 68, 0.08)",
  };
}

function btnAfficherResultats(disabled) {
  return {
    padding: "0.56rem 1rem",
    fontSize: "0.875rem",
    fontWeight: 700,
    borderRadius: "12px",
    border: `1px solid ${disabled ? "#bfdbfe" : "#4f46e5"}`,
    background: disabled ? "#f8fafc" : "linear-gradient(180deg, #6366f1 0%, #4f46e5 100%)",
    color: disabled ? "#9ca3af" : "#fff",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.7 : 1,
    boxShadow: disabled ? "none" : "0 10px 20px rgba(79, 70, 229, 0.16)",
  };
}

function btnSecondaryAction(disabled) {
  return {
    padding: "0.5rem 0.88rem",
    fontSize: "0.8rem",
    fontWeight: 700,
    borderRadius: "12px",
    border: "1px solid rgba(167, 139, 250, 0.35)",
    background: disabled ? "#f5f3ff" : "rgba(139, 92, 246, 0.08)",
    color: disabled ? "#a1a1aa" : "#5b21b6",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.7 : 1,
    boxShadow: disabled ? "none" : "0 8px 18px rgba(139, 92, 246, 0.08)",
  };
}

function btnDanger(disabled) {
  return {
    padding: "0.62rem 1.15rem",
    fontSize: "0.95rem",
    borderRadius: "12px",
    border: "1px solid #7c3aed",
    background: disabled ? "#ede9fe" : "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
    color: "#fff",
    cursor: disabled ? "not-allowed" : "pointer",
    fontWeight: 700,
    opacity: disabled ? 0.65 : 1,
    boxShadow: disabled ? "none" : "0 12px 22px rgba(124, 58, 237, 0.18)",
  };
}

function btnFinish(disabled) {
  return {
    padding: "0.52rem 1rem",
    fontSize: "0.82rem",
    borderRadius: "12px",
    border: `1px solid ${disabled ? "#e5e7eb" : "#fda4af"}`,
    background: disabled ? "#f9fafb" : "#fffafb",
    color: disabled ? "#9ca3af" : "#be123c",
    cursor: disabled ? "not-allowed" : "pointer",
    fontWeight: 700,
    opacity: disabled ? 0.7 : 1,
    boxShadow: disabled ? "none" : "0 8px 20px rgba(190, 24, 93, 0.08)",
  };
}

function lienDiffusionAbsolu(path) {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}${path}`;
}

/**
 * Rotation automatique question / résultats (présentation uniquement).
 * @param {{ embedded?: boolean; auxiliaryHint?: string | null; busy: boolean; autoRotate: boolean; onAutoRotateChange: (v: boolean) => void; autoRotateAllowed: boolean; autoRotateQuestionSec: number; autoRotateResultsSec: number; onAutoRotateQuestionSecChange: (n: number) => void; onAutoRotateResultsSecChange: (n: number) => void; }} props
 */
function RegieAutoRotatePanel({
  embedded = false,
  auxiliaryHint = null,
  busy,
  autoRotate,
  onAutoRotateChange,
  autoRotateAllowed,
  autoRotateQuestionSec,
  autoRotateResultsSec,
  onAutoRotateQuestionSecChange,
  onAutoRotateResultsSecChange,
}) {
  return (
    <div
      style={{
        marginTop: embedded ? "0.55rem" : "0",
        padding: embedded ? "0.72rem 0 0 0" : "0.95rem 1.05rem",
        paddingTop: embedded ? "0.72rem" : undefined,
        borderTop: embedded ? "1px solid rgba(148, 163, 184, 0.18)" : undefined,
        borderRadius: embedded ? 0 : "16px",
        background: embedded ? "transparent" : "rgba(255,255,255,0.72)",
        border: embedded ? "none" : "1px solid rgba(91, 33, 182, 0.16)",
        boxShadow: embedded ? "none" : "0 12px 24px rgba(15, 23, 42, 0.04)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.5rem 0.75rem",
          justifyContent: "space-between",
        }}
      >
        <p
          style={
            embedded
              ? {
                  margin: 0,
                  fontSize: "0.64rem",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#64748b",
                }
              : {
                  margin: 0,
                  fontSize: "0.88rem",
                  fontWeight: 700,
                  color: "#4c1d95",
                }
          }
        >
          Rotation automatique
        </p>
        <button
          type="button"
          disabled={busy || (!autoRotateAllowed && !autoRotate)}
          aria-pressed={autoRotate}
          onClick={() => onAutoRotateChange(!autoRotate)}
          style={{
            flexShrink: 0,
            padding: embedded ? "0.34rem 0.82rem" : "0.42rem 1rem",
            minWidth: embedded ? "6.75rem" : "7.5rem",
            borderRadius: "9999px",
            border: autoRotate ? "1px solid #15803d" : "1px solid #cbd5e1",
            background: autoRotate
              ? "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)"
              : "linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)",
            color: autoRotate ? "#fff" : "#475569",
            fontSize: embedded ? "0.74rem" : "0.8rem",
            fontWeight: 800,
            letterSpacing: "0.04em",
            cursor:
              busy || (!autoRotateAllowed && !autoRotate) ? "not-allowed" : "pointer",
            opacity: busy || (!autoRotateAllowed && !autoRotate) ? 0.55 : 1,
            boxShadow: autoRotate
              ? "0 2px 8px rgba(22, 163, 74, 0.35)"
              : "0 1px 3px rgba(15, 23, 42, 0.08)",
          }}
        >
          {autoRotate ? "Activée" : "Désactivée"}
        </button>
      </div>
      {auxiliaryHint ? (
        <p
          style={{
            margin: "0.42rem 0 0 0",
            fontSize: "0.72rem",
            color: "#64748b",
            lineHeight: 1.4,
            fontWeight: 500,
          }}
        >
          {auxiliaryHint}
        </p>
      ) : null}
      <div
        style={{
          marginTop: "0.55rem",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          gap: "0.65rem 0.95rem",
        }}
      >
        <label
          style={{
            fontSize: "0.65rem",
            fontWeight: 700,
            color: "#64748b",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          Question (s)
          <input
            type="number"
            min={AUTO_ROTATE_SEC_MIN}
            max={AUTO_ROTATE_SEC_MAX}
            value={autoRotateQuestionSec}
            disabled={busy}
            onChange={(e) =>
              onAutoRotateQuestionSecChange(clampAutoRotateSec(e.target.value))
            }
            style={{
              display: "block",
              marginTop: "0.22rem",
              width: "3.6rem",
              padding: "0.28rem 0.35rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              fontSize: "0.8rem",
              fontWeight: 700,
            }}
          />
        </label>
        <label
          style={{
            fontSize: "0.65rem",
            fontWeight: 700,
            color: "#64748b",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
          }}
        >
          Résultats (s)
          <input
            type="number"
            min={AUTO_ROTATE_SEC_MIN}
            max={AUTO_ROTATE_SEC_MAX}
            value={autoRotateResultsSec}
            disabled={busy}
            onChange={(e) =>
              onAutoRotateResultsSecChange(clampAutoRotateSec(e.target.value))
            }
            style={{
              display: "block",
              marginTop: "0.22rem",
              width: "3.6rem",
              padding: "0.28rem 0.35rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              fontSize: "0.8rem",
              fontWeight: 700,
            }}
          />
        </label>
        <span
          style={{
            fontSize: "0.62rem",
            color: "#94a3b8",
            fontWeight: 500,
            paddingBottom: "0.15rem",
            maxWidth: embedded ? "100%" : "14rem",
            lineHeight: 1.35,
          }}
        >
          {AUTO_ROTATE_SEC_MIN}–{AUTO_ROTATE_SEC_MAX} s chacun.
        </span>
      </div>
      {!auxiliaryHint ? (
        <p
          style={{
            margin: "0.45rem 0 0 0",
            fontSize: "0.68rem",
            color: "#64748b",
            lineHeight: 1.4,
            fontWeight: 500,
          }}
        >
          Alterne la question puis les résultats live selon ces durées. Désactivée si écran noir,
          vote fermé ou changement de question ; toute action manuelle l’arrête.
        </p>
      ) : (
        <p
          style={{
            margin: "0.4rem 0 0 0",
            fontSize: "0.66rem",
            color: "#94a3b8",
            lineHeight: 1.35,
            fontWeight: 500,
          }}
        >
          Désactivée si écran noir, vote fermé ou action manuelle.
        </p>
      )}
    </div>
  );
}

/**
 * Projection salle — mis en avant sous l’état live (liens + actions + présence).
 * @param {{
 *   slug: string;
 *   activePollId: string | null;
 *   liveState: string;
 *   displayState: string;
 *   busy: boolean;
 *   postAction: (path: string) => Promise<boolean>;
 *   sendScreenAction: (type: "RESULTS" | "QUESTION" | "WAITING" | "BLACK", screenId?: string | null) => void;
 *   screenMainConnected: boolean;
 *   screenBConnected: boolean;
 *   screenBDisplayState?: string | null;
 *   screenBIndependent?: boolean;
 *   onScreenBIndependentChange?: (v: boolean) => void;
 *   desktop: boolean;
 *   chronoSection?: import("react").ReactNode;
 *   salleDisplayState?: string | null;
 *   voteState?: string | null;
 *   autoRotate: boolean;
 *   onAutoRotateChange: (v: boolean) => void;
 *   autoRotateAllowed: boolean;
 *   autoRotateQuestionSec: number;
 *   autoRotateResultsSec: number;
 *   onAutoRotateQuestionSecChange: (n: number) => void;
 *   onAutoRotateResultsSecChange: (n: number) => void;
 *   activePollType?: string | null;
 *   activePollLeadEnabled?: boolean | null;
 * }} props
 */
/** V1 : rotation auto masquée — code conservé, jamais activée depuis l’UI. */
const REGIE_V1_AUTO_ROTATE_UI_ENABLED = false;
/** V1 : seuls les modes non-Standard sont masqués (code conservé). */
const REGIE_V1_EXTRA_PROJECTION_MODES_UI_ENABLED = false;

function BlocProjectionEcran({
  slug,
  activePollId,
  liveState,
  displayState: displayStateProp,
  busy,
  postAction,
  sendScreenAction,
  screenMainConnected,
  screenBConnected,
  screenBDisplayState = null,
  screenBIndependent = false,
  onScreenBIndependentChange = null,
  desktop,
  chronoSection = null,
  salleDisplayState = null,
  voteState = null,
  autoRotate,
  onAutoRotateChange,
  autoRotateAllowed,
  autoRotateQuestionSec,
  autoRotateResultsSec,
  onAutoRotateQuestionSecChange,
  onAutoRotateResultsSecChange,
  activePollType = null,
  activePollLeadEnabled = null,
  rehearsalToken = null,
}) {
  const [projectionMode, setProjectionMode] = useState("standard");

  useEffect(() => {
    if (typeof window === "undefined" || !slug) return;
    // V1 : Standard par défaut pour les nouveaux Ouvrir ; le code des autres
    // modes reste disponible (liens ?pm= déjà ouverts non cassés).
    if (!REGIE_V1_EXTRA_PROJECTION_MODES_UI_ENABLED) {
      setProjectionMode("standard");
      return;
    }
    const raw = window.localStorage.getItem(`avote_projection_mode_${slug}`);
    const val = String(raw || "").trim().toLowerCase();
    if (
      val === "xlarge_qr" ||
      val === "qr_fullscreen" ||
      val === "results_focus" ||
      val === "standard"
    ) {
      setProjectionMode(val);
    }
  }, [slug]);

  const enc = encodeURIComponent(slug);
  const pathScreenA = withRehearsalQuery(
    `/screen/${enc}?pm=${encodeURIComponent(projectionMode)}`,
    typeof rehearsalToken === "string" ? rehearsalToken : null,
  );
  const pathScreenB = withRehearsalQuery(
    buildScreenBPath(slug, {
      independent: screenBIndependent,
      projectionMode,
    }),
    typeof rehearsalToken === "string" ? rehearsalToken : null,
  );
  function ouvrirEcran(path) {
    const url = lienDiffusionAbsolu(path);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }
  const projectionModeLabel =
    projectionMode === "qr_fullscreen"
      ? "QR plein écran"
      : projectionMode === "xlarge_qr"
      ? "Grande salle (QR XXL)"
      : projectionMode === "results_focus"
        ? "Résultats focus"
        : "Standard";
  function changeProjectionMode(nextMode) {
    const v = String(nextMode || "").trim().toLowerCase();
    const safe =
      v === "xlarge_qr" ||
      v === "qr_fullscreen" ||
      v === "results_focus" ||
      v === "standard"
        ? v
        : "standard";
    setProjectionMode(safe);
    if (typeof window !== "undefined" && slug) {
      try {
        window.localStorage.setItem(`avote_projection_mode_${slug}`, safe);
      } catch {
        // ignore
      }
    }
  }

  const d = String(displayStateProp || deriveRegieDisplayFallback(liveState)).toLowerCase();
  const ls = String(liveState || "").toLowerCase();
  /** Aligné sur le serveur — évite un bouton « noir » désynchronisé après refresh */
  const affichageNoir = d === "black" || ls === "paused";
  const statutEcranPrincipal = screenMainConnected
    ? "Connecté"
    : "Hors ligne";
  const statutEcranB = screenBConnected ? "Connecté" : "Non connecté";
  const statutEcran =
    !screenMainConnected && !screenBConnected
      ? "Aucun écran connecté"
      : screenMainConnected && screenBConnected
        ? "Écran principal et écran B connectés"
        : screenMainConnected
          ? "Écran principal connecté"
          : "Écran B connecté";
  const regiePollContext = {
    pollType: activePollType,
    leadEnabled: activePollLeadEnabled,
  };
  const affichageStandardLabel = getRegieDisplayStateLabel(d, regiePollContext);
  const ecranBDisplayLower = String(screenBDisplayState || "").toLowerCase();
  const affichageBLabel = !screenBConnected
    ? "Non connecté"
    : screenBIndependent
      ? getRegieDisplayStateLabel(ecranBDisplayLower, regiePollContext)
      : "Suit l’écran principal";
  const styleBadgeAffichage = (state) => {
    const s = String(state || "").toLowerCase();
    if (s === "question") {
      return {
        color: "#166534",
        background: "#dcfce7",
        border: "1px solid #86efac",
      };
    }
    if (s === "results") {
      return {
        color: "#1e3a8a",
        background: "#dbeafe",
        border: "1px solid #93c5fd",
      };
    }
    if (s === "black") {
      return {
        color: "#fafaf9",
        background: "#0c0a09",
        border: "1px solid #292524",
      };
    }
    return {
      color: "#334155",
      background: "#f1f5f9",
      border: "1px solid #cbd5e1",
    };
  };

  const full = { width: "100%", boxSizing: "border-box" };
  const btnOuvrir = {
    ...full,
    padding: desktop ? "0.72rem 1rem" : "0.68rem 0.9rem",
    fontSize: "0.9rem",
    fontWeight: 800,
    borderRadius: "12px",
    border: "1px solid #0f766e",
    background: "linear-gradient(180deg, #14b8a6 0%, #0d9488 100%)",
    color: "#fff",
    cursor: "pointer",
    boxShadow: "0 10px 22px rgba(13, 148, 136, 0.18)",
  };
  const btnOutlineSecondaire = {
    ...full,
    padding: desktop ? "0.6rem 0.85rem" : "0.55rem 0.75rem",
    fontSize: "0.84rem",
    fontWeight: 600,
    borderRadius: "10px",
    border: "1px solid #a78bfa",
    background: "#fff",
    color: "#5b21b6",
    cursor: busy ? "wait" : "pointer",
  };
  const btnDangerNoir = {
    ...full,
    padding: desktop ? "0.62rem 1rem" : "0.58rem 0.95rem",
    fontSize: "0.85rem",
    fontWeight: 700,
    borderRadius: "10px",
    border: "1px solid #292524",
    background: "linear-gradient(180deg, #1c1917 0%, #0c0a09 100%)",
    color: "#fafaf9",
    cursor: busy ? "wait" : "pointer",
    boxShadow: "0 3px 10px rgba(12, 10, 9, 0.35)",
  };
  const btnRevenirDirect = {
    ...full,
    padding: desktop ? "0.62rem 1rem" : "0.58rem 0.95rem",
    fontSize: "0.85rem",
    fontWeight: 600,
    borderRadius: "10px",
    border: "1px solid #86efac",
    background: "#f0fdf4",
    color: "#166534",
    cursor: busy ? "wait" : "pointer",
  };

  const secDisabled = (extra) => ({
    opacity: extra ? 0.5 : 1,
    cursor: extra || busy ? "not-allowed" : "pointer",
  });
  const projConsoleBtn = {
    padding: "0.52rem 0.55rem",
    fontSize: "0.78rem",
    fontWeight: 700,
    borderRadius: "10px",
    width: "100%",
    boxSizing: "border-box",
  };

  return (
    <section
      style={{
        ...CARD,
        padding: desktop ? "1.25rem 1.35rem" : "1.05rem 0.95rem",
        background:
          "linear-gradient(145deg, #f8fafc 0%, #eef2ff 48%, #ffffff 100%)",
        border: "1px solid rgba(148, 163, 184, 0.28)",
        boxShadow: "0 16px 32px rgba(15, 23, 42, 0.06)",
      }}
    >
      <div style={{ marginBottom: "0.95rem" }}>
        <h2
          style={{
            fontSize: desktop ? "1.2rem" : "1.05rem",
            fontWeight: 800,
            margin: 0,
            letterSpacing: "-0.02em",
            color: "#0f172a",
          }}
        >
          Projection écran
        </h2>
        <p
          style={{
            margin: "0.4rem 0 0 0",
            fontSize: "0.92rem",
            fontWeight: 700,
            color:
              screenMainConnected || screenBConnected ? "#14532d" : "#991b1b",
          }}
        >
          {statutEcran}
        </p>
        <p
          style={{
            margin: "0.3rem 0 0 0",
            fontSize: "0.78rem",
            color: "#64748b",
            lineHeight: 1.4,
          }}
        >
          L’écran principal suit le pilotage. L’écran B le suit aussi, sauf si
          vous activez un affichage indépendant.
        </p>
      </div>

      <div className="proj-ecran-console-grid">
        <div className="proj-ecran-console-col" data-screen-state={d}>
          <div className="proj-ecran-console-col-head">
            <div className="proj-ecran-console-col-head-main">
              <div className="proj-ecran-console-col-head-row">
                <p className="proj-ecran-console-col-title">Écran principal</p>
                <p className="proj-ecran-console-col-meta">{statutEcranPrincipal}</p>
              </div>
              <p className="proj-ecran-console-col-desc">
                Piloté automatiquement par la régie.
              </p>
            </div>
          </div>
          <div className="proj-ecran-console-state">
            <span className="proj-ecran-console-state-label">État</span>
            <span
              className="proj-ecran-console-state-badge"
              style={styleBadgeAffichage(d)}
            >
              {affichageStandardLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => ouvrirEcran(pathScreenA)}
            style={btnOuvrir}
            title="Ouvrir l’écran principal dans un nouvel onglet"
          >
            Ouvrir
          </button>
        </div>

        <div
          className="proj-ecran-console-col"
          data-screen-state={
            screenBConnected && screenBIndependent
              ? ecranBDisplayLower
              : screenBConnected
                ? d
                : "waiting"
          }
        >
          <div className="proj-ecran-console-col-head">
            <div className="proj-ecran-console-col-head-main">
              <div className="proj-ecran-console-col-head-row">
                <p className="proj-ecran-console-col-title">Écran B</p>
                <p className="proj-ecran-console-col-meta">{statutEcranB}</p>
              </div>
              <p className="proj-ecran-console-col-desc">
                {screenBIndependent
                  ? "Affichage indépendant activé."
                  : "Synchronisé avec l’écran principal."}
              </p>
            </div>
          </div>
          <div className="proj-ecran-console-state">
            <span className="proj-ecran-console-state-label">État</span>
            <span
              className="proj-ecran-console-state-badge"
              style={styleBadgeAffichage(
                screenBConnected && screenBIndependent
                  ? ecranBDisplayLower
                  : screenBConnected
                    ? d
                    : "waiting",
              )}
            >
              {affichageBLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => ouvrirEcran(pathScreenB)}
            style={btnOuvrir}
            title="Ouvrir l’écran B (?sid=b) dans un nouvel onglet"
          >
            Ouvrir
          </button>
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "0.55rem",
              margin: 0,
              padding: "0.55rem 0.6rem",
              borderRadius: "12px",
              border: "1px solid rgba(148, 163, 184, 0.35)",
              background: "rgba(248, 250, 252, 0.9)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={screenBIndependent}
              disabled={busy || typeof onScreenBIndependentChange !== "function"}
              onChange={(e) => onScreenBIndependentChange?.(e.target.checked)}
              style={{ marginTop: "0.15rem" }}
            />
            <span>
              <span
                style={{
                  display: "block",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  color: "#0f172a",
                }}
              >
                Affichage indépendant
              </span>
              <span
                style={{
                  display: "block",
                  marginTop: "0.15rem",
                  fontSize: "0.72rem",
                  color: "#64748b",
                  lineHeight: 1.35,
                }}
              >
                B peut montrer Attente, Question, Résultats ou Noir sans changer
                l’écran principal.
              </span>
            </span>
          </label>
          {screenBIndependent ? (
            <div className="proj-ecran-console-actions">
              <button
                type="button"
                disabled={busy || !activePollId}
                onClick={() => sendScreenAction("QUESTION", "B")}
                style={{
                  ...btnOutlineSecondaire,
                  ...projConsoleBtn,
                  ...secDisabled(busy || !activePollId),
                }}
              >
                Question
              </button>
              <button
                type="button"
                disabled={busy || !activePollId}
                onClick={() => sendScreenAction("RESULTS", "B")}
                style={{
                  ...btnOutlineSecondaire,
                  ...projConsoleBtn,
                  ...secDisabled(busy || !activePollId),
                }}
              >
                Résultats en live
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => sendScreenAction("BLACK", "B")}
                style={{
                  ...btnDangerNoir,
                  ...projConsoleBtn,
                  ...secDisabled(busy),
                }}
              >
                Noir
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => sendScreenAction("WAITING", "B")}
                style={{
                  ...btnRevenirDirect,
                  ...projConsoleBtn,
                  ...secDisabled(busy),
                }}
              >
                Attente / QR
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <details
        style={{
          marginTop: "0.85rem",
          borderTop: "1px solid rgba(148, 163, 184, 0.28)",
          paddingTop: "0.75rem",
        }}
      >
        <summary
          style={{
            cursor: "pointer",
            fontWeight: 800,
            fontSize: "0.82rem",
            color: "#0f172a",
            listStyle: "none",
          }}
        >
          Options avancées
        </summary>
        <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.85rem" }}>
          {REGIE_V1_EXTRA_PROJECTION_MODES_UI_ENABLED ? (
            <div className="proj-ecran-console-inset">
              <p className="proj-ecran-console-inset-title">Modes projection</p>
              <p className="proj-ecran-console-inset-hint">
                Apparence visuelle du lien Screen (Partage & accès).
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                {[
                  { id: "standard", label: "Standard" },
                  { id: "xlarge_qr", label: "Grande salle (QR XXL)" },
                  { id: "qr_fullscreen", label: "QR plein écran" },
                  { id: "results_focus", label: "Résultats focus" },
                ].map((m) => {
                  const on = projectionMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => changeProjectionMode(m.id)}
                      style={{
                        padding: "0.46rem 0.76rem",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        borderRadius: "12px",
                        border: on ? "1px solid #7c3aed" : PREMIUM_BORDER,
                        background: on
                          ? "linear-gradient(180deg, #ede9fe 0%, #ddd6fe 100%)"
                          : "rgba(255,255,255,0.9)",
                        color: on ? "#5b21b6" : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
              <p className="proj-ecran-console-inset-active">
                Mode actif : <strong>{projectionModeLabel}</strong>
              </p>
            </div>
          ) : null}

          {REGIE_V1_AUTO_ROTATE_UI_ENABLED ? (
            <RegieAutoRotatePanel
              embedded
              auxiliaryHint="Enchaîne automatiquement question → résultats sur l’écran principal."
              busy={busy}
              autoRotate={autoRotate}
              onAutoRotateChange={onAutoRotateChange}
              autoRotateAllowed={autoRotateAllowed}
              autoRotateQuestionSec={autoRotateQuestionSec}
              autoRotateResultsSec={autoRotateResultsSec}
              onAutoRotateQuestionSecChange={onAutoRotateQuestionSecChange}
              onAutoRotateResultsSecChange={onAutoRotateResultsSecChange}
            />
          ) : null}

          <div>
            <p
              style={{
                margin: "0 0 0.45rem 0",
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#475569",
              }}
            >
              Commandes de secours — écran principal
            </p>
            <p
              style={{
                margin: "0 0 0.55rem 0",
                fontSize: "0.72rem",
                color: "#64748b",
                lineHeight: 1.4,
              }}
            >
              N’affectent que l’écran A (B indépendant inchangé). Ne
              réinitialisent pas les votes ni le chrono.
            </p>
            <div className="proj-ecran-console-actions">
              <button
                type="button"
                disabled={busy || affichageNoir}
                onClick={() => sendScreenAction("BLACK", null)}
                style={{
                  ...btnDangerNoir,
                  ...projConsoleBtn,
                  ...secDisabled(busy || affichageNoir),
                }}
              >
                Noir
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => sendScreenAction("WAITING", null)}
                style={{
                  ...btnRevenirDirect,
                  ...projConsoleBtn,
                  ...secDisabled(busy),
                }}
              >
                Attente / QR
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const type = resolveScreenReturnToLiveAction({
                    salleDisplayState: salleDisplayState ?? null,
                    liveState,
                    voteState,
                    hasActivePoll: Boolean(activePollId),
                  });
                  sendScreenAction(type, null);
                }}
                style={{
                  ...btnOutlineSecondaire,
                  ...projConsoleBtn,
                  ...secDisabled(busy),
                  border: "1px solid #0f766e",
                  color: "#0f766e",
                }}
                title="Réaligne l’écran A sur le pilotage actuel (question, résultats ou attente)"
              >
                Retour au direct
              </button>
            </div>
          </div>

          {chronoSection ? (
            <div
              id="regie-chrono-panel"
              style={{
                padding: desktop ? "0.85rem" : "0.75rem",
                borderRadius: "14px",
                background: "rgba(255,255,255,0.72)",
                border: "1px solid #e2e8f0",
              }}
            >
              {chronoSection}
            </div>
          ) : null}
        </div>
      </details>

      <style>{`
        .proj-ecran-console-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.75rem;
          align-items: stretch;
        }
        .proj-ecran-console-col {
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          padding: 1rem 1.02rem;
          border-radius: 16px;
          background: rgba(255, 255, 255, 0.92);
          border: 1px solid rgba(91, 33, 182, 0.2);
          box-shadow: 0 12px 28px rgba(15, 23, 42, 0.06);
          min-width: 0;
        }
        .proj-ecran-console-col[data-screen-state="question"] {
          border-color: rgba(34, 197, 94, 0.35);
          box-shadow: 0 14px 32px rgba(34, 197, 94, 0.1);
        }
        .proj-ecran-console-col[data-screen-state="results"] {
          border-color: rgba(59, 130, 246, 0.35);
          box-shadow: 0 14px 32px rgba(59, 130, 246, 0.1);
        }
        .proj-ecran-console-col[data-screen-state="black"] {
          border-color: rgba(15, 23, 42, 0.45);
          background: linear-gradient(180deg, rgba(15, 23, 42, 0.94) 0%, rgba(30, 41, 59, 0.98) 100%);
        }
        .proj-ecran-console-col[data-screen-state="black"] .proj-ecran-console-col-title,
        .proj-ecran-console-col[data-screen-state="black"] .proj-ecran-console-col-meta,
        .proj-ecran-console-col[data-screen-state="black"] .proj-ecran-console-col-desc,
        .proj-ecran-console-col[data-screen-state="black"] .proj-ecran-console-state-label {
          color: #e2e8f0;
        }
        .proj-ecran-console-col-head {
          display: flex;
          align-items: flex-start;
          gap: 0.35rem 0.5rem;
        }
        .proj-ecran-console-col-head-main {
          flex: 1;
          min-width: 0;
          display: grid;
          gap: 0.28rem;
        }
        .proj-ecran-console-col-head-row {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          justify-content: space-between;
          gap: 0.35rem 0.5rem;
        }
        .proj-ecran-console-col-title {
          margin: 0;
          font-size: 0.66rem;
          font-weight: 800;
          letter-spacing: 0.09em;
          text-transform: uppercase;
          color: #6d28d9;
        }
        .proj-ecran-console-col-meta {
          margin: 0;
          font-size: 0.72rem;
          font-weight: 700;
          color: #475569;
        }
        .proj-ecran-console-state {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.45rem 0.55rem;
        }
        .proj-ecran-console-state-label {
          font-size: 0.68rem;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .proj-ecran-console-state-badge {
          display: inline-flex;
          align-items: center;
          padding: 0.14rem 0.5rem;
          border-radius: 999px;
          font-weight: 800;
          font-size: 0.72rem;
          letter-spacing: 0.02em;
        }
        .proj-ecran-console-actions {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.4rem;
        }
        .proj-ecran-console-inset {
          padding-top: 0.55rem;
          margin-top: 0.15rem;
          border-top: 1px solid rgba(148, 163, 184, 0.2);
          display: grid;
          gap: 0.45rem;
        }
        .proj-ecran-console-inset-title {
          margin: 0;
          font-size: 0.64rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #64748b;
        }
        .proj-ecran-console-inset-hint,
        .proj-ecran-console-col-desc {
          margin: 0;
          font-size: 0.72rem;
          color: #64748b;
          line-height: 1.4;
          font-weight: 500;
        }
        .proj-ecran-console-inset-active {
          margin: 0;
          font-size: 0.72rem;
          color: #475569;
          line-height: 1.35;
        }
        .proj-ecran-console-inset-active strong {
          color: #111827;
        }
        .proj-ecran-console-actions > button {
          width: 100%;
        }
        .proj-ecran-separated-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.55rem;
          margin-bottom: 0.15rem;
        }
        .proj-ecran-separated-card {
          border: 1px solid #ddd6fe;
          border-radius: 10px;
          background: #fff;
          padding: 0.6rem;
          display: flex;
          flex-direction: column;
          gap: 0.38rem;
        }
        .proj-ecran-separated-title {
          margin: 0;
          font-size: 0.76rem;
          font-weight: 800;
          color: #4c1d95;
        }
        .proj-ecran-separated-actions {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.38rem;
        }
        .proj-ecran-separated-actions > button {
          width: 100%;
        }
        .proj-ecran-secondaires {
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .proj-ecran-action {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .proj-ecran-action > button {
          width: 100%;
        }
        @media (min-width: 768px) {
          .proj-ecran-console-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 640px) {
          .proj-ecran-separated-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .proj-ecran-secondaires {
            flex-direction: row;
            flex-wrap: nowrap;
            align-items: flex-start;
            gap: 0.65rem;
          }
          .proj-ecran-action {
            flex: 1 1 50%;
          }
        }
      `}</style>
    </section>
  );
}

/**
 * Panneau droit / mobile : QR + lien rapide uniquement (pas d’écran ni liste technique).
 * Toggle Ma salle ↔ Vote direct.
 * @param {{ slug: string; liveState: string; stateLabel: string; variant: "rail" | "mobile"; embedded?: boolean; sceneBadge?: { label: string; bg: string; color: string; border: string } | null }} props
 */
function PanneauQrParticipant({
  slug,
  liveState,
  stateLabel,
  variant,
  embedded = false,
  sceneBadge = null,
  rehearsalToken = null,
}) {
  const [mode, setMode] = useState(/** @type {"join" | "vote"} */ ("join"));
  const [exportOrientation, setExportOrientation] = useState(
    /** @type {"normal" | "mirror"} */ ("normal"),
  );
  const [exportBusy, setExportBusy] = useState(
    /** @type {null | "png" | "pdf" | "svg"} */ (null),
  );
  const [targetUrl, setTargetUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const exportQrHostRef = useRef(null);
  const rail = variant === "rail";

  const enc = encodeURIComponent(slug);
  const pathJoin = withRehearsalQuery(`/join/${enc}`, rehearsalToken);
  const pathVote = withRehearsalQuery(`/p/${enc}`, rehearsalToken);
  const pathActif = mode === "join" ? pathJoin : pathVote;

  useEffect(() => {
    if (typeof window === "undefined" || !slug) return;
    setTargetUrl(`${window.location.origin}${pathActif}`);
  }, [slug, pathActif]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copierLien() {
    const url = lienDiffusionAbsolu(pathActif);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // ignore
    }
  }

  function ouvrirLien() {
    const url = lienDiffusionAbsolu(pathActif);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  function getExportSourceSvgMarkup() {
    const host = exportQrHostRef.current;
    const svg = host?.querySelector("svg");
    return typeof svg?.outerHTML === "string" ? svg.outerHTML : "";
  }

  async function exportSvgFile() {
    const raw = getExportSourceSvgMarkup();
    if (!raw || !slug) return;
    const printable = buildPrintableQrSvg({
      qrSvgMarkup: raw,
      mirror: exportOrientation === "mirror",
    });
    downloadBlobFile(
      new Blob([printable], { type: "image/svg+xml;charset=utf-8" }),
      `avote-qr-${slug}-${exportOrientation}.svg`,
    );
  }

  async function exportPngFile() {
    const raw = getExportSourceSvgMarkup();
    if (!raw || !slug) return;
    const printable = buildPrintableQrSvg({
      qrSvgMarkup: raw,
      mirror: exportOrientation === "mirror",
    });
    const pngBlob = await svgToPngBlob(printable, 2600);
    downloadBlobFile(pngBlob, `avote-qr-${slug}-${exportOrientation}.png`);
  }

  async function exportPdfFile() {
    const raw = getExportSourceSvgMarkup();
    if (!raw || !slug) return;
    const printable = buildPrintableQrSvg({
      qrSvgMarkup: raw,
      mirror: exportOrientation === "mirror",
    });
    const pngBlob = await svgToPngBlob(printable, 2600);
    const pngUrl = URL.createObjectURL(pngBlob);
    try {
      const imgData = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext("2d");
          if (!ctx) return reject(new Error("Canvas indisponible."));
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0);
          resolve(c.toDataURL("image/png", 1));
        };
        img.onerror = reject;
        img.src = pngUrl;
      });
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const qrW = 170;
      const qrH = 212;
      const x = (pageW - qrW) / 2;
      const y = (pageH - qrH) / 2 - 8;
      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, pageW, pageH, "F");
      pdf.addImage(imgData, "PNG", x, y, qrW, qrH, undefined, "FAST");
      pdf.save(`avote-qr-${slug}-${exportOrientation}.pdf`);
    } finally {
      URL.revokeObjectURL(pngUrl);
    }
  }

  async function runExport(type) {
    try {
      setExportBusy(type);
      if (type === "svg") await exportSvgFile();
      if (type === "png") await exportPngFile();
      if (type === "pdf") await exportPdfFile();
    } catch {
      // ignore: keeps regie flow intact
    } finally {
      setExportBusy(null);
    }
  }

  const qrSize = rail ? 224 : 196;
  const badge =
    sceneBadge ??
    getEventUxSceneBadge({ liveState: normalizeRegieLiveStateForUx(liveState) });
  const hasDuplicateStateLabel =
    String(stateLabel || "").trim().toLowerCase() ===
    String(badge?.label || "").trim().toLowerCase();

  const wrap = {
    ...CARD,
    padding: rail ? "1rem" : "0.95rem",
    ...(rail && !embedded
      ? {
          position: "sticky",
          top: "1.25rem",
          alignSelf: "start",
          maxWidth: "292px",
          width: "100%",
        }
      : {}),
    background: "rgba(255,255,255,0.78)",
    backdropFilter: "blur(16px)",
    boxShadow: "0 18px 34px rgba(15, 23, 42, 0.07)",
  };

  const toggleWrap = {
    display: "flex",
    gap: "3px",
    padding: "3px",
    borderRadius: "12px",
    background: "rgba(15, 23, 42, 0.05)",
    marginBottom: "0.85rem",
  };

  /** @param {"join" | "vote"} m */
  function styleSeg(m) {
    const on = mode === m;
    return {
      flex: 1,
      padding: "0.42rem 0.5rem",
      fontSize: "0.74rem",
      fontWeight: 700,
      border: "none",
      borderRadius: "8px",
      cursor: "pointer",
      background: on ? "#fff" : "transparent",
      color: on ? "#0f172a" : "#64748b",
      boxShadow: on ? "0 1px 2px rgba(15,23,42,0.08)" : "none",
    };
  }

  return (
    <aside style={wrap} aria-label="Accès audience rapide">
      {embedded ? null : (
        <>
          <h3
            style={{
              margin: "0 0 0.2rem 0",
              fontSize: "0.92rem",
              fontWeight: 800,
              color: "#0f172a",
              letterSpacing: "-0.02em",
            }}
          >
            Accès audience
          </h3>
          <p
            style={{
              margin: "0 0 0.75rem 0",
              fontSize: "0.72rem",
              color: "#64748b",
              fontWeight: 500,
            }}
          >
            QR et lien de participation
          </p>
        </>
      )}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.4rem",
          marginBottom: "0.65rem",
        }}
      >
        <span
          style={{
            fontSize: "0.62rem",
            fontWeight: 800,
            letterSpacing: "0.06em",
            padding: "0.18rem 0.46rem",
            borderRadius: "999px",
            background: "rgba(139, 92, 246, 0.08)",
            color: "#6d28d9",
            border: "1px solid rgba(167, 139, 250, 0.2)",
          }}
        >
          Participation
        </span>
        {!hasDuplicateStateLabel ? (
          <span
            style={{
              fontSize: "0.78rem",
              fontWeight: 600,
              color: "#475569",
              lineHeight: 1.3,
            }}
          >
            {stateLabel}
          </span>
        ) : null}
      </div>

      <div style={toggleWrap} role="group" aria-label="Type de lien pour le QR">
        <button
          type="button"
          aria-pressed={mode === "join"}
          onClick={() => setMode("join")}
          style={styleSeg("join")}
        >
          Ma salle
        </button>
        <button
          type="button"
          aria-pressed={mode === "vote"}
          onClick={() => setMode("vote")}
          style={styleSeg("vote")}
        >
          Vote direct
        </button>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "center",
          padding: rail ? "1rem 0.75rem" : "0.9rem 0.7rem",
          background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
          borderRadius: "20px",
          border: PREMIUM_BORDER,
          marginBottom: "0.65rem",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8), 0 12px 24px rgba(15, 23, 42, 0.04)",
        }}
      >
        {targetUrl ? (
          <QRCodeSVG
            value={targetUrl}
            size={qrSize}
            level="M"
            marginSize={2}
            bgColor="#ffffff"
            fgColor="#0f172a"
          />
        ) : (
          <p style={{ margin: 0, fontSize: "0.8rem", color: "#94a3b8" }}>
            Chargement…
          </p>
        )}
      </div>
      <div
        ref={exportQrHostRef}
        style={{
          position: "absolute",
          width: 0,
          height: 0,
          overflow: "hidden",
          opacity: 0,
          pointerEvents: "none",
        }}
        aria-hidden
      >
        <QRCodeSVG
          value={lienDiffusionAbsolu(pathJoin) || pathJoin}
          size={QR_EXPORT_SOURCE_SIZE}
          level="H"
          marginSize={4}
          bgColor="#ffffff"
          fgColor="#000000"
        />
      </div>

      {targetUrl ? (
        <p
          title={targetUrl}
          style={{
            margin: "0 0 0.55rem 0",
            textAlign: "center",
            fontFamily: "ui-monospace, monospace",
            fontSize: "0.72rem",
            fontWeight: 600,
            color: "#64748b",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {pathActif}
        </p>
      ) : null}

      <div
        style={{
          margin: "0.25rem 0 0.8rem",
          border: PREMIUM_BORDER,
          borderRadius: "16px",
          background: "rgba(255,255,255,0.72)",
          padding: "0.72rem",
        }}
      >
        <p
          style={{
            margin: "0 0 0.5rem",
            fontSize: "0.78rem",
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          Export QR code
        </p>
        <div style={{ display: "grid", gap: "0.28rem", marginBottom: "0.5rem" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.75rem", color: "#334155", fontWeight: 600 }}>
            <input
              type="radio"
              name={`qr-export-orientation-${variant}`}
              checked={exportOrientation === "normal"}
              onChange={() => setExportOrientation("normal")}
            />
            QR normal
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.75rem", color: "#334155", fontWeight: 600 }}>
            <input
              type="radio"
              name={`qr-export-orientation-${variant}`}
              checked={exportOrientation === "mirror"}
              onChange={() => setExportOrientation("mirror")}
            />
            QR miroir textile (Transfert)
          </label>
          {exportOrientation === "mirror" ? (
            <p style={{ margin: "0.1rem 0 0", fontSize: "0.68rem", color: "#64748b", fontWeight: 600 }}>
              Copie prête impression textile
            </p>
          ) : null}
        </div>
        <p
          style={{
            margin: "0 0 0.42rem",
            fontSize: "0.74rem",
            fontWeight: 800,
            color: "#334155",
            letterSpacing: "-0.01em",
          }}
        >
          Télécharger le QR code
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "0.4rem" }}>
          <button
            type="button"
            onClick={() => void runExport("png")}
            disabled={exportBusy !== null}
            style={qrExportBtnStyle}
          >
            {exportBusy === "png" ? (
              "..."
            ) : (
              <span style={qrExportBtnLabelWrap}>
                <span style={qrExportBtnFormat}>PNG</span>
                <span style={qrExportBtnHint}>HD</span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => void runExport("pdf")}
            disabled={exportBusy !== null}
            style={qrExportBtnStyle}
          >
            {exportBusy === "pdf" ? (
              "..."
            ) : (
              <span style={qrExportBtnLabelWrap}>
                <span style={qrExportBtnFormat}>PDF</span>
                <span style={qrExportBtnHint}>A4</span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => void runExport("svg")}
            disabled={exportBusy !== null}
            style={qrExportBtnStyle}
          >
            {exportBusy === "svg" ? (
              "..."
            ) : (
              <span style={qrExportBtnLabelWrap}>
                <span style={qrExportBtnFormat}>SVG</span>
                <span style={qrExportBtnHint}>Vectoriel</span>
              </span>
            )}
          </button>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0.55rem",
        }}
      >
        <button
          type="button"
          onClick={ouvrirLien}
          style={{
            padding: "0.46rem 0.95rem",
            fontSize: "0.76rem",
            fontWeight: 700,
            borderRadius: "12px",
            border: "1px solid rgba(167, 139, 250, 0.28)",
            background: "rgba(139, 92, 246, 0.08)",
            color: "#5b21b6",
            cursor: "pointer",
            flex: rail ? undefined : 1,
            minWidth: "5rem",
          }}
        >
          Ouvrir
        </button>
        <button
          type="button"
          onClick={copierLien}
          style={{
            padding: "0.46rem 0.85rem",
            fontSize: "0.76rem",
            fontWeight: 600,
            borderRadius: "12px",
            border: PREMIUM_BORDER,
            background: "rgba(255,255,255,0.7)",
            color: "#475569",
            cursor: "pointer",
            flex: rail ? undefined : 1,
            minWidth: "5rem",
          }}
        >
          Copier le lien
        </button>
        {copied ? (
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 600,
              color: "#15803d",
              alignSelf: "center",
            }}
          >
            Copié
          </span>
        ) : null}
      </div>
    </aside>
  );
}

const qrExportBtnStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: "42px",
  border: PREMIUM_BORDER,
  borderRadius: "12px",
  background: "rgba(255,255,255,0.8)",
  color: "#334155",
  fontSize: "0.72rem",
  fontWeight: 700,
  padding: "0.4rem 0.28rem",
  cursor: "pointer",
  boxShadow: "0 8px 18px rgba(15, 23, 42, 0.04)",
};

const qrExportBtnLabelWrap = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "0.06rem",
  lineHeight: 1.1,
};

const qrExportBtnFormat = {
  fontSize: "0.72rem",
  fontWeight: 800,
  letterSpacing: "0.02em",
};

const qrExportBtnHint = {
  fontSize: "0.62rem",
  fontWeight: 600,
  color: "#64748b",
};

/** Copie du lien /screen — discret, colonne partage */
function CopierLienEcranLeger({ slug }) {
  const [copied, setCopied] = useState(false);
  const pathScreen = `/screen/${encodeURIComponent(slug)}`;

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copier() {
    const url = lienDiffusionAbsolu(pathScreen);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // ignore
    }
  }

  return (
    <div
      style={{
        padding: "0.7rem 0 0.25rem",
        margin: "0.1rem 0",
      }}
    >
      <p
        style={{
          margin: "0 0 0.35rem 0",
          fontSize: "0.62rem",
          fontWeight: 700,
          letterSpacing: "0.07em",
          textTransform: "uppercase",
          color: "#64748b",
        }}
      >
        Projection salle
      </p>
      <p
        style={{
          margin: "0 0 0.4rem 0",
          fontSize: "0.66rem",
          color: "#64748b",
          lineHeight: 1.35,
        }}
      >
        TV / vidéoprojecteur — distinct de l’overlay OBS.
      </p>
      <button
        type="button"
        onClick={() => void copier()}
        style={{
          border: PREMIUM_BORDER,
          background: "rgba(255,255,255,0.78)",
          padding: "0.45rem 0.72rem",
          margin: 0,
          fontSize: "0.78rem",
          fontWeight: 700,
          color: copied ? "#15803d" : "#7c3aed",
          borderRadius: "12px",
          cursor: "pointer",
        }}
      >
        {copied ? "Lien copié" : "Copier le lien de l’écran"}
      </button>
    </div>
  );
}

/** Presets overlay : liens prêts pour OBS / stream / conférence */
function BlocOverlayStreamPresets({ slug, onCopied }) {
  const [copiedId, setCopiedId] = useState(/** @type {string | null} */ (null));

  const presets = useMemo(() => {
    const enc = encodeURIComponent(slug);
    const path = `/overlay/${enc}`;
    return [
      {
        id: "stream-compact",
        label: "Stream compact",
        desc: "Parfait pour Twitch / OBS",
        query: "variant=compact&mode=auto&qr=0",
      },
      {
        id: "results-live",
        label: "Résultats live",
        desc: "Plein cadre résultats, idéal en incrustation",
        query: "variant=compact&mode=results&qr=0",
      },
      {
        id: "sans-qr",
        label: "Sans QR",
        desc: "Question et chrono, interface épurée",
        query: "variant=standard&qr=0",
      },
      {
        id: "conference",
        label: "Conférence / scène",
        desc: "Grand format, QR visible — salle ou keynote",
        query: "variant=large&mode=auto",
      },
      {
        id: "minimal",
        label: "Minimal",
        desc: "Coin discret, sans QR par défaut",
        query: "variant=minimal&qr=0",
      },
      {
        id: "qr-seul",
        label: "QR seul",
        desc: "Code uniquement — incrustation discrète (ex. coin stream)",
        query: "only=qr&variant=compact&position=br",
      },
    ].map((p) => ({ ...p, path: `${path}?${p.query}` }));
  }, [slug]);

  useEffect(() => {
    if (!copiedId) return;
    const id = window.setTimeout(() => setCopiedId(null), 2000);
    return () => window.clearTimeout(id);
  }, [copiedId]);

  async function copier(p) {
    const url = lienDiffusionAbsolu(p.path);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(p.id);
      onCopied?.();
    } catch {
      // ignore
    }
  }

  const principal = presets[0];
  const secondaires = presets.slice(1);

  return (
    <div
      style={{
        padding: "0.15rem 0 0.35rem",
        margin: 0,
      }}
      id="overlay-stream-top"
    >
      <p
        style={{
          margin: "0 0 0.2rem 0",
          fontSize: "0.66rem",
          fontWeight: 700,
          letterSpacing: "0.07em",
          textTransform: "uppercase",
          color: "#64748b",
        }}
      >
        Overlay stream
      </p>
      <p
        style={{
          margin: "0 0 0.35rem 0",
          fontSize: "0.7rem",
          color: "#64748b",
          lineHeight: 1.35,
        }}
      >
        Fond transparent pour OBS / Twitch — distinct de l’écran salle.
      </p>
      <ol
        style={{
          margin: "0 0 0.55rem 0",
          padding: "0.45rem 0.55rem 0.45rem 1.35rem",
          borderRadius: "12px",
          border: "1px solid rgba(148, 163, 184, 0.28)",
          background: "rgba(248, 250, 252, 0.72)",
          fontSize: "0.68rem",
          color: "#475569",
          lineHeight: 1.45,
        }}
      >
        <li style={{ marginBottom: "0.15rem" }}>
          Copier l’URL Overlay (Stream compact)
        </li>
        <li style={{ marginBottom: "0.15rem" }}>
          Ajouter une Source Navigateur dans OBS
        </li>
        <li>Coller l’URL et vérifier la transparence</li>
      </ol>
      {principal ? (
        <div
          style={{
            padding: "0.68rem 0.72rem",
            borderRadius: "16px",
            border: PREMIUM_BORDER,
            background: "linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(248,250,252,0.9) 100%)",
            display: "flex",
            flexDirection: "column",
            gap: "0.4rem",
          }}
        >
          <div>
            <p style={{ margin: 0, fontSize: "0.8rem", fontWeight: 800, color: "#0f172a" }}>
              {principal.label}
            </p>
            <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.68rem", color: "#64748b" }}>
              {principal.desc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copier(principal)}
            style={{
              alignSelf: "flex-start",
              padding: "0.38rem 0.7rem",
              fontSize: "0.76rem",
              fontWeight: 700,
              borderRadius: "12px",
              border: "1px solid rgba(167, 139, 250, 0.28)",
              background: copiedId === principal.id ? "#ecfdf5" : "rgba(139, 92, 246, 0.08)",
              color: copiedId === principal.id ? "#166534" : "#5b21b6",
              cursor: "pointer",
            }}
          >
            {copiedId === principal.id ? "Copié" : "Copier stream compact"}
          </button>
        </div>
      ) : null}
      <details style={{ marginTop: "0.5rem" }}>
        <summary
          style={{
            cursor: "pointer",
            fontSize: "0.72rem",
            fontWeight: 700,
            color: "#334155",
            userSelect: "none",
          }}
        >
          Autres presets overlay
        </summary>
        <div
          style={{
            marginTop: "0.45rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.45rem",
          }}
        >
          {secondaires.map((p) => (
            <div
              key={p.id}
              style={{
                padding: "0.56rem 0.64rem",
                borderRadius: "14px",
                border: PREMIUM_BORDER,
                background: "rgba(255,255,255,0.74)",
                display: "flex",
                flexDirection: "column",
                gap: "0.32rem",
              }}
            >
              <div>
                <p style={{ margin: 0, fontSize: "0.76rem", fontWeight: 700, color: "#0f172a" }}>
                  {p.label}
                </p>
                <p
                  style={{
                    margin: "0.18rem 0 0 0",
                    fontSize: "0.67rem",
                    color: "#64748b",
                    lineHeight: 1.35,
                  }}
                >
                  {p.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copier(p)}
                style={{
                  alignSelf: "flex-start",
                  padding: "0.32rem 0.62rem",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  borderRadius: "12px",
                  border: PREMIUM_BORDER,
                  background: copiedId === p.id ? "#ecfdf5" : "rgba(255,255,255,0.9)",
                  color: copiedId === p.id ? "#15803d" : "#475569",
                  cursor: "pointer",
                }}
              >
                {copiedId === p.id ? "Copié" : "Copier le lien"}
              </button>
            </div>
          ))}
        </div>
      </details>
      <p
        style={{
          margin: "0.55rem 0 0 0",
          fontSize: "0.65rem",
          color: "#94a3b8",
          lineHeight: 1.4,
        }}
      >
        Astuce : <code style={{ fontSize: "0.62rem" }}>?position=br</code>{" "}
        (tl, tr, bl, br, center) · QR seul :{" "}
        <code style={{ fontSize: "0.62rem" }}>?only=qr</code>
      </p>
    </div>
  );
}

/** Liens participant / vote — version compacte pour colonne partage */
function LiensDiffusionCompact({
  slug,
  /** Inclure Screen + Overlay (Live) ; en Libre-service → section Diffusion avancée. */
  showScreenOverlay = true,
  /** N’afficher que Screen + Overlay (contenu de « Diffusion avancée »). */
  onlyScreenOverlay = false,
  rehearsalToken = null,
}) {
  const [clientPret, setClientPret] = useState(false);
  const [copied, setCopied] = useState(
    /** @type {null | "join" | "vote" | "screen" | "overlay"} */ (null),
  );

  useEffect(() => {
    if (typeof window !== "undefined") setClientPret(true);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  const enc = encodeURIComponent(slug);
  const pathJoin = withRehearsalQuery(`/join/${enc}`, rehearsalToken);
  const pathVote = withRehearsalQuery(`/p/${enc}`, rehearsalToken);
  const pathScreen = withRehearsalQuery(`/screen/${enc}`, rehearsalToken);
  const pathOverlay = withRehearsalQuery(`/overlay/${enc}`, rehearsalToken);

  const linkAct = {
    fontSize: "0.68rem",
    fontWeight: 700,
    color: "#0f766e",
    background: "rgba(13, 148, 136, 0.08)",
    border: "1px solid rgba(13, 148, 136, 0.22)",
    padding: "0.28rem 0.55rem",
    borderRadius: "999px",
    cursor: "pointer",
  };

  async function copier(path, key) {
    const url = lienDiffusionAbsolu(path);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(key);
    } catch {
      // ignore
    }
  }

  function ouvrir(path) {
    const url = lienDiffusionAbsolu(path);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  /** @param {{ titre: string; path: string; k: string; hint: string; openLabel?: string; copyLabel?: string }} p */
  function cell(p) {
    const abs = clientPret ? lienDiffusionAbsolu(p.path) : "";
    const openLabel = p.openLabel ?? "Ouvrir";
    const copyLabel = p.copyLabel ?? "Copier";
    return (
      <div
        style={{
          padding: "0.62rem 0.68rem",
          borderRadius: "14px",
          border: PREMIUM_BORDER,
          background: "rgba(255,255,255,0.78)",
          minWidth: 0,
        }}
      >
        <p
          style={{
            margin: "0 0 0.25rem 0",
            fontSize: "0.7rem",
            fontWeight: 700,
            color: "#0f172a",
            lineHeight: 1.25,
          }}
        >
          {p.titre}
        </p>
        <p
          title={abs || undefined}
          style={{
            margin: "0 0 0.4rem 0",
            fontSize: "0.62rem",
            color: "#94a3b8",
            fontFamily: "ui-monospace, monospace",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {p.hint}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}>
          <button type="button" onClick={() => ouvrir(p.path)} style={linkAct}>
            {openLabel}
          </button>
          <button type="button" onClick={() => copier(p.path, p.k)} style={linkAct}>
            {copyLabel}
          </button>
          {copied === p.k ? (
            <span style={{ fontSize: "0.62rem", fontWeight: 600, color: "#15803d" }}>OK</span>
          ) : null}
        </div>
      </div>
    );
  }

  const showParticipant = !onlyScreenOverlay;
  const showAdvanced = onlyScreenOverlay || showScreenOverlay;

  return (
    <div
      aria-label="Liens utiles"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr",
        gap: "0.45rem",
      }}
      className="liens-partage-grid"
    >
      {showParticipant
        ? cell({
            titre: "Lien participant",
            path: pathJoin,
            k: "join",
            hint: pathJoin,
            openLabel: "Ouvrir",
            copyLabel: "Copier",
          })
        : null}
      {showAdvanced
        ? cell({
            titre: "Screen (salle)",
            path: pathScreen,
            k: "screen",
            hint: pathScreen,
            openLabel: "Ouvrir",
            copyLabel: "Copier",
          })
        : null}
      {showAdvanced
        ? cell({
            titre: "Overlay OBS",
            path: pathOverlay,
            k: "overlay",
            hint: pathOverlay,
            openLabel: "Ouvrir",
            copyLabel: "Copier",
          })
        : null}
      {showParticipant
        ? cell({
            titre: "Vote /p (deep-link)",
            path: pathVote,
            k: "vote",
            hint: pathVote,
          })
        : null}
      <style>{`
        @media (min-width: 260px) {
          .liens-partage-grid {
            grid-template-columns: 1fr 1fr;
            gap: 0.5rem;
          }
        }
      `}</style>
    </div>
  );
}

/**
 * Section dédiée landing — Partage & accès (régie).
 * @param {{ slug: string; landingEnabled: boolean; eventId: string | null }} props
 */
function SectionPartageLandingEvenement({ slug, landingEnabled, eventId }) {
  const [clientPret, setClientPret] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") setClientPret(true);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  const enc = encodeURIComponent(slug);
  const pathLanding = `/e/${enc}`;

  const linkAct = {
    fontSize: "0.68rem",
    fontWeight: 700,
    color: "#7c3aed",
    background: "rgba(139, 92, 246, 0.08)",
    border: "1px solid rgba(167, 139, 250, 0.22)",
    padding: "0.28rem 0.55rem",
    borderRadius: "999px",
    cursor: "pointer",
  };

  async function copier() {
    const url = lienDiffusionAbsolu(pathLanding);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // ignore
    }
  }

  function ouvrir() {
    const url = lienDiffusionAbsolu(pathLanding);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  const eyebrow = {
    margin: "0 0 0.45rem 0",
    fontSize: "0.65rem",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: "#64748b",
  };

  const landingAdminHref =
    eventId != null
      ? `/admin/events/${encodeURIComponent(eventId)}/landing`
      : "/admin/events";

  if (landingEnabled) {
    const abs = clientPret ? lienDiffusionAbsolu(pathLanding) : "";
    return (
      <div style={{ paddingTop: "0.55rem" }}>
        <p style={eyebrow}>{EVENT_PAGE_LABEL}</p>
        <div
          style={{
            padding: "0.62rem 0.68rem",
            borderRadius: "14px",
            border: PREMIUM_BORDER,
            background: "rgba(255,255,255,0.78)",
            minWidth: 0,
          }}
        >
          <p
            title={abs || undefined}
            style={{
              margin: "0 0 0.4rem 0",
              fontSize: "0.62rem",
              color: "#94a3b8",
              fontFamily: "ui-monospace, monospace",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {pathLanding}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}>
            <button type="button" onClick={() => ouvrir()} style={linkAct}>
              👁 {EVENT_PAGE_VIEW_CTA}
            </button>
            <Link
              href={landingAdminHref}
              style={{
                ...linkAct,
                textDecoration: "none",
              }}
            >
              {EVENT_PAGE_NAV_EMOJI}
            </Link>
            <button type="button" onClick={() => void copier()} style={linkAct}>
              Copier le lien
            </button>
            {copied ? (
              <span style={{ fontSize: "0.62rem", fontWeight: 600, color: "#15803d" }}>OK</span>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ paddingTop: "0.55rem" }}>
      <div
        style={{
          padding: "0.62rem 0.68rem",
          borderRadius: "14px",
          border: PREMIUM_BORDER,
          background: "rgba(248,250,252,0.82)",
          minWidth: 0,
          opacity: 0.92,
        }}
      >
        <p
          style={{
            margin: "0 0 0.25rem 0",
            fontSize: "0.7rem",
            fontWeight: 700,
            color: "#64748b",
            lineHeight: 1.25,
          }}
        >
          {EVENT_PAGE_LABEL}
        </p>
        <p style={{ margin: "0 0 0.55rem 0", fontSize: "0.72rem", color: "#64748b", lineHeight: 1.4 }}>
          {EVENT_PAGE_DISABLED_LABEL} pour cet événement.
        </p>
        <Link
          href={landingAdminHref}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "2rem",
            padding: "0.4rem 0.65rem",
            borderRadius: "12px",
            border: PREMIUM_BORDER,
            background: "#fff",
            color: "#475569",
            fontSize: "0.76rem",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          {EVENT_PAGE_NAV_EMOJI}
        </Link>
      </div>
    </div>
  );
}

/**
 * Colonne droite desktop : QR + liens diffusion.
 * @param {{ slug: string; liveState: string; stateLabel: string; showHeader?: boolean; noSticky?: boolean; qrVariant?: "rail" | "mobile"; sceneBadge?: { label: string; bg: string; color: string; border: string } | null; onQuickLandingPhoto?: () => void; landingPhotoUploading?: boolean; landingPhotoUploadLabel?: string; landingPhotosCount?: number; landingEnabled?: boolean; eventId?: string | null }} props
 */
function SidebarPartageDroit({
  slug,
  liveState,
  stateLabel,
  showHeader = true,
  noSticky = false,
  qrVariant = "rail",
  sceneBadge = null,
  onOverlayCopied,
  onQuickLandingPhoto,
  landingPhotoUploading = false,
  landingPhotoUploadLabel = "📸 Publier une photo",
  landingPhotosCount = 0,
  landingEnabled = false,
  eventId = null,
  /** Libre-service : pas de mention télécommande ; Screen/Overlay en Diffusion avancée. */
  isSelfService = false,
  /** Jeton répétition PUBLIC+TEST — inclus dans les liens / QR participants. */
  rehearsalToken = null,
}) {
  return (
    <aside
      style={{
        position: noSticky ? "static" : "sticky",
        top: noSticky ? undefined : "1.5rem",
        alignSelf: "start",
        width: "100%",
        maxWidth: noSticky ? "none" : "264px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: "0.58rem",
      }}
    >
      {showHeader ? (
        <div>
          <h2
            style={{
              margin: "0 0 0.2rem 0",
              fontSize: "0.82rem",
              fontWeight: 800,
              color: "#0f172a",
              letterSpacing: "-0.02em",
            }}
          >
            Partage & accès
          </h2>
          <p style={{ margin: 0, fontSize: "0.66rem", color: "#64748b", lineHeight: 1.35 }}>
            {isSelfService
              ? "QR participants · liens salle · page événement"
              : "QR participants · écran /screen · télécommande · Overlay OBS"}
          </p>
        </div>
      ) : null}
      <PanneauQrParticipant
        slug={slug}
        liveState={liveState}
        stateLabel={stateLabel}
        variant={qrVariant}
        embedded
        sceneBadge={isSelfService ? null : sceneBadge}
        rehearsalToken={rehearsalToken}
      />
      <div
        style={{
          paddingTop: "0.35rem",
        }}
      >
        <p
          style={{
            margin: "0 0 0.45rem 0",
            fontSize: "0.65rem",
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "#64748b",
          }}
        >
          {isSelfService
            ? "Liens participants"
            : "Liens participant · Screen · Overlay"}
        </p>
        <LiensDiffusionCompact
          slug={slug}
          showScreenOverlay={!isSelfService}
          rehearsalToken={rehearsalToken}
        />
      </div>
      {isSelfService ? (
        <details
          data-testid="regie-diffusion-avancee"
          style={{
            border: PREMIUM_BORDER,
            borderRadius: "14px",
            background: "rgba(255,255,255,0.78)",
            padding: "0.65rem 0.75rem",
          }}
        >
          <summary
            style={{
              cursor: "pointer",
              fontWeight: 800,
              fontSize: "0.76rem",
              color: "#0f172a",
              listStyle: "none",
            }}
          >
            Diffusion avancée
          </summary>
          <div style={{ marginTop: "0.65rem", display: "grid", gap: "0.65rem" }}>
            <p
              style={{
                margin: 0,
                fontSize: "0.68rem",
                color: "#64748b",
                lineHeight: 1.35,
              }}
            >
              Screen salle et Overlay OBS — optionnels en Libre-service.
            </p>
            <LiensDiffusionCompact
              slug={slug}
              onlyScreenOverlay
              rehearsalToken={rehearsalToken}
            />
            <BlocOverlayStreamPresets slug={slug} onCopied={onOverlayCopied} />
          </div>
        </details>
      ) : null}
      <details
        style={{
          border: PREMIUM_BORDER,
          borderRadius: "14px",
          background: "rgba(255,255,255,0.78)",
          padding: "0.65rem 0.75rem",
        }}
      >
        <summary
          style={{
            cursor: "pointer",
            fontWeight: 800,
            fontSize: "0.76rem",
            color: "#0f172a",
            listStyle: "none",
          }}
        >
          Options avancées
        </summary>
        <div style={{ marginTop: "0.65rem", display: "grid", gap: "0.65rem" }}>
          {!isSelfService ? (
            <BlocOverlayStreamPresets slug={slug} onCopied={onOverlayCopied} />
          ) : null}
          <section
            style={{
              border: PREMIUM_BORDER,
              borderRadius: "14px",
              background: "rgba(255,255,255,0.9)",
              padding: "0.7rem 0.75rem",
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "0.78rem",
                fontWeight: 800,
                color: "#0f172a",
              }}
            >
              Galerie live
            </p>
            <p
              style={{
                margin: "0.28rem 0 0 0",
                fontSize: "0.72rem",
                color: "#64748b",
                lineHeight: 1.35,
              }}
            >
              Ajoutez des photos en direct pendant l’événement.
            </p>
            <button
              type="button"
              disabled={landingPhotoUploading}
              onClick={() => onQuickLandingPhoto?.()}
              style={{
                marginTop: "0.55rem",
                width: "100%",
                minHeight: "2.1rem",
                padding: "0.4rem 0.65rem",
                borderRadius: "12px",
                border: "1px solid rgba(251, 146, 60, 0.22)",
                background:
                  "linear-gradient(180deg, rgba(255,247,237,0.98) 0%, rgba(255,237,213,0.9) 100%)",
                color: "#9a3412",
                fontSize: "0.78rem",
                fontWeight: 800,
                cursor: landingPhotoUploading ? "not-allowed" : "pointer",
              }}
            >
              {landingPhotoUploadLabel}
            </button>
            <p
              style={{
                margin: "0.38rem 0 0 0",
                fontSize: "0.68rem",
                color: "#64748b",
                fontWeight: 600,
              }}
            >
              {landingPhotosCount} photo{landingPhotosCount > 1 ? "s" : ""}{" "}
              publiée{landingPhotosCount > 1 ? "s" : ""}
            </p>
          </section>
          <SectionPartageLandingEvenement
            slug={slug}
            landingEnabled={Boolean(landingEnabled)}
            eventId={eventId}
          />
        </div>
      </details>
    </aside>
  );
}

const REGIE_SIDEBAR_DEFAULT_DESC =
  "Pilotez la diffusion, le vote et l’écran en direct.";

const btnGhost = {
  padding: "0.4rem 0.72rem",
  fontSize: "0.8125rem",
  fontWeight: 600,
  borderRadius: "12px",
  border: PREMIUM_BORDER_STRONG,
  background: "rgba(255,255,255,0.92)",
  color: "#374151",
  cursor: "pointer",
  boxShadow: "0 8px 18px rgba(15, 23, 42, 0.04)",
};

/**
 * Liste stats régie : barres horizontales, ordre stable (pas de tri votes).
 * @param {{
 *   options: Array<{ id: string; label: string; voteCount: number; pct: number; showBonneReponse?: boolean; showMauvaiseReponse?: boolean }>;
 *   keyPrefix?: string;
 * }} props
 */
function RegieOptionStatsList({ options, keyPrefix = "opt-stat" }) {
  if (!Array.isArray(options) || options.length === 0) return null;
  return (
    <div style={{ display: "grid", gap: "0.4rem", marginTop: "0.35rem" }}>
      {options.map((opt) => {
        const bar = getRegieOptionStatBarStyles({
          pct: opt.pct,
          highlight: Boolean(opt.showBonneReponse),
        });
        return (
          <div key={`${keyPrefix}-${opt.id}`} style={{ display: "grid", gap: "0.2rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <span
                style={{
                  flex: 1,
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "#0f172a",
                  overflowWrap: "anywhere",
                }}
              >
                {opt.label}
                {opt.showBonneReponse ? (
                  <span
                    style={{
                      marginLeft: "0.4rem",
                      fontSize: "0.66rem",
                      fontWeight: 800,
                      color: "#166534",
                      background: "#dcfce7",
                      borderRadius: "999px",
                      padding: "0.1rem 0.4rem",
                    }}
                  >
                    Bonne réponse
                  </span>
                ) : null}
                {opt.showMauvaiseReponse ? (
                  <span
                    style={{
                      marginLeft: "0.4rem",
                      fontSize: "0.66rem",
                      fontWeight: 800,
                      color: "#9f1239",
                      background: "#ffe4e6",
                      borderRadius: "999px",
                      padding: "0.1rem 0.4rem",
                    }}
                  >
                    Mauvaise
                  </span>
                ) : null}
              </span>
              <span
                style={{
                  flexShrink: 0,
                  fontSize: "0.74rem",
                  fontWeight: 800,
                  color: "#334155",
                }}
              >
                {formatRegieOptionStatMeta(opt)}
              </span>
            </div>
            <div style={bar.track}>
              <div style={bar.fill} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const REGIE_PREVIEW_JOIN_LS_PREFIX = "avote_regie_preview_join_";
/** Colonne gauche réduite (desktop) — persistant par événement */
const REGIE_LEFT_COLLAPSED_LS_PREFIX = "avote_regie_left_collapsed_";
const LEADS_LAST_SEEN_LS_PREFIX = "avote_leads_seen_at_";

/**
 * @param {{
 *   slug: string;
 *   eventId: string | null;
 *   newLeadCount?: number;
 *   layout: "beside" | "below" | "drawer";
 *   onHide?: () => void;
 *   fused?: boolean;
 * }} props
 */
function RegiePublicPreviewPanel({
  slug,
  // eventId / newLeadCount : conservés pour compat appelants (liens retirés du panneau).
  eventId: _eventId,
  newLeadCount: _newLeadCount = 0,
  layout,
  onHide,
  fused = false,
}) {
  void _eventId;
  void _newLeadCount;
  /** Responsive local — le panel est aussi monté hors de RegieEventPage (drawer mobile). */
  const desktop = useBreakpointMin(1024);
  const fitMode = getRegiePublicPreviewFitMode(layout);
  const [iframeError, setIframeError] = useState(false);
  const stageRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [phoneSize, setPhoneSize] = useState(() =>
    computeRegiePublicPreviewPhoneSize(
      desktop ? 420 : 360,
      desktop ? 900 : 640,
      { mode: fitMode },
    ),
  );
  const joinPath = `/join/${encodeURIComponent(slug)}`;

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setPhoneSize(
        computeRegiePublicPreviewPhoneSize(
          width,
          fitMode === "contain" ? height : Number.POSITIVE_INFINITY,
          { mode: fitMode },
        ),
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitMode]);

  const shell = getRegiePublicPreviewShellStyle({
    layout,
    fused,
    phoneHeight: phoneSize.height,
  });
  const stageStyle = getRegiePublicPreviewPhoneStageStyle({
    naturalHeight: fitMode === "width",
  });

  const openPreviewFull = () => {
    if (typeof window === "undefined") return;
    window.open(
      `${window.location.origin}${joinPath}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const phoneFrameStyle = getRegiePublicPreviewPhoneFrameStyle(phoneSize);

  return (
    <section
      style={{
        ...shell,
        borderRadius: 0,
        border: "none",
        background: "transparent",
        boxShadow: "none",
        overflow: "visible",
        boxSizing: "border-box",
      }}
      aria-label="Aperçu public salle"
    >
      <div
        style={{
          flex: fitMode === "contain" ? 1 : "0 0 auto",
          minHeight: fitMode === "contain" ? 0 : undefined,
          position: "relative",
          display: "flex",
          flexDirection: "column",
          borderRadius: fused ? "32px" : "30px",
          overflow: "hidden",
          background:
            "radial-gradient(circle at 50% 0%, rgba(139,92,246,0.26) 0%, rgba(15,23,42,0) 36%), radial-gradient(circle at 15% 20%, rgba(59,130,246,0.14) 0%, rgba(15,23,42,0) 28%), linear-gradient(180deg, #020617 0%, #0f172a 56%, #111827 100%)",
          boxShadow: fused
            ? "0 26px 60px rgba(2, 6, 23, 0.28)"
            : "0 24px 54px rgba(15, 23, 42, 0.20)",
          isolation: "isolate",
        }}
      >
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at top, rgba(167,139,250,0.18) 0%, rgba(167,139,250,0) 34%), linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 22%)",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "relative",
            zIndex: 2,
            flex: "0 0 auto",
            padding: desktop ? "0.95rem 1.1rem 0.35rem" : "0.85rem 0.9rem 0.3rem",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "0.7rem 1rem",
          }}
        >
          <div style={{ minWidth: 0, flex: "1 1 220px" }}>
            <p
              style={{
                margin: 0,
                fontSize: getRegiePublicPreviewTitleFontSize(desktop),
                fontWeight: 800,
                color: "#f8fafc",
                letterSpacing: "-0.02em",
              }}
            >
              Ce que voit votre audience
            </p>
            <p
              style={{
                margin: "0.16rem 0 0 0",
                fontSize: "0.7rem",
                color: "rgba(226,232,240,0.72)",
                lineHeight: 1.35,
              }}
            >
              Simulation smartphone — défilement dans l’aperçu
            </p>
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "flex-end",
              gap: "0.45rem",
              alignItems: "center",
            }}
          >
            <button
              type="button"
              onClick={openPreviewFull}
              style={{
                ...btnGhost,
                fontSize: "0.72rem",
                padding: "0.38rem 0.72rem",
                background: "rgba(255,255,255,0.08)",
                borderColor: "rgba(255,255,255,0.12)",
                color: "#f8fafc",
                boxShadow: "none",
                backdropFilter: "blur(8px)",
              }}
            >
              Agrandir
            </button>
            {onHide ? (
              <button
                type="button"
                onClick={onHide}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "rgba(226,232,240,0.78)",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  padding: "0.22rem 0.12rem",
                  cursor: "pointer",
                }}
              >
                Masquer
              </button>
            ) : null}
          </div>
        </div>
        <div ref={stageRef} style={stageStyle}>
          <div style={phoneFrameStyle}>
            {iframeError ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  padding: "1.4rem",
                  textAlign: "center",
                  color: "#94a3b8",
                  fontSize: "0.85rem",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  boxSizing: "border-box",
                  background: "rgba(15,23,42,0.92)",
                }}
              >
                <p style={{ margin: "0 0 0.75rem 0", fontWeight: 600 }}>
                  Impossible de charger l’aperçu.
                </p>
                <button
                  type="button"
                  onClick={openPreviewFull}
                  style={{
                    ...btnGhost,
                    fontSize: "0.78rem",
                    background: "rgba(255,255,255,0.08)",
                    color: "#e2e8f0",
                    borderColor: "rgba(255,255,255,0.12)",
                    boxShadow: "none",
                  }}
                >
                  Ouvrir /join dans un nouvel onglet
                </button>
              </div>
            ) : (
              <iframe
                key={slug}
                title={`Aperçu salle ${slug}`}
                src={joinPath}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                onLoad={() => setIframeError(false)}
                onError={() => setIframeError(true)}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  border: "none",
                  display: "block",
                  background: "#0f172a",
                }}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Option affichage auto des résultats : délai après fermeture du vote
 * (même logique métier que « Afficher les résultats »).
 * @param {{ embedded?: boolean; embeddedDividerAbove?: boolean }} props
 */
function RegieAutoRevealCard({
  eventId,
  autoReveal,
  autoRevealDelaySec,
  onSaved,
  embedded = false,
  embeddedDividerAbove = true,
}) {
  const [enabled, setEnabled] = useState(Boolean(autoReveal));
  const [delaySec, setDelaySec] = useState(
    [3, 5, 10].includes(Number(autoRevealDelaySec))
      ? Number(autoRevealDelaySec)
      : 5,
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(/** @type {string | null} */ (null));

  useEffect(() => {
    setEnabled(Boolean(autoReveal));
    setDelaySec(
      [3, 5, 10].includes(Number(autoRevealDelaySec))
        ? Number(autoRevealDelaySec)
        : 5,
    );
  }, [autoReveal, autoRevealDelaySec]);

  async function patch(body) {
    if (!eventId) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/auto-reveal-settings`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Erreur ${res.status}`);
      }
      await onSaved?.();
    } catch (e) {
      setErr(e.message || "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  if (!eventId) return null;

  const moduleShell = {
    display: "flex",
    flexDirection: "column",
    gap: "0.7rem",
    padding: "clamp(0.85rem, 2.5vw, 1rem) clamp(0.9rem, 2.8vw, 1.05rem)",
    borderRadius: "14px",
    background:
      "linear-gradient(145deg, rgba(237, 233, 254, 0.98) 0%, rgba(224, 231, 255, 0.92) 55%, rgba(238, 242, 255, 0.95) 100%)",
    border: "1px solid rgba(129, 140, 248, 0.28)",
    boxShadow:
      "inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 10px 24px rgba(99, 102, 241, 0.1)",
  };

  const inner = (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "0.65rem",
        }}
      >
        <div style={{ flex: "1 1 auto", minWidth: 0, display: "grid", gap: "0.32rem" }}>
          <p
            style={{
              margin: 0,
              fontSize: "0.84rem",
              fontWeight: 800,
              color: "#312e81",
              letterSpacing: "-0.02em",
              lineHeight: 1.3,
            }}
          >
            <span aria-hidden style={{ marginRight: "0.28rem" }}>
              ⏱
            </span>
            Affichage automatique des résultats
          </p>
          <p
            style={{
              margin: 0,
              fontSize: "0.74rem",
              fontWeight: 500,
              color: "#4338ca",
              lineHeight: 1.45,
            }}
          >
            Affiche automatiquement les résultats après la fermeture du vote
            (même action que « Afficher les résultats »).
          </p>
        </div>
        <label
          style={{
            flexShrink: 0,
            display: "inline-flex",
            alignItems: "center",
            cursor: busy ? "wait" : "pointer",
            marginTop: "0.1rem",
          }}
          title={
            enabled
              ? "Désactiver l’affichage automatique"
              : "Activer l’affichage automatique"
          }
        >
          <input
            type="checkbox"
            checked={enabled}
            disabled={busy}
            onChange={(e) => {
              const v = e.target.checked;
              setEnabled(v);
              void patch({ autoReveal: v, autoRevealDelaySec: delaySec });
            }}
            style={{
              position: "absolute",
              width: 1,
              height: 1,
              padding: 0,
              margin: -1,
              overflow: "hidden",
              clip: "rect(0, 0, 0, 0)",
              whiteSpace: "nowrap",
              border: 0,
            }}
            aria-label="Affichage automatique des résultats"
          />
          <span
            aria-hidden
            style={{
              position: "relative",
              display: "inline-block",
              width: "2.85rem",
              height: "1.55rem",
              borderRadius: "999px",
              background: enabled
                ? "linear-gradient(180deg, #6366f1 0%, #4f46e5 100%)"
                : "rgba(148, 163, 184, 0.55)",
              boxShadow: enabled
                ? "inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 12px rgba(79, 70, 229, 0.35)"
                : "inset 0 1px 2px rgba(15, 23, 42, 0.08)",
              transition: "background 0.2s ease, box-shadow 0.2s ease",
            }}
          >
            <span
              style={{
                position: "absolute",
                top: "0.14rem",
                left: enabled ? "calc(100% - 1.28rem - 0.14rem)" : "0.14rem",
                width: "1.28rem",
                height: "1.28rem",
                borderRadius: "50%",
                background: "#fff",
                boxShadow: "0 2px 6px rgba(15, 23, 42, 0.18)",
                transition: "left 0.2s ease",
              }}
            />
          </span>
        </label>
      </div>

      {enabled ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.45rem 0.6rem",
            padding: "0.55rem 0.65rem",
            borderRadius: "10px",
            background: "rgba(255, 255, 255, 0.62)",
            border: "1px solid rgba(165, 180, 252, 0.45)",
          }}
        >
          <span
            style={{
              fontSize: "0.74rem",
              fontWeight: 700,
              color: "#3730a3",
              whiteSpace: "nowrap",
            }}
          >
            Délai avant affichage&nbsp;:
          </span>
          <select
            value={delaySec}
            disabled={busy}
            onChange={(e) => {
              const n = Number(e.target.value);
              setDelaySec(n);
              void patch({ autoReveal: true, autoRevealDelaySec: n });
            }}
            aria-label="Délai avant affichage des résultats"
            style={{
              flex: "1 1 8rem",
              minWidth: "7.5rem",
              maxWidth: "100%",
              padding: "0.42rem 2rem 0.42rem 0.55rem",
              borderRadius: "9px",
              border: "1px solid rgba(99, 102, 241, 0.35)",
              fontSize: "0.8rem",
              fontWeight: 700,
              color: "#1e1b4b",
              background: "#fff",
              cursor: busy ? "wait" : "pointer",
            }}
          >
            <option value={3}>3 secondes</option>
            <option value={5}>5 secondes</option>
            <option value={10}>10 secondes</option>
          </select>
        </div>
      ) : null}

      {err ? (
        <p
          style={{ color: "#b91c1c", fontSize: "0.72rem", margin: 0, fontWeight: 600 }}
          role="alert"
        >
          {err}
        </p>
      ) : null}

      <p
        style={{
          margin: 0,
          fontSize: "0.68rem",
          color: "#5b21b6",
          lineHeight: 1.45,
          fontWeight: 500,
          opacity: 0.92,
        }}
      >
        Le compte à rebours est annulé si vous changez manuellement l’affichage
        (question, noir, résultats, etc.).
      </p>
    </>
  );

  if (embedded) {
    const divider = embeddedDividerAbove;
    return (
      <div
        style={{
          ...moduleShell,
          marginTop: divider ? "0.7rem" : "0.55rem",
          ...(divider
            ? {
                borderTop: "1px solid rgba(199, 210, 254, 0.5)",
                paddingTop: "clamp(0.95rem, 2.8vw, 1.1rem)",
              }
            : {}),
        }}
      >
        {inner}
      </div>
    );
  }

  return (
    <div style={moduleShell}>
      {inner}
    </div>
  );
}

/**
 * Contenu structuré sidebar / drawer (header, corps, pied optionnel).
 * @param {{
 *   title?: string | null;
 *   slug?: string | null;
 *   descriptionText: string;
 *   descriptionStored?: string | null;
 *   eventId?: string | null;
 *   onDescriptionSaved?: () => void | Promise<void>;
 *   stateLabel: string;
 *   liveState: string;
 *   sceneBadge?: { label: string; bg: string; color: string; border: string } | null;
 *   onCloseDrawer?: () => void;
 *   autoReveal?: boolean;
 *   autoRevealDelaySec?: number;
 *   onAutoRevealSaved?: () => void | Promise<void>;
 *   joinPreviewDesktop?: boolean;
 *   previewJoinOpen?: boolean;
 *   onTogglePreviewJoin?: () => void;
 *   onOpenJoinPreviewMobile?: () => void;
 *   newLeadCount?: number;
 * }} props
 */
function RegieSidebarInner({
  title,
  slug,
  descriptionText: _descriptionText,
  descriptionStored: _descriptionStored = null,
  eventId = null,
  onDescriptionSaved: _onDescriptionSaved,
  stateLabel: _stateLabel,
  liveState: _liveState,
  sceneBadge: _sceneBadge = null,
  onCloseDrawer,
  autoReveal = false,
  autoRevealDelaySec = 5,
  onAutoRevealSaved,
  joinPreviewDesktop = false,
  previewJoinOpen = false,
  onTogglePreviewJoin,
  onOpenJoinPreviewMobile,
  newLeadCount: _newLeadCount = 0,
}) {
  return (
    <>
      {onCloseDrawer ? (
        <header
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <button type="button" onClick={onCloseDrawer} style={btnGhost}>
              Fermer
            </button>
          </div>
        </header>
      ) : null}

      <div
        style={{
          marginBottom: "0.65rem",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "1rem",
            fontWeight: 800,
            color: "#111827",
            lineHeight: 1.3,
            letterSpacing: "-0.02em",
          }}
        >
          {title || "Événement"}
        </p>
      </div>

      {eventId ? (
        <>
          <Link
            href={`/admin/event/${encodeURIComponent(eventId)}/analytics`}
            target="_blank"
            rel="noopener noreferrer"
            className="regie-universe-tile regie-universe-tile--analytics"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.35rem",
              boxSizing: "border-box",
              width: "100%",
              marginBottom: "0.45rem",
              padding: "0.43rem 0.65rem",
              fontSize: "0.76rem",
              fontWeight: 700,
              borderRadius: "9px",
              border: "1px solid rgba(16, 185, 129, 0.22)",
              background: "rgba(16, 185, 129, 0.08)",
              color: "#047857",
              textDecoration: "none",
              lineHeight: 1.25,
            }}
          >
            <span aria-hidden style={{ fontSize: "0.85rem" }}>
              📊
            </span>
            Statistiques de l&apos;événement
          </Link>
          <Link
            href={`/admin/event/${encodeURIComponent(eventId)}/leads`}
            target="_blank"
            rel="noopener noreferrer"
            className="regie-universe-tile regie-universe-tile--contacts"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.35rem",
              boxSizing: "border-box",
              width: "100%",
              marginBottom: "0.65rem",
              padding: "0.43rem 0.65rem",
              fontSize: "0.76rem",
              fontWeight: 700,
              borderRadius: "9px",
              border: "1px solid rgba(124, 58, 237, 0.22)",
              background: "rgba(124, 58, 237, 0.08)",
              color: "#6d28d9",
              textDecoration: "none",
              lineHeight: 1.25,
            }}
          >
            <span aria-hidden style={{ display: "inline-flex", flexShrink: 0 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect
                  x="5"
                  y="3.5"
                  width="14"
                  height="17"
                  rx="2.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <circle
                  cx="12"
                  cy="9"
                  r="2.4"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <path
                  d="M8.2 16.5c.7-1.7 2-2.6 3.8-2.6s3.1.9 3.8 2.6"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            Contacts de l&apos;événement
          </Link>
        </>
      ) : null}
      {eventId ? (
        <style>{`
          .regie-universe-tile--analytics,
          .regie-universe-tile--contacts {
            transition:
              background-color 0.18s ease,
              border-color 0.18s ease,
              color 0.18s ease;
          }
          @media (hover: hover) {
            .regie-universe-tile--analytics:hover {
              background: rgba(16, 185, 129, 0.14) !important;
              border-color: rgba(16, 185, 129, 0.32) !important;
            }
            .regie-universe-tile--contacts:hover {
              background: rgba(124, 58, 237, 0.14) !important;
              border-color: rgba(124, 58, 237, 0.32) !important;
            }
          }
        `}</style>
      ) : null}

      {((slug &&
        (joinPreviewDesktop ? onTogglePreviewJoin : onOpenJoinPreviewMobile)) ||
        eventId) ? (
        <div
          style={{
            ...CARD,
            padding: "0.65rem 0.75rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.45rem",
            borderColor: "#e0e7ff",
            background: "linear-gradient(180deg, #fafbff 0%, #f5f7ff 100%)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "0.68rem",
              fontWeight: 800,
              letterSpacing: "0.06em",
              color: "#4338ca",
              textTransform: "uppercase",
            }}
          >
            Ma salle
          </p>
          {slug &&
          (joinPreviewDesktop ? onTogglePreviewJoin : onOpenJoinPreviewMobile) ? (
            <>
              <p
                style={{
                  margin: 0,
                  fontSize: "0.68rem",
                  color: "#64748b",
                  lineHeight: 1.4,
                }}
              >
                Aperçu de la page participant (join), pas l’écran de projection.
              </p>
              <button
                type="button"
                onClick={() =>
                  joinPreviewDesktop
                    ? onTogglePreviewJoin?.()
                    : onOpenJoinPreviewMobile?.()
                }
                style={{
                  width: "100%",
                  padding: "0.45rem 0.6rem",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  borderRadius: "9px",
                  border: "1px solid #c7d2fe",
                  background:
                    "linear-gradient(180deg, #eef2ff 0%, #e0e7ff 100%)",
                  color: "#312e81",
                  cursor: "pointer",
                }}
              >
                {joinPreviewDesktop
                  ? previewJoinOpen
                    ? "Masquer l’aperçu public"
                    : "Aperçu public"
                  : "Aperçu public"}
              </button>
              {eventId ? (
                <>
                  <div
                    style={{
                      width: "100%",
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "0.45rem",
                    }}
                  >
                    <Link
                      href={`/admin/events/${encodeURIComponent(eventId)}/live`}
                      className="regie-universe-tile regie-universe-tile--live"
                      style={{
                        boxSizing: "border-box",
                        textAlign: "center",
                        padding: "0.43rem 0.6rem",
                        fontSize: "0.77rem",
                        fontWeight: 700,
                        borderRadius: "9px",
                        border: "1px solid rgba(59, 130, 246, 0.24)",
                        background: "rgba(59, 130, 246, 0.12)",
                        color: "#1e3a8a",
                        textDecoration: "none",
                      }}
                    >
                      <LiveMicroLabel iconSize={13} gap="0.3rem" />
                    </Link>
                    <Link
                      href={`/admin/events/${encodeURIComponent(eventId)}/landing`}
                      className="regie-universe-tile regie-universe-tile--landing"
                      style={{
                        boxSizing: "border-box",
                        textAlign: "center",
                        padding: "0.43rem 0.6rem",
                        fontSize: "0.77rem",
                        fontWeight: 700,
                        borderRadius: "9px",
                        border: "1px solid rgba(168, 85, 247, 0.24)",
                        background: "rgba(168, 85, 247, 0.12)",
                        color: "#6d28d9",
                        textDecoration: "none",
                      }}
                    >
                      {EVENT_PAGE_NAV_SHORT_EMOJI}
                    </Link>
                  </div>
                  <style>{`
                    .regie-universe-tile {
                      transition:
                        background-color 0.18s ease,
                        border-color 0.18s ease,
                        color 0.18s ease;
                    }
                    @media (hover: hover) {
                      .regie-universe-tile--live:hover {
                        background: rgba(59, 130, 246, 0.18) !important;
                        border-color: rgba(59, 130, 246, 0.32) !important;
                      }
                      .regie-universe-tile--landing:hover {
                        background: rgba(168, 85, 247, 0.18) !important;
                        border-color: rgba(168, 85, 247, 0.32) !important;
                      }
                    }
                  `}</style>
                </>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * @param {{
 *   title?: string | null;
 *   slug?: string | null;
 *   descriptionText: string;
 *   descriptionStored?: string | null;
 *   eventId?: string | null;
 *   onDescriptionSaved?: () => void | Promise<void>;
 *   stateLabel: string;
 *   liveState: string;
 *   sceneBadge?: { label: string; bg: string; color: string; border: string } | null;
 *   pollsBlock?: import("react").ReactNode;
 *   autoReveal?: boolean;
 *   autoRevealDelaySec?: number;
 *   onAutoRevealSaved?: () => void | Promise<void>;
 *   joinPreviewDesktop?: boolean;
 *   previewJoinOpen?: boolean;
 *   onTogglePreviewJoin?: () => void;
 *   onOpenJoinPreviewMobile?: () => void;
 *   onRequestCollapse?: () => void;
 * }} props
 */
function SidebarRegieDesktop(props) {
  const { pollsBlock, onRequestCollapse, ...inner } = props;
  return (
    <aside
      style={{
        position: "sticky",
        top: "0.7rem",
        alignSelf: "stretch",
        width: "min(272px, 100%)",
        maxWidth: "272px",
        height: "100%",
        minHeight: 0,
        overflowY: "auto",
        boxSizing: "border-box",
        padding: "1rem 0.9rem",
        background: "linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(248,250,252,0.9) 100%)",
        border: PREMIUM_BORDER,
        borderRadius: "22px",
        boxShadow: PREMIUM_SHADOW,
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
    >
      {typeof onRequestCollapse === "function" ? (
        <button
          type="button"
          onClick={onRequestCollapse}
          title="Masquer la colonne gauche pour plus d’espace au centre"
          aria-label="Réduire la colonne gauche"
          style={{
            flexShrink: 0,
            width: "100%",
            padding: "0.48rem 0.6rem",
            borderRadius: "12px",
            border: PREMIUM_BORDER,
            background: "rgba(255,255,255,0.76)",
            color: "#475569",
            fontSize: "0.72rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ⟨ Réduire le panneau
        </button>
      ) : null}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: "1rem",
          width: "100%",
        }}
      >
        <div style={{ flexShrink: 0 }}>
          <RegieSidebarInner {...inner} />
        </div>
        {pollsBlock}
      </div>
    </aside>
  );
}

/**
 * @param {{
 *   open: boolean;
 *   onClose: () => void;
 *   title?: string | null;
 *   slug?: string | null;
 *   descriptionText: string;
 *   descriptionStored?: string | null;
 *   eventId?: string | null;
 *   onDescriptionSaved?: () => void | Promise<void>;
 *   stateLabel: string;
 *   liveState: string;
 *   sceneBadge?: { label: string; bg: string; color: string; border: string } | null;
 *   pollsBlock?: import("react").ReactNode;
 *   autoReveal?: boolean;
 *   autoRevealDelaySec?: number;
 *   onAutoRevealSaved?: () => void | Promise<void>;
 *   joinPreviewDesktop?: boolean;
 *   previewJoinOpen?: boolean;
 *   onTogglePreviewJoin?: () => void;
 *   onOpenJoinPreviewMobile?: () => void;
 * }} props
 */
function RegieSidebarDrawer({
  open,
  onClose,
  title,
  slug,
  descriptionText,
  descriptionStored,
  eventId,
  onDescriptionSaved,
  stateLabel,
  liveState,
  sceneBadge = null,
  pollsBlock = null,
  autoReveal = false,
  autoRevealDelaySec = 5,
  onAutoRevealSaved,
  joinPreviewDesktop = false,
  previewJoinOpen = false,
  onTogglePreviewJoin,
  onOpenJoinPreviewMobile,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        pointerEvents: "auto",
      }}
      aria-modal="true"
      role="dialog"
      aria-label="Menu régie"
    >
      <button
        type="button"
        aria-label="Fermer le menu"
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          border: "none",
          padding: 0,
          margin: 0,
          background: "rgba(15, 23, 42, 0.45)",
          cursor: "pointer",
        }}
      />
      <div
        id="regie-menu-drawer"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          bottom: 0,
          width: "min(88vw, 280px)",
          maxWidth: "280px",
          background: "#fff",
          boxShadow: "4px 0 24px rgba(0,0,0,0.12)",
          boxSizing: "border-box",
          padding: "1.15rem 1rem",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "1.1rem",
        }}
      >
        <RegieSidebarInner
          title={title}
          slug={slug}
          descriptionText={descriptionText}
          descriptionStored={descriptionStored}
          eventId={eventId}
          onDescriptionSaved={onDescriptionSaved}
          stateLabel={stateLabel}
          liveState={liveState}
          sceneBadge={sceneBadge}
          onCloseDrawer={onClose}
          autoReveal={autoReveal}
          autoRevealDelaySec={autoRevealDelaySec}
          onAutoRevealSaved={onAutoRevealSaved}
          joinPreviewDesktop={joinPreviewDesktop}
          previewJoinOpen={previewJoinOpen}
          onTogglePreviewJoin={onTogglePreviewJoin}
          onOpenJoinPreviewMobile={onOpenJoinPreviewMobile}
        />
        {pollsBlock}
      </div>
    </div>
  );
}

/**
 * Plein écran mobile : aperçu /join (iframe), temps réel inchangé.
 */
function RegiePreviewJoinDrawerMobile({ open, onClose, slug, eventId }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !slug) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1002,
        display: "flex",
        flexDirection: "column",
        background: "#f1f5f9",
        padding: "max(0.5rem, env(safe-area-inset-top)) max(0.5rem, env(safe-area-inset-right)) max(0.65rem, env(safe-area-inset-bottom)) max(0.5rem, env(safe-area-inset-left))",
        boxSizing: "border-box",
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Aperçu public salle"
    >
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: "border-box",
        }}
      >
        <RegiePublicPreviewPanel
          key={slug}
          slug={slug}
          eventId={eventId}
          layout="drawer"
          onHide={onClose}
        />
      </div>
    </div>
  );
}

export default function RegieEventPage() {
  const router = useRouter();
  const desktop = useBreakpointMin(1024);
  const desktopSplitWide = useBreakpointMin(1400);
  const params = useParams();
  const rawId = params?.eventId;
  const eventId =
    typeof rawId === "string" ? rawId : Array.isArray(rawId) ? rawId[0] : null;

  useEffect(() => {
    if (typeof window === "undefined") return;
    setMobileFullRegie(
      readForceFullRegieFromSearch(window.location.search),
    );
  }, [eventId]);

  const [eventData, setEventData] = useState(null);
  const [eventCredits, setEventCredits] = useState(/** @type {number | null} */ (null));
  const [activationsAvailable, setActivationsAvailable] = useState(
    /** @type {Record<string, number> | null} */ (null),
  );
  const [startRealPlanModalOpen, setStartRealPlanModalOpen] = useState(false);
  const [topupModalOpen, setTopupModalOpen] = useState(false);
  const [topupBusyPack, setTopupBusyPack] = useState(
    /** @type {number | null} */ (null),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [chronoDays, setChronoDays] = useState(0);
  const [chronoHours, setChronoHours] = useState(0);
  const [chronoMinutes, setChronoMinutes] = useState(2);
  const [chronoSeconds, setChronoSeconds] = useState(0);
  const [chronoTick, setChronoTick] = useState(0);
  /** Tick 1 s — décompte Pilotage depuis Event.autoRevealShowResultsAt. */
  const [autoRevealTick, setAutoRevealTick] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  /** Mobile &lt;1024 : `?full=1` ou lien « Régie complète » → chrome régie dense. */
  const [mobileFullRegie, setMobileFullRegie] = useState(false);
  const [telecommandeQrOpen, setTelecommandeQrOpen] = useState(false);
  /** QR accès télécommande orga (≠ QR participant sheet). */
  const [telecommandeAccessQrOpen, setTelecommandeAccessQrOpen] =
    useState(false);
  const [telecommandeQuestionsOpen, setTelecommandeQuestionsOpen] =
    useState(false);
  /** Aperçu /join intégré (desktop split) — persistant par événement */
  const [previewJoinOpen, setPreviewJoinOpen] = useState(false);
  const [mobileJoinPreviewOpen, setMobileJoinPreviewOpen] = useState(false);
  const [liveAnswersOpen, setLiveAnswersOpen] = useState(false);
  /** Chrono : panneau « Régler » replié (régie simplifiée). */
  const [chronoReglerOpen, setChronoReglerOpen] = useState(false);
  const [landingPhotoUploadPhase, setLandingPhotoUploadPhase] = useState(
    /** @type {null | "optimizing" | "uploading"} */ (null),
  );
  const landingPhotoUploading = landingPhotoUploadPhase != null;
  const landingPhotoUploadLabel =
    landingPhotoUploadPhase === "optimizing"
      ? "Optimisation de la photo…"
      : landingPhotoUploadPhase === "uploading"
        ? "Envoi photo…"
        : "📸 Publier une photo";
  /** Desktop : colonne gauche (questions + liens) repliée */
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(false);
  /** Présence /screen — false tant que non confirmé par socket (évite un faux « 0 »). */
  const [screenMainConnected, setScreenMainConnected] = useState(false);
  const [screenBConnected, setScreenBConnected] = useState(false);
  const [screenMainPresenceKnown, setScreenMainPresenceKnown] = useState(false);
  const [screenBPresenceKnown, setScreenBPresenceKnown] = useState(false);
  /** Total clients /screen (événement `screen:count` déjà émis côté serveur). */
  const [screenClientsCount, setScreenClientsCount] = useState(
    /** @type {number | null} */ (null),
  );
  const [socketConnected, setSocketConnected] = useState(false);
  const [socketReconnecting, setSocketReconnecting] = useState(false);
  const [screenBDisplayState, setScreenBDisplayState] = useState(
    /** @type {"question" | "results" | "waiting" | "black"} */ ("waiting"),
  );
  /** Écran B : false = suit A (défaut), true = affichage indépendant (localStorage + socket). */
  const [screenBIndependent, setScreenBIndependent] = useState(false);
  /** Alternance automatique question ↔ résultats (régie uniquement) */
  const [autoRotate, setAutoRotate] = useState(false);
  const [autoRotateQuestionSec, setAutoRotateQuestionSec] = useState(10);
  const [autoRotateResultsSec, setAutoRotateResultsSec] = useState(5);
  const [addQuestionModalOpen, setAddQuestionModalOpen] = useState(false);
  /** LOT-3 QA — sélection playlist (consultation) ; jamais liée aux sockets / antenne. */
  const [selectedPollId, setSelectedPollId] = useState(/** @type {string | null} */ (null));
  const [toastNotif, setToastNotif] = useState(/** @type {string | null} */ (null));
  const [newLeadCount, setNewLeadCount] = useState(0);
  const [contestEligibleCount, setContestEligibleCount] = useState(0);
  const [contestEligibleLoading, setContestEligibleLoading] = useState(false);
  const [contestEligibleError, setContestEligibleError] = useState(
    /** @type {string | null} */ (null),
  );
  const [contestDrawModalOpen, setContestDrawModalOpen] = useState(false);
  const [contestReplaceModalOpen, setContestReplaceModalOpen] = useState(false);
  const [contestReplaceWinnerId, setContestReplaceWinnerId] = useState("");
  const [contestDrawResult, setContestDrawResult] = useState(
    /** @type {{
     *   pollId: string;
     *   drawId: string;
     *   winner: { firstName: string; phone: string; email: string | null } | null;
     *   contestPrize: string | null;
   } | null} */ (null),
  );
  const [pollDrawSummary, setPollDrawSummary] = useState(
    /** @type {Record<string, { totalDraws: number; totalWinners: number; contestWinnerCount: number }>} */ ({}),
  );
  const [contestWinners, setContestWinners] = useState(
    /** @type {{ id: string; drawId: string; position: number; firstName: string; lastName: string | null; phone: string; email: string | null; status: string; createdAt: string }[]} */ ([]),
  );
  const [contestWinnersLoading, setContestWinnersLoading] = useState(false);
  const [contestWinnersError, setContestWinnersError] = useState(
    /** @type {string | null} */ (null),
  );
  const [editPollModalOpen, setEditPollModalOpen] = useState(false);
  const [editingPoll, setEditingPoll] = useState(/** @type {any | null} */ (null));
  const [editDraftType, setEditDraftType] = useState("");
  const [editQuestionText, setEditQuestionText] = useState("");
  const [editContestPrize, setEditContestPrize] = useState("");
  const [editContestWinnerCount, setEditContestWinnerCount] = useState(1);
  const [editQuizCorrectOrder, setEditQuizCorrectOrder] = useState(0);
  const [editOptionLabels, setEditOptionLabels] = useState(
    /** @type {string[]} */ (["", ""]),
  );
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [finishBusy, setFinishBusy] = useState(false);
  const [editLeadTriggerOrder, setEditLeadTriggerOrder] = useState(0);
  const [editFormTemplateKey, setEditFormTemplateKey] = useState(
    /** @type {string | null} */ (null),
  );
  const [editFormDefinition, setEditFormDefinition] = useState(
    /** @type {object | null} */ (null),
  );
  const [editUsedFieldIds, setEditUsedFieldIds] = useState(
    /** @type {string[]} */ ([]),
  );
  const [editUsedOptionIdsByField, setEditUsedOptionIdsByField] = useState(
    /** @type {Record<string, string[]>} */ ({}),
  );
  const [editModalError, setEditModalError] = useState(
    /** @type {string | null} */ (null),
  );

  const loadPollAbortRef = useRef(null);
  const fetchEventGenerationRef = useRef(0);
  /** Offset client−serveur figé tant que serverNow/startedAt du chrono n’ont pas changé. */
  const chronoClockSlotRef = useRef({
    offsetMs: 0,
    serverNow: /** @type {string | null} */ (null),
    startedAt: /** @type {string | null} */ (null),
  });
  const socketRef = useRef(null);
  const autoRotateRef = useRef(false);
  const screenBIndependentRef = useRef(false);
  const pollIdRef = useRef(/** @type {string | null} */ (null));
  const displayStateRefRegie = useRef("waiting");
  /** screenDisplayState A — pour resync B au décochage indep / join */
  const screenDisplayStateRefRegie = useRef("waiting");
  const voteStateRefRegie = useRef("closed");
  const prevPollForAutoRef = useRef(
    /** @type {string | null | undefined} */ (undefined),
  );
  /** Ids des questions de l’événement (pour ignorer poll_updated d’un autre event) */
  const eventPollIdsRef = useRef(new Set());
  /** Rooms poll actuellement jointes (socket stable — pas de reconnect). */
  const joinedPollRoomsRef = useRef(/** @type {string[]} */ ([]));
  const liveRefetchTimerRef = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null));
  const fetchEventRef = useRef(
    /** @type {(opts?: { silent?: boolean; liveScope?: boolean }) => Promise<void>} */ (
      async () => {}
    ),
  );
  const quickLandingPhotoInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));

  const fetchEvent = useCallback(async (opts = {}) => {
    const silent = opts.silent === true;
    /** Socket / réconciliation live : payload allégé (sans landing). */
    const liveScope = opts.liveScope === true;
    if (!eventId) return;
    const generation = ++fetchEventGenerationRef.current;
    const ac = new AbortController();
    loadPollAbortRef.current?.abort();
    loadPollAbortRef.current = ac;

    if (!silent) {
      setError(null);
      setLoading(true);
    }
    try {
      const qs = liveScope ? "?scope=live" : "";
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}${qs}`,
        {
          cache: "no-store",
          signal: ac.signal,
        },
      );
      if (
        ac.signal.aborted ||
        generation !== fetchEventGenerationRef.current
      ) {
        return;
      }
      if (res.status === 404) {
        setEventData(null);
        setError("Événement introuvable.");
        return;
      }
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      const data = await res.json();
      if (
        ac.signal.aborted ||
        generation !== fetchEventGenerationRef.current
      ) {
        return;
      }
      if (liveScope) {
        setEventData((prev) =>
          /** @type {any} */ (mergeRegieLiveScopeEvent(prev, data)),
        );
      } else {
        setEventData(data);
      }
    } catch (e) {
      if (e?.name === "AbortError") return;
      if (generation !== fetchEventGenerationRef.current) return;
      setEventData(null);
      setError(e.message || "Chargement impossible.");
    } finally {
      // Silent ou non : la génération courante doit lever le spinner.
      // Sinon un abort socket (join_event snapshot / start-real) laisse la régie vide.
      if (
        shouldClearRegieEventLoadingAfterFetch({
          generation,
          currentGeneration: fetchEventGenerationRef.current,
        })
      ) {
        setLoading(false);
      }
    }
  }, [eventId]);
  fetchEventRef.current = fetchEvent;

  const fetchMeCredits = useCallback(async () => {
    try {
      const res = await adminFetch(`${apiBaseBrowser()}/auth/me`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return;
      const raw =
        typeof body?.eventCredits === "number"
          ? body.eventCredits
          : typeof body?.user?.eventCredits === "number"
            ? body.user.eventCredits
            : null;
      setEventCredits(raw == null ? null : Math.max(0, Number(raw)));
      const avail =
        body?.activationsByPack ??
        body?.activationsAvailable ??
        body?.user?.activationsByPack ??
        body?.user?.activationsAvailable ??
        null;
      if (avail && typeof avail === "object") {
        /** @type {Record<string, number>} */
        const next = {};
        for (const size of PARTICIPANT_PACK_SIZES) {
          const raw = Number(avail[String(size)]);
          next[String(size)] = Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0;
        }
        // legacy FUN/EVENT
        if (Object.values(next).every((n) => n === 0)) {
          const funRaw = Number(avail.FUN);
          const eventRaw = Number(avail.EVENT);
          if (Number.isFinite(funRaw) && funRaw > 0) next["100"] = Math.trunc(funRaw);
          if (Number.isFinite(eventRaw) && eventRaw > 0) next["500"] = Math.trunc(eventRaw);
        }
        setActivationsAvailable(next);
      } else {
        setActivationsAvailable(
          Object.fromEntries(PARTICIPANT_PACK_SIZES.map((s) => [String(s), 0])),
        );
      }
    } catch {
      /* ignore */
    }
  }, []);

  const uploadQuickLandingPhoto = useCallback(
    async (file) => {
      if (!eventId || !file) return;
      setLandingPhotoUploadPhase("optimizing");
      setActionError(null);
      try {
        const prepared = await prepareLandingPhotoForUpload(file, {
          onOptimizing: () => setLandingPhotoUploadPhase("optimizing"),
        });
        setLandingPhotoUploadPhase("uploading");
        const fd = new FormData();
        fd.append("file", prepared);
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${eventId}/landing/photos`,
          { method: "POST", body: fd },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(mapApiError(body, res.status));
        setToastNotif("✅ Photo publiée sur la page de l’événement");
        window.setTimeout(() => setToastNotif(null), 2600);
      } catch (e) {
        const msg = e?.message || "Upload photo impossible.";
        setActionError(
          msg === LANDING_PHOTO_TOO_HEAVY_MESSAGE
            ? msg
            : msg.includes("trop volumineux")
              ? LANDING_PHOTO_TOO_HEAVY_MESSAGE
              : msg,
        );
      } finally {
        setLandingPhotoUploadPhase(null);
      }
    },
    [eventId],
  );

  const handleQuestionLiveAdded = useCallback(
    async ({ pollId }) => {
      await fetchEvent({ silent: true });
      setToastNotif("Question ajoutée");
      window.setTimeout(() => setToastNotif(null), 3200);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document
            .getElementById(`regie-poll-${pollId}`)
            ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      });
    },
    [fetchEvent],
  );

  const fetchPollDrawSummary = useCallback(async (pollId) => {
    const id = String(pollId || "").trim();
    if (!id) return null;
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/polls/${encodeURIComponent(id)}/draws/summary`,
        { cache: "no-store" },
      );
      if (!res.ok) return null;
      const body = await res.json().catch(() => ({}));
      return {
        totalDraws: Number(body?.totalDraws || 0),
        totalWinners: Number(body?.totalWinners || 0),
        contestWinnerCount: normalizeContestWinnerCount(body?.contestWinnerCount),
      };
    } catch {
      return null;
    }
  }, []);

  const fetchContestWinners = useCallback(async (pollId) => {
    const id = String(pollId || "").trim();
    if (!id) return null;
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/polls/${encodeURIComponent(id)}/draws/winners`,
        { cache: "no-store" },
      );
      if (!res.ok) return null;
      const body = await res.json().catch(() => ({}));
      const winners = Array.isArray(body?.winners) ? body.winners : [];
      return winners.map((w) => ({
        id: String(w?.id || ""),
        drawId: String(w?.drawId || ""),
        position: Number(w?.position || 1),
        firstName: String(w?.firstName || ""),
        lastName: w?.lastName ? String(w.lastName) : null,
        phone: String(w?.phone || ""),
        email: w?.email ? String(w.email) : null,
        status: normalizeContestWinnerStatus(w?.status),
        createdAt: String(w?.createdAt || ""),
      }));
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void fetchEvent();
    void fetchMeCredits();
    return () => {
      loadPollAbortRef.current?.abort();
    };
  }, [fetchEvent, fetchMeCredits]);

  useEffect(() => {
    if (typeof window === "undefined" || !eventId) return;
    const params = new URLSearchParams(window.location.search);
    const topup = String(params.get("topup") || "").toLowerCase();
    if (!topup) return;
    if (topup === "ok") {
      setToastNotif("Recharge confirmée — capacité mise à jour");
      window.setTimeout(() => setToastNotif(null), 3200);
      void fetchEvent({ silent: true });
    } else if (topup === "cancel") {
      setToastNotif("Recharge annulée");
      window.setTimeout(() => setToastNotif(null), 2800);
    } else if (topup === "open") {
      setTopupModalOpen(true);
    }
    params.delete("topup");
    params.delete("pack");
    params.delete("session_id");
    const qs = params.toString();
    const next = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash || ""}`;
    window.history.replaceState({}, "", next);
  }, [eventId, fetchEvent]);

  useEffect(() => {
    if (!eventId || typeof window === "undefined") return;
    try {
      const v = window.localStorage.getItem(
        REGIE_PREVIEW_JOIN_LS_PREFIX + eventId,
      );
      setPreviewJoinOpen(v === "1");
    } catch {
      /* ignore */
    }
  }, [eventId]);

  useEffect(() => {
    if (!eventId || typeof window === "undefined") return;
    try {
      const v = window.localStorage.getItem(
        REGIE_LEFT_COLLAPSED_LS_PREFIX + eventId,
      );
      setLeftSidebarCollapsed(v === "1");
    } catch {
      /* ignore */
    }
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;
    const activePollId = eventData?.activePollId ?? null;
    const activePollType = String(
      eventData?.polls?.find((p) => p.id === activePollId)?.type || "",
    ).toUpperCase();
    if (!activePollId || activePollType !== "CONTEST_ENTRY") {
      setContestEligibleCount(0);
      setContestEligibleLoading(false);
      setContestEligibleError(null);
      return;
    }
    let cancelled = false;
    const run = async () => {
      setContestEligibleLoading(true);
      setContestEligibleError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/polls/${encodeURIComponent(activePollId)}/contest-eligible`,
          { cache: "no-store" },
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setContestEligibleError(mapApiError(body, res.status));
          return;
        }
        const n =
          typeof body?.eligibleCount === "number"
            ? body.eligibleCount
            : Array.isArray(body?.participants)
              ? body.participants.length
              : 0;
        setContestEligibleCount(Math.max(0, n));
      } catch {
        if (!cancelled) {
          setContestEligibleError("Chargement indisponible.");
        }
      } finally {
        if (!cancelled) {
          setContestEligibleLoading(false);
        }
      }
    };
    void run();
    const id = window.setInterval(() => void run(), 20000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [eventId, eventData?.activePollId, eventData?.polls]);

  useEffect(() => {
    const polls = Array.isArray(eventData?.polls) ? eventData.polls : [];
    const contestPollIds = polls
      .filter((p) => isContestPoll(p))
      .map((p) => String(p.id))
      .filter(Boolean);
    if (contestPollIds.length === 0) {
      setPollDrawSummary({});
      return;
    }
    let cancelled = false;
    const run = async () => {
      const next = Object.fromEntries(
        contestPollIds.map((id) => [
          id,
          {
            totalDraws: 0,
            totalWinners: 0,
            contestWinnerCount: normalizeContestWinnerCount(
              polls.find((p) => String(p?.id) === id)?.contestWinnerCount,
            ),
          },
        ]),
      );
      await Promise.all(
        contestPollIds.map(async (pollId) => {
          const summary = await fetchPollDrawSummary(pollId);
          if (summary) {
            next[pollId] = {
              totalDraws: summary.totalDraws,
              totalWinners: summary.totalWinners,
              contestWinnerCount: normalizeContestWinnerCount(
                summary.contestWinnerCount,
              ),
            };
          }
          // fail silent: on garde le fallback (0)
        }),
      );
      if (!cancelled) {
        setPollDrawSummary(next);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [eventData?.polls, fetchPollDrawSummary]);

  useEffect(() => {
    const activePollId = String(eventData?.activePollId || "").trim();
    const activePollType = String(
      eventData?.polls?.find((p) => String(p?.id) === activePollId)?.type || "",
    ).toUpperCase();
    if (!activePollId || activePollType !== "CONTEST_ENTRY") {
      setContestWinners([]);
      setContestWinnersLoading(false);
      setContestWinnersError(null);
      return;
    }
    let cancelled = false;
    const run = async () => {
      setContestWinnersLoading(true);
      setContestWinnersError(null);
      const winners = await fetchContestWinners(activePollId);
      if (cancelled) return;
      if (winners === null) {
        setContestWinnersError("Chargement indisponible.");
      } else {
        setContestWinners(winners);
      }
      setContestWinnersLoading(false);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [eventData?.activePollId, eventData?.polls, fetchContestWinners]);

  useEffect(() => {
    if (!eventId || typeof window === "undefined") return;
    let cancelled = false;
    const seenKey = LEADS_LAST_SEEN_LS_PREFIX + eventId;
    const run = async () => {
      try {
        const seenRaw = window.localStorage.getItem(seenKey);
        const seenMs = Number(seenRaw || "0");
        const res = await adminFetch(`${apiBaseBrowser()}/events/${eventId}/leads`);
        const body = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) return;
        const rows = Array.isArray(body)
          ? body
          : Array.isArray(body?.leads)
            ? body.leads
            : [];
        const count = rows.filter((x) => {
          const ts = Date.parse(String(x?.createdAt || ""));
          return Number.isFinite(ts) && ts > seenMs;
        }).length;
        setNewLeadCount(count);
      } catch {
        /* ignore */
      }
    };
    void run();
    const id = window.setInterval(() => void run(), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [eventId]);

  const persistPreviewJoinOpen = useCallback(
    (open) => {
      setPreviewJoinOpen(open);
      if (!eventId || typeof window === "undefined") return;
      try {
        window.localStorage.setItem(
          REGIE_PREVIEW_JOIN_LS_PREFIX + eventId,
          open ? "1" : "0",
        );
      } catch {
        /* ignore */
      }
    },
    [eventId],
  );

  const togglePreviewJoin = useCallback(() => {
    setPreviewJoinOpen((prev) => {
      const next = !prev;
      if (eventId && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            REGIE_PREVIEW_JOIN_LS_PREFIX + eventId,
            next ? "1" : "0",
          );
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, [eventId]);

  const collapseLeftSidebar = useCallback(() => {
    setLeftSidebarCollapsed(true);
    if (!eventId || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(REGIE_LEFT_COLLAPSED_LS_PREFIX + eventId, "1");
    } catch {
      /* ignore */
    }
  }, [eventId]);

  const expandLeftSidebar = useCallback(() => {
    setLeftSidebarCollapsed(false);
    if (!eventId || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(REGIE_LEFT_COLLAPSED_LS_PREFIX + eventId, "0");
    } catch {
      /* ignore */
    }
  }, [eventId]);

  const scrollToChronoPanel = useCallback(() => {
    if (typeof document === "undefined") return;
    const el = document.getElementById("regie-chrono-panel");
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start", inline: "nearest" });
  }, []);

  useEffect(() => {
    if (!eventData) {
      eventPollIdsRef.current = new Set();
      return;
    }
    if (Array.isArray(eventData.polls)) {
      eventPollIdsRef.current = new Set(eventData.polls.map((p) => p.id));
    }
  }, [eventData]);

  useEffect(() => {
    if (!eventId) return;

    const socket = io(SOCKET, { transports: ["websocket", "polling"] });
    socketRef.current = socket;
    joinedPollRoomsRef.current = [];

    function joinSalles() {
      socket.emit("join_event", eventId);
      for (const pid of joinedPollRoomsRef.current) {
        socket.emit("join_poll", pid);
      }
      socket.emit("screen:auto_rotate", {
        eventId,
        enabled: autoRotateRef.current,
      });
      const indep = screenBIndependentRef.current;
      socket.emit("screen:b_mode", {
        eventId,
        independent: indep,
        // Retour sync : B applique tout de suite l’état A (évite un fetch qui laisse Attente).
        syncDisplayState: indep
          ? null
          : String(screenDisplayStateRefRegie.current || "waiting").toLowerCase(),
      });
    }

    function applyScreenPresence(payload) {
      if (!payload || String(payload.eventId) !== String(eventId)) return;
      const sid = String(payload.screenId || "").trim().toLowerCase();
      const connectedFromCount =
        typeof payload.count === "number" && Number.isFinite(payload.count)
          ? payload.count > 0
          : null;
      const connected =
        typeof payload.connected === "boolean"
          ? payload.connected
          : connectedFromCount != null
            ? connectedFromCount
            : false;
      if (sid === "main") {
        setScreenMainConnected(connected);
        setScreenMainPresenceKnown(true);
        return;
      }
      if (sid === "b") {
        setScreenBConnected(connected);
        setScreenBPresenceKnown(true);
        if (!connected) {
          setScreenBDisplayState("waiting");
        }
      }
    }

    function onScreenPresence(payload) {
      applyScreenPresence(payload);
    }

    /** Total écrans déjà fourni par le serveur — pas d’invention côté UI. */
    function onScreenCount(payload) {
      if (!payload || String(payload.eventId) !== String(eventId)) return;
      if (typeof payload.count !== "number" || !Number.isFinite(payload.count)) {
        return;
      }
      setScreenClientsCount(Math.max(0, Math.floor(payload.count)));
    }

    function onScreenUpdate(payload) {
      if (!payload || String(payload.eventId) !== String(eventId)) return;
      const sid = String(payload.screenId || "").trim().toLowerCase();
      const dsRaw = String(payload.displayState || "").trim().toLowerCase();
      if (!["question", "results", "waiting", "black"].includes(dsRaw)) return;
      if (sid === "b") {
        setScreenBDisplayState(
          /** @type {"question" | "results" | "waiting" | "black"} */ (dsRaw),
        );
        return;
      }
      if (sid === "main") {
        setEventData((prev) =>
          prev
            ? {
                ...prev,
                screenDisplayState: dsRaw,
              }
            : prev,
        );
        return;
      }
      // Projection principale (screenId null) : synchro immédiate de l'état écran
      // sans attendre un refetch complet de l'événement.
      setEventData((prev) =>
        prev
          ? {
              ...prev,
              screenDisplayState: dsRaw,
            }
          : prev,
      );
    }

    function onLive(payload) {
      if (!payload || String(payload.eventId) !== String(eventId)) return;
      // N’abort plus le GET régie ici : le silent fetch suit ; abort+loading
      // coincé vidait toute la page après start-real / join_event snapshot.
      setEventData((prev) =>
        prev
          ? {
              ...prev,
              liveState: payload.liveState ?? prev.liveState,
              voteState: payload.voteState ?? prev.voteState,
              displayState: payload.displayState ?? prev.displayState,
              activePollId:
                payload.activePollId !== undefined
                  ? payload.activePollId
                  : prev.activePollId,
              consultationMode:
                payload.consultationMode !== undefined
                  ? payload.consultationMode
                  : prev.consultationMode,
              selfServiceOpen:
                typeof payload.selfServiceOpen === "boolean"
                  ? payload.selfServiceOpen
                  : prev.selfServiceOpen,
              questionTimer:
                payload.questionTimer !== undefined
                  ? payload.questionTimer
                  : prev.questionTimer,
              autoReveal:
                typeof payload.autoReveal === "boolean"
                  ? payload.autoReveal
                  : prev.autoReveal,
              autoRevealDelaySec:
                payload.autoRevealDelaySec != null
                  ? payload.autoRevealDelaySec
                  : prev.autoRevealDelaySec,
              autoRevealShowResultsAt:
                payload.autoRevealShowResultsAt !== undefined
                  ? payload.autoRevealShowResultsAt
                  : prev.autoRevealShowResultsAt,
              isLiveConsumed:
                typeof payload.isLiveConsumed === "boolean"
                  ? payload.isLiveConsumed
                  : prev.isLiveConsumed,
              isLocked:
                typeof payload.isLocked === "boolean"
                  ? payload.isLocked
                  : prev.isLocked,
              eventPlanType:
                payload.eventPlanType !== undefined
                  ? payload.eventPlanType
                  : prev.eventPlanType,
              participantsLimit:
                payload.participantsLimit != null
                  ? payload.participantsLimit
                  : prev.participantsLimit,
              participantsUsed:
                payload.participantsUsed != null
                  ? payload.participantsUsed
                  : prev.participantsUsed,
            }
          : prev,
      );
      // Force clear spinner si un GET initial était encore « loading ».
      setLoading(false);
      // Debounce : un vote SS peut émettre event_live — ne pas GET ×N.
      if (liveRefetchTimerRef.current) {
        clearTimeout(liveRefetchTimerRef.current);
      }
      liveRefetchTimerRef.current = setTimeout(() => {
        liveRefetchTimerRef.current = null;
        void fetchEventRef.current({ silent: true, liveScope: true });
      }, REGIE_LIVE_REFETCH_DEBOUNCE_MS);
    }

    function onPollUpdated(data) {
      if (!data?.id) return;
      if (!eventPollIdsRef.current.has(String(data.id))) return;
      // Merge immédiat pour « Réponses en direct » — pas de GET complet.
      // En TEST+RESULTS, pollToJson peut masker : ne pas écraser les totaux régie.
      setEventData((prev) => {
        if (!prev?.polls) return prev;
        const inTestResults =
          prev.isLiveConsumed === false &&
          String(prev.displayState || "").toLowerCase() === "results";
        if (inTestResults) return prev;
        return {
          ...prev,
          polls: prev.polls.map((p) => {
            if (String(p.id) !== String(data.id)) return p;
            const opts = normalizePollOptions(data.options);
            return {
              ...p,
              options: opts,
              quizRevealed:
                typeof data.quizRevealed === "boolean"
                  ? data.quizRevealed
                  : p.quizRevealed,
              voteCount: opts.reduce((a, o) => a + optionVoteCount(o), 0),
              contestWinnersCount:
                data.contestWinnersCount != null
                  ? Math.max(0, Number(data.contestWinnersCount) || 0)
                  : p.contestWinnersCount,
            };
          }),
        };
      });
      if (shouldRefetchRegieAfterPollUpdated()) {
        void fetchEventRef.current({ silent: true, liveScope: true });
      }
    }

    function onSocketConnect() {
      setSocketConnected(true);
      setSocketReconnecting(false);
      joinSalles();
    }
    function onSocketDisconnect() {
      setSocketConnected(false);
      // Présence devenue non fiable tant que pas de nouveau snapshot serveur.
      setScreenClientsCount(null);
      setScreenMainPresenceKnown(false);
      setScreenBPresenceKnown(false);
      setScreenMainConnected(false);
      setScreenBConnected(false);
    }
    function onSocketConnectError() {
      setSocketConnected(false);
      setSocketReconnecting(true);
    }

    socket.on("connect", onSocketConnect);
    socket.on("disconnect", onSocketDisconnect);
    socket.on("connect_error", onSocketConnectError);
    if (socket.connected) {
      setSocketConnected(true);
      setSocketReconnecting(false);
      joinSalles();
    }
    socket.on("event_live_updated", onLive);
    socket.on("poll_updated", onPollUpdated);
    socket.on("screen:presence", onScreenPresence);
    socket.on("screen:count", onScreenCount);
    socket.on("screen:update", onScreenUpdate);

    return () => {
      if (liveRefetchTimerRef.current) {
        clearTimeout(liveRefetchTimerRef.current);
        liveRefetchTimerRef.current = null;
      }
      socketRef.current = null;
      socket.emit("leave_event", eventId);
      for (const pid of joinedPollRoomsRef.current) {
        socket.emit("leave_poll", pid);
      }
      joinedPollRoomsRef.current = [];
      socket.off("connect", onSocketConnect);
      socket.off("disconnect", onSocketDisconnect);
      socket.off("connect_error", onSocketConnectError);
      socket.off("event_live_updated", onLive);
      socket.off("poll_updated", onPollUpdated);
      socket.off("screen:presence", onScreenPresence);
      socket.off("screen:count", onScreenCount);
      socket.off("screen:update", onScreenUpdate);
      socket.disconnect();
    };
  }, [eventId]);

  /** Rejoindre / quitter les rooms poll sans recréer le socket. */
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected || !eventId) return;
    const key = resolveRegieSocketPollIdsKey({
      consultationMode: eventData?.consultationMode,
      activePollId: eventData?.activePollId ?? null,
      polls: eventData?.polls,
    });
    const nextIds = key ? key.split(",").filter(Boolean) : [];
    const prevIds = joinedPollRoomsRef.current;
    const prevSet = new Set(prevIds);
    const nextSet = new Set(nextIds);
    for (const pid of prevIds) {
      if (!nextSet.has(pid)) socket.emit("leave_poll", pid);
    }
    for (const pid of nextIds) {
      if (!prevSet.has(pid)) socket.emit("join_poll", pid);
    }
    joinedPollRoomsRef.current = nextIds;
  }, [
    eventId,
    eventData?.activePollId,
    eventData?.consultationMode,
    Array.isArray(eventData?.polls)
      ? eventData.polls.map((p) => p?.id).filter(Boolean).join(",")
      : "",
  ]);

  const tm = eventData?.questionTimer;
  useEffect(() => {
    if (!tm?.running || tm.isPaused) return;
    const id = setInterval(() => setChronoTick((k) => k + 1), 1000);
    return () => clearInterval(id);
  }, [tm?.running, tm?.isPaused, tm?.startedAt]);

  const secondesChrono = useMemo(() => {
    void chronoTick;
    const offset = syncQuestionTimerClockOffset(tm, chronoClockSlotRef.current);
    return chronoRestantSecondes(tm, Date.now(), offset);
  }, [tm, chronoTick]);

  const regieDescriptionText = useMemo(() => {
    const d = eventData?.description;
    if (typeof d === "string" && d.trim()) return d.trim();
    return REGIE_SIDEBAR_DEFAULT_DESC;
  }, [eventData?.description]);

  const sendScreenAction = useCallback(
    /**
     * @param {"RESULTS" | "QUESTION" | "WAITING" | "BLACK"} type
     * @param {string | null | undefined} screenId
     */
    (type, screenId = null) => {
      setAutoRotate(false);
      if (!eventId) return;
      if (String(screenId || "").trim().toLowerCase() === "b") {
        const next = String(type || "").toLowerCase();
        if (["question", "results", "waiting", "black"].includes(next)) {
          setScreenBDisplayState(
            /** @type {"question" | "results" | "waiting" | "black"} */ (next),
          );
        }
      } else {
        // Fallback UX: mise à jour immédiate au clic pour la projection principale.
        const next = String(type || "").toLowerCase();
        if (["question", "results", "waiting", "black"].includes(next)) {
          setEventData((prev) =>
            prev
              ? {
                  ...prev,
                  screenDisplayState: next,
                }
              : prev,
          );
        }
      }
      socketRef.current?.emit("screen:action", { eventId, type, screenId: screenId || null });
    },
    [eventId],
  );

  const openEditPollModal = useCallback(
    (poll) => {
      if (!poll) return;
      // Toujours partir du snapshot régie le plus frais (évite options périmées).
      const live =
        Array.isArray(eventData?.polls)
          ? eventData.polls.find((p) => String(p.id) === String(poll.id))
          : null;
      const src = live || poll;
      setEditingPoll(src);
      setEditModalError(null);
      setEditQuestionText(String(src?.question || src?.title || ""));
      setEditContestPrize(String(src?.contestPrize || ""));
      setEditContestWinnerCount(
        normalizeContestWinnerCount(src?.contestWinnerCount),
      );
      const opts = Array.isArray(src?.options) ? src.options : [];
      const labels = opts.map((o) => String(o?.label ?? ""));
      setEditOptionLabels(labels.length >= 2 ? labels : ["", ""]);
      const triggerIdx = opts.findIndex(
        (o) => String(o?.id || "") === String(src?.leadTriggerOptionId || ""),
      );
      setEditLeadTriggerOrder(triggerIdx >= 0 ? triggerIdx : 0);
      const correctIdx = opts.findIndex((o) => o?.isCorrect === true);
      // Sélecteur : valeur enregistrée si connue, sinon 1re option (brouillon).
      setEditQuizCorrectOrder(correctIdx >= 0 ? correctIdx : 0);

      // L6 — formulaire Lead/Concours + soft lock depuis leads existants.
      const formKind = regieFormPollKind(src);
      const initialDraftType =
        formKind === "LEAD"
          ? "LEAD"
          : String(src?.type || "").toUpperCase() || "SINGLE_CHOICE";
      setEditDraftType(initialDraftType);
      setEditUsedFieldIds([]);
      setEditUsedOptionIdsByField({});
      if (formKind) {
        if (src?.formDefinition && typeof src.formDefinition === "object") {
          setEditFormDefinition(src.formDefinition);
          setEditFormTemplateKey(
            typeof src.formTemplateKey === "string" && src.formTemplateKey
              ? src.formTemplateKey
              : src.formDefinition.templateKey || null,
          );
        } else {
          const defaults = defaultFormStateForPollKind(formKind);
          setEditFormDefinition(defaults.formDefinition);
          setEditFormTemplateKey(defaults.formTemplateKey);
        }
        const pollId = String(src?.id || "");
        const eid = String(eventId || "");
        if (pollId && eid) {
          void (async () => {
            try {
              const res = await adminFetch(
                `${apiBaseBrowser()}/events/${encodeURIComponent(eid)}/leads?all=1`,
              );
              const body = await res.json().catch(() => ({}));
              if (!res.ok) return;
              const rows = Array.isArray(body)
                ? body
                : Array.isArray(body?.leads)
                  ? body.leads
                  : [];
              const usage = collectUsedFormIdsFromLeadRows(rows, pollId);
              setEditUsedFieldIds(usage.usedFieldIds);
              setEditUsedOptionIdsByField(usage.usedOptionIdsByField);
            } catch {
              /* soft lock best-effort */
            }
          })();
        }
      } else {
        setEditFormDefinition(null);
        setEditFormTemplateKey(null);
      }

      setEditPollModalOpen(true);
    },
    [eventData?.polls, eventId],
  );

  /** @returns {Promise<boolean>} */
  async function postAction(path, successMessage = null) {
    setAutoRotate(false);
    setBusy(true);
    setActionError(null);
    try {
      const res = await adminFetch(`${apiBaseBrowser()}${path}`, {
        method: "POST",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      await fetchEvent({ silent: true });
      if (successMessage) {
        setToastNotif(successMessage);
        window.setTimeout(() => setToastNotif(null), 2200);
      }
      return true;
    } catch (e) {
      setActionError(e.message || "Action échouée.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** @returns {number[]} */
  function getStartRealPackOptions() {
    const balance = computeActivationBalance(eventCredits, activationsAvailable);
    /** @type {number[]} */
    const options = [];
    for (const size of PARTICIPANT_PACK_SIZES) {
      const n = Number(balance.byPack?.[String(size)] || 0);
      if (n > 0) options.push(size);
    }
    if (options.length === 0 && (balance.legacyCredits ?? 0) > 0) {
      return [...PARTICIPANT_PACK_SIZES];
    }
    return options;
  }

  function handleStartRealClick() {
    if (!canStartReal || busy) return;
    const options = getStartRealPackOptions();
    if (options.length === 0) {
      void startRealLiveFree();
      return;
    }
    if (options.length === 1) {
      void startRealLive(options[0]);
      return;
    }
    setStartRealPlanModalOpen(true);
  }

  async function startRealLiveFree() {
    if (!eventId || !canStartReal) return;
    if (typeof window !== "undefined") {
      const ok = window.confirm(getStartRealFreeConfirmMessage());
      if (!ok) return;
    }
    setStartRealPlanModalOpen(false);
    setAutoRotate(false);
    setBusy(true);
    setActionError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/start-real`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ free: true, planType: FREE_PLAN_TYPE }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      if (typeof body?.eventCredits === "number") {
        setEventCredits(Math.max(0, Number(body.eventCredits)));
      }
      const avail = body?.activationsByPack ?? body?.activationsAvailable;
      if (avail && typeof avail === "object") {
        /** @type {Record<string, number>} */
        const next = {};
        for (const size of PARTICIPANT_PACK_SIZES) {
          const raw = Number(avail[String(size)]);
          next[String(size)] = Number.isFinite(raw)
            ? Math.max(0, Math.trunc(raw))
            : 0;
        }
        setActivationsAvailable(next);
      } else {
        await fetchMeCredits();
      }
      await fetchEvent({ silent: true });
      setToastNotif(
        `Mode réel activé (gratuit — ${FREE_PARTICIPANTS_LIMIT} participants)`,
      );
      window.setTimeout(() => setToastNotif(null), 2800);
    } catch (e) {
      setActionError(e.message || "Activation du mode réel impossible.");
    } finally {
      setBusy(false);
    }
  }

  /** @param {number} pack */
  async function startRealLive(pack) {
    if (!eventId || !canStartReal) return;
    const packSize = parseParticipantPackSize(pack);
    if (!packSize) return;
    if (typeof window !== "undefined") {
      const ok = window.confirm(getStartRealConfirmMessage(packSize));
      if (!ok) return;
    }
    setStartRealPlanModalOpen(false);
    setAutoRotate(false);
    setBusy(true);
    setActionError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/start-real`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pack: packSize }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      if (typeof body?.eventCredits === "number") {
        setEventCredits(Math.max(0, Number(body.eventCredits)));
      }
      const avail = body?.activationsByPack ?? body?.activationsAvailable;
      if (avail && typeof avail === "object") {
        /** @type {Record<string, number>} */
        const next = {};
        for (const size of PARTICIPANT_PACK_SIZES) {
          const raw = Number(avail[String(size)]);
          next[String(size)] = Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0;
        }
        setActivationsAvailable(next);
      } else {
        await fetchMeCredits();
      }
      await fetchEvent({ silent: true });
      setToastNotif(`Mode réel activé (${packSize} participants)`);
      window.setTimeout(() => setToastNotif(null), 2800);
    } catch (e) {
      setActionError(e.message || "Activation du mode réel impossible.");
    } finally {
      setBusy(false);
    }
  }

  /** @param {number} pack */
  async function startTopupCheckout(pack) {
    if (!eventId || !eventData?.isLiveConsumed || eventLocked) return;
    const packSize = parseParticipantPackSize(pack);
    if (!packSize || topupBusyPack != null) return;
    setTopupBusyPack(packSize);
    setActionError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${eventId}/billing/create-topup-session`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pack: packSize }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok || typeof body?.url !== "string" || !body.url) {
        throw new Error(
          body?.message || body?.error || "Impossible de lancer la recharge.",
        );
      }
      setTopupModalOpen(false);
      window.location.href = body.url;
    } catch (e) {
      setActionError(e.message || "Recharge impossible.");
      setTopupBusyPack(null);
    }
  }

  async function submitPollEdit() {
    const pollId = String(editingPoll?.id || "");
    if (!pollId) return;
    // Compteurs / options les plus frais pour guards + payload.
    const livePoll =
      Array.isArray(eventData?.polls)
        ? eventData.polls.find((p) => String(p.id) === pollId)
        : null;
    const pollForEdit = livePoll
      ? { ...editingPoll, ...livePoll }
      : editingPoll;
    const built = buildRegiePollEditPayload({
      poll: pollForEdit,
      isLocked: eventData?.isLocked,
      isLiveConsumed: eventData?.isLiveConsumed,
      question: editQuestionText,
      draftType: editDraftType,
      optionLabels: editOptionLabels,
      quizCorrectOrder: editQuizCorrectOrder,
      leadTriggerOrder: editLeadTriggerOrder,
      contestPrize: editContestPrize,
      contestWinnerCount: editContestWinnerCount,
      formDefinition: editFormDefinition,
      formTemplateKey: editFormTemplateKey,
      normalizeContestWinnerCount,
    });
    if (!built.ok || !built.payload) {
      const msg = built.error || "Modification impossible.";
      setEditModalError(msg);
      setActionError(msg);
      return;
    }
    const payload = built.payload;
    setBusy(true);
    setEditModalError(null);
    setActionError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/polls/${encodeURIComponent(pollId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      if (Array.isArray(payload.options)) {
        const persisted = assertPollEditOptionsPersisted(body, payload.options);
        if (!persisted.ok) {
          throw new Error(
            persisted.error || "Les réponses n’ont pas été enregistrées.",
          );
        }
      }
      // Appliquer immédiatement la réponse serveur (évite course socket/refetch).
      const nextOptions = Array.isArray(body?.options)
        ? body.options
        : null;
      const nextType =
        typeof body?.type === "string" && body.type
          ? String(body.type)
          : null;
      if (nextOptions || body?.formDefinition || nextType) {
        setEventData((prev) => {
          if (!prev?.polls) return prev;
          return {
            ...prev,
            polls: prev.polls.map((p) =>
              String(p.id) === pollId
                ? {
                    ...p,
                    question:
                      typeof body.question === "string"
                        ? body.question
                        : p.question,
                    title:
                      typeof body.title === "string" ? body.title : p.title,
                    ...(nextType ? { type: nextType } : null),
                    leadEnabled:
                      body.leadEnabled !== undefined
                        ? Boolean(body.leadEnabled)
                        : p.leadEnabled,
                    options: nextOptions || p.options,
                    leadTriggerOptionId:
                      body.leadTriggerOptionId !== undefined
                        ? body.leadTriggerOptionId
                        : p.leadTriggerOptionId,
                    quizRevealed:
                      typeof body.quizRevealed === "boolean"
                        ? body.quizRevealed
                        : p.quizRevealed,
                    formDefinition:
                      body.formDefinition !== undefined
                        ? body.formDefinition
                        : p.formDefinition,
                    formTemplateKey:
                      body.formTemplateKey !== undefined
                        ? body.formTemplateKey
                        : p.formTemplateKey,
                  }
                : p,
            ),
          };
        });
      }
      setEditPollModalOpen(false);
      setEditingPoll(null);
      setEditModalError(null);
      setToastNotif("Question modifiée");
      window.setTimeout(() => setToastNotif(null), 2800);
      await fetchEvent({ silent: true });
    } catch (e) {
      const msg = e?.message || "Modification impossible.";
      setEditModalError(msg);
      setActionError(msg);
    } finally {
      setBusy(false);
    }
  }

  /**
   * Appel brut question-timer (sans busy UI) — pour chaîner enable / start / pause.
   * @param {Record<string, unknown>} body
   */
  async function requestQuestionTimer(body) {
    const res = await adminFetch(
      `${apiBaseBrowser()}/events/${eventId}/question-timer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    const out = await res.json().catch(() => ({}));
    return { res, out };
  }

  /** @param {unknown} questionTimer */
  function applyQuestionTimerToState(questionTimer) {
    if (questionTimer === undefined) return;
    setEventData((prev) =>
      prev ? { ...prev, questionTimer } : prev,
    );
  }

  async function postQuestionTimer(body) {
    setBusy(true);
    setActionError(null);
    try {
      const { res, out } = await requestQuestionTimer(body);
      if (!res.ok) {
        throw new Error(mapApiError(out, res.status));
      }
      applyQuestionTimerToState(out.questionTimer);
      const action =
        typeof body?.action === "string" ? body.action.trim().toLowerCase() : "";
      if (action === "pause" && out.questionTimer) {
        const r = out.questionTimer.remainingSec;
        if (typeof r === "number" && r >= 0) {
          const x = decomposeTimerSeconds(r);
          setChronoDays(x.days);
          setChronoHours(x.hours);
          setChronoMinutes(x.minutes);
          setChronoSeconds(x.seconds);
        }
      }
      if (action === "reset") {
        setChronoDays(0);
        setChronoHours(0);
        setChronoMinutes(2);
        setChronoSeconds(0);
      }
      await fetchEvent({ silent: true });
      return true;
    } catch (e) {
      setActionError(e.message || "Action chrono échouée.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  /**
   * Arme une durée sur le chrono serveur sans démarrer le compte à rebours.
   * 1) `enable` (backend à jour)
   * 2) sinon `start` + `pause` (backend sans enable)
   * @param {number} totalSec
   * @param {{ stopIfRunning?: boolean }} [opts]
   */
  async function activateQuestionTimer(totalSec, opts = {}) {
    const stopIfRunning = opts.stopIfRunning === true;
    setBusy(true);
    setActionError(null);
    try {
      if (stopIfRunning) {
        const runningNow =
          eventData?.questionTimer?.running === true &&
          eventData?.questionTimer?.isPaused !== true;
        if (runningNow) {
          const paused = await requestQuestionTimer({ action: "pause" });
          if (!paused.res.ok) {
            throw new Error(mapApiError(paused.out, paused.res.status));
          }
          applyQuestionTimerToState(paused.out.questionTimer);
        }
      }

      let { res, out } = await requestQuestionTimer({
        action: "enable",
        totalSec,
      });
      if (res.ok) {
        applyQuestionTimerToState(out.questionTimer);
        const x = decomposeTimerSeconds(totalSec);
        setChronoDays(x.days);
        setChronoHours(x.hours);
        setChronoMinutes(x.minutes);
        setChronoSeconds(x.seconds);
        await fetchEvent({ silent: true });
        return true;
      }

      const errMsg = String(out?.error || out?.message || "");
      const enableUnsupported =
        res.status === 400 && /action attendue/i.test(errMsg);

      if (!enableUnsupported) {
        throw new Error(mapApiError(out, res.status));
      }

      // Backend sans "enable" : start puis pause immédiate → état Actif / arrêté.
      ({ res, out } = await requestQuestionTimer({
        action: "start",
        totalSec,
        arm: true,
      }));
      if (!res.ok) {
        throw new Error(mapApiError(out, res.status));
      }
      applyQuestionTimerToState(out.questionTimer);

      if (out?.questionTimer?.running === true) {
        ({ res, out } = await requestQuestionTimer({ action: "pause" }));
        if (!res.ok) {
          throw new Error(mapApiError(out, res.status));
        }
        applyQuestionTimerToState(out.questionTimer);
      }

      const x = decomposeTimerSeconds(totalSec);
      setChronoDays(x.days);
      setChronoHours(x.hours);
      setChronoMinutes(x.minutes);
      setChronoSeconds(x.seconds);

      await fetchEvent({ silent: true });
      return true;
    } catch (e) {
      setActionError(e.message || "Activation du chrono échouée.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Confirmer la durée du panneau Régler (sans démarrer). */
  async function confirmChronoSelection() {
    const total = presetChronoSec;
    if (total < 1) {
      setActionError("Indique au moins 1 seconde.");
      return false;
    }
    if (total > QUESTION_TIMER_MAX_SEC) {
      setActionError(
        `Durée max. ${Math.floor(QUESTION_TIMER_MAX_SEC / 86400)} jours (réglage API).`,
      );
      return false;
    }
    if (
      eventData?.questionTimer?.running === true &&
      eventData?.questionTimer?.isPaused !== true
    ) {
      setActionError("Mettez le chrono en pause avant de modifier la durée.");
      return false;
    }
    return activateQuestionTimer(total);
  }

  /**
   * Réinitialiser (panneau) : durée configurée, arrêt du décompte, chrono reste actif.
   */
  async function reinitialiserChronoSelection() {
    const configured =
      typeof eventData?.questionTimer?.totalSec === "number" &&
      eventData.questionTimer.totalSec > 0
        ? eventData.questionTimer.totalSec
        : presetChronoSec > 0
          ? presetChronoSec
          : 120;
    return activateQuestionTimer(configured, { stopIfRunning: true });
  }

  async function postContestDraw(pollId) {
    if (!pollId) return false;
    setBusy(true);
    setActionError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/polls/${encodeURIComponent(pollId)}/draw`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ winnerCount: 1 }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      const winner = Array.isArray(body?.winners) ? body.winners[0] : null;
      setContestDrawResult({
        pollId,
        drawId: String(body?.drawId || ""),
        winner: winner
          ? {
              firstName: String(winner.firstName || ""),
              phone: String(winner.phone || ""),
              email: winner.email ? String(winner.email) : null,
            }
          : null,
        contestPrize: body?.contestPrize ? String(body.contestPrize) : null,
      });
      setContestDrawModalOpen(false);
      setToastNotif("Gagnant tiré");
      window.setTimeout(() => setToastNotif(null), 3200);
      if (typeof body?.eligibleRemainingCount === "number") {
        setContestEligibleCount(Math.max(0, body.eligibleRemainingCount));
      }
      const updatedSummary = await fetchPollDrawSummary(pollId);
      if (updatedSummary) {
        setPollDrawSummary((prev) => ({
          ...prev,
          [String(pollId)]: updatedSummary,
        }));
      }
      const updatedWinners = await fetchContestWinners(pollId);
      if (updatedWinners) {
        setContestWinners(updatedWinners);
        setContestWinnersError(null);
      }
      return true;
    } catch (e) {
      setActionError(e.message || "Tirage impossible.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function postContestReplaceWinner(pollId, winnerId) {
    const pid = String(pollId || "").trim();
    const wid = String(winnerId || "").trim();
    if (!pid || !wid) return false;
    setBusy(true);
    setActionError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/polls/${encodeURIComponent(pid)}/winners/${encodeURIComponent(wid)}/replace`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      setContestReplaceModalOpen(false);
      setContestReplaceWinnerId("");
      const newWinner = body?.winner || null;
      setContestDrawResult({
        pollId: pid,
        drawId: String(body?.drawId || ""),
        winner: newWinner
          ? {
              firstName: String(newWinner.firstName || ""),
              phone: String(newWinner.phone || ""),
              email: newWinner.email ? String(newWinner.email) : null,
            }
          : null,
        contestPrize: body?.contestPrize ? String(body.contestPrize) : null,
      });
      setToastNotif("Gagnant remplacé");
      window.setTimeout(() => setToastNotif(null), 3200);
      if (typeof body?.eligibleRemainingCount === "number") {
        setContestEligibleCount(Math.max(0, body.eligibleRemainingCount));
      }
      const updatedSummary = await fetchPollDrawSummary(pid);
      if (updatedSummary) {
        setPollDrawSummary((prev) => ({
          ...prev,
          [pid]: updatedSummary,
        }));
      }
      const updatedWinners = await fetchContestWinners(pid);
      if (updatedWinners) {
        setContestWinners(updatedWinners);
        setContestWinnersError(null);
      }
      return true;
    } catch (e) {
      setActionError(e.message || "Remplacement impossible.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const liveState = eventData?.liveState ?? "—";
  const activePoll = eventData?.polls?.find(
    (p) => p.id === eventData?.activePollId,
  );
  const liveResponsesOptions = useMemo(() => {
    const opts = normalizePollOptions(activePoll?.options);
    const isQuiz = String(activePoll?.type || "").toUpperCase() === "QUIZ";
    const totalVotesSafe = Math.max(
      0,
      Number(
        activePoll?.voteCount ||
          opts.reduce((acc, o) => acc + optionVoteCount(o), 0),
      ),
    );
    return opts
      .map((o, i) => {
        const voteCount = optionVoteCount(o);
        const pctRaw = Number(o?.votePct);
        const pct =
          Number.isFinite(pctRaw) && pctRaw >= 0
            ? pctRaw
            : totalVotesSafe > 0
              ? (voteCount / totalVotesSafe) * 100
              : 0;
        const isCorrect = Boolean(o?.isCorrect);
        return {
          id: String(o?.id || i),
          label: String(o?.label || `Option ${i + 1}`),
          voteCount,
          pct: Math.max(0, Math.min(100, pct)),
          // Régie owner : isCorrect déjà dans GET — distinguer sans attendre le reveal public.
          showBonneReponse: isQuiz && isCorrect,
          showMauvaiseReponse: isQuiz && !isCorrect,
        };
      })
      .sort((a, b) => b.voteCount - a.voteCount);
  }, [activePoll]);
  const activeContestSummary = pollDrawSummary[String(activePoll?.id || "")] ?? {
    totalDraws: 0,
    totalWinners: 0,
    contestWinnerCount: normalizeContestWinnerCount(activePoll?.contestWinnerCount),
  };
  const activeContestWinnerQuota = normalizeContestWinnerCount(
    activePoll?.contestWinnerCount ?? activeContestSummary?.contestWinnerCount,
  );
  const activeContestTotalWinners = Math.max(
    0,
    Number(activeContestSummary?.totalWinners || 0),
  );
  const contestQuotaReached = activeContestTotalWinners >= activeContestWinnerQuota;
  const activeContestWinnersOnly = filterActiveContestWinners(contestWinners);
  const canReplaceContestWinner = canOfferContestWinnerReplace({
    winners: contestWinners,
  });
  const pollsOrdered = sortPollsByPlaylistOrder(eventData?.polls);
  const totalQuestions = pollsOrdered.length;
  const activeQuestionIndex = pollsOrdered.findIndex(
    (p) => p.id === eventData?.activePollId,
  );
  const eventFinished =
    String(liveState || "").toLowerCase() === "finished" ||
    (totalQuestions > 0 &&
      !eventData?.activePollId &&
      pollsOrdered.every((p) =>
        ["CLOSED", "ARCHIVED"].includes(String(p.status || "").toUpperCase()),
      ));
  const eventLocked = Boolean(eventData?.isLocked);
  const playlistEditActionLabel = eventLocked ? "Consulter" : "Modifier";
  const inTestMode = eventData?.isLiveConsumed === false;
  const isSelfServiceRegie = isSelfServiceMode(eventData);
  const canStartReal = inTestMode && !eventLocked;
  const activationBalance = computeActivationBalance(eventCredits, activationsAvailable);
  const activationsLoaded = activationBalance.typedLoaded;
  const totalAvailable = activationBalance.totalAvailable;
  const canStartRealWithActivation =
    activationsLoaded && totalAvailable !== null && totalAvailable > 0;
  const canStartRealFree = activationsLoaded && canStartReal;
  const startRealDisabled = busy || !canStartRealFree;
  const startRealPackOptions = getStartRealPackOptions();
  const eventPlanType = eventData?.eventPlanType
    ? String(eventData.eventPlanType).toUpperCase()
    : null;
  const isFreePlan = eventPlanType === FREE_PLAN_TYPE;
  const eventPackSize =
    parseParticipantPackSize(
      eventData?.participantsLimit != null && !inTestMode && !isFreePlan
        ? eventData.participantsLimit
        : null,
    ) ||
    (eventPlanType === "P50"
      ? 50
      : eventPlanType === "P100" || eventPlanType === "FUN"
        ? 100
        : eventPlanType === "P250"
          ? 250
          : eventPlanType === "P500" || eventPlanType === "EVENT"
            ? 500
            : eventPlanType === "P1000"
              ? 1000
              : null);
  /** Aligné backend : mode réel + non terminé (y compris après saturation / lock). */
  const canTopupCapacity =
    Boolean(eventData?.isLiveConsumed) && !eventFinished;
  const canGoNextBase =
    !busy && !eventFinished && totalQuestions > 0 && !eventLocked;

  /** Ne jamais déduire « open » depuis liveState : lecture seule du champ API (+ défaut fermé si absent). */
  const rawVoteState = eventData?.voteState;
  const voteStateUi =
    rawVoteState != null && String(rawVoteState).trim() !== ""
      ? String(rawVoteState).toLowerCase().trim()
      : "closed";
  const displayStateUi = eventData?.displayState
    ? String(eventData.displayState).toLowerCase()
    : deriveRegieDisplayFallback(liveState);
  const projectionDisplayStateUi = eventData?.screenDisplayState
    ? String(eventData.screenDisplayState).toLowerCase()
    : displayStateUi;

  const ux = useMemo(
    () =>
      getEventUxState({
        liveState: normalizeRegieLiveStateForUx(liveState),
        displayState: displayStateUi,
        voteState: voteStateUi,
      }),
    [liveState, displayStateUi, voteStateUi],
  );

  const stateLabel = getRegieLiveBannerLabel({
    voteState: voteStateUi,
    displayState: displayStateUi,
    pollStatus: activePoll?.status,
    pollType: activePoll?.type,
    leadEnabled: activePoll?.leadEnabled,
    eventFinished,
    hasActivePoll: Boolean(activePoll),
    fallbackLabel:
      ux.key === "lecture" &&
      String(displayStateUi || "").toLowerCase() === "question" &&
      String(voteStateUi || "").toLowerCase() === "closed"
        ? "Question affichée (vote fermé)"
        : ux.label,
  });
  const statePanel = getEventUxPanelStyles(ux.key);
  const sceneBadge = getEventUxSceneBadgeFromKey(ux.key);
  const pilotageTag = stateLabel;
  const modeBadge = inTestMode
    ? {
        label: "MODE TEST",
        bg: "#fee2e2",
        color: "#991b1b",
        border: "#fecaca",
      }
    : {
        label: eventLocked ? "MODE RÉEL • VERROUILLÉ" : "MODE RÉEL",
        bg: "#dcfce7",
        color: "#166534",
        border: "#bbf7d0",
      };

  const voteLabel =
    VOTE_STATE_LABELS[voteStateUi] ?? String(voteStateUi).toUpperCase();
  const regieActivePollContext = {
    pollType: activePoll?.type,
    leadEnabled: activePoll?.leadEnabled,
    pollStatus: activePoll?.status,
    voteState: voteStateUi,
    eventFinished,
  };
  /** « À l’écran » = état projection réel (screenDisplayState prioritaire). */
  const displayLabelGlobal = getRegieDisplayStateLabel(
    projectionDisplayStateUi,
    regieActivePollContext,
  );
  const displayStateBUi = String(screenBDisplayState || "waiting").toLowerCase();
  const displayLabelScreenB = getRegieDisplayStateLabel(
    displayStateBUi,
    regieActivePollContext,
  );
  const hasDisplayGap = shouldShowScreenBDisplayGap({
    screenBConnected,
    screenBIndependent,
    mainDisplayState: projectionDisplayStateUi,
    screenBDisplayState: displayStateBUi,
  });
  const compactTopPanel = !desktop;
  const socketStatusLabel = socketConnected
    ? "Sync live connectee"
    : socketReconnecting
      ? "Reconnexion..."
      : "Hors ligne";
  const socketStatusBg = socketConnected
    ? "#dcfce7"
    : socketReconnecting
      ? "#fef3c7"
      : "#fee2e2";
  const socketStatusColor = socketConnected
    ? "#166534"
    : socketReconnecting
      ? "#92400e"
      : "#991b1b";
  const activePollIdJs = eventData?.activePollId ?? null;
  const canManageActivePoll = Boolean(activePollIdJs) && !busy;
  const canToggleVote = Boolean(activePollIdJs) && !busy && !eventFinished && !eventLocked;
  const voteIsOpen = voteStateUi === "open";
  const hasNextPollAfterActive =
    activeQuestionIndex >= 0 && activeQuestionIndex < totalQuestions - 1;
  const primaryLiveAction = getRegiePrimaryLiveAction({
    voteState: voteStateUi,
    displayState: projectionDisplayStateUi,
    pollStatus: activePoll?.status,
    pollType: activePoll?.type,
    leadEnabled: activePoll?.leadEnabled,
    contestQuotaReached,
    eventFinished,
    hasActivePoll: Boolean(activePollIdJs),
    hasNextPoll: hasNextPollAfterActive,
  });
  const allowedLiveActions = getRegieAllowedLiveActions({
    voteState: voteStateUi,
    displayState: projectionDisplayStateUi,
    pollStatus: activePoll?.status,
    pollType: activePoll?.type,
    leadEnabled: activePoll?.leadEnabled,
    eventFinished,
    hasActivePoll: Boolean(activePollIdJs),
  });
  /** LOT-3 — Afficher dans Pilotage uniquement après Fermer (poll CLOSED), pas après Suivante. */
  const canShowResultsForActive =
    Boolean(activePollIdJs) &&
    !busy &&
    !eventFinished &&
    !eventLocked &&
    allowedLiveActions.showResults;
  const canOpenVote =
    Boolean(activePollIdJs) &&
    canToggleVote &&
    allowedLiveActions.open &&
    !voteIsOpen;
  const canCloseVote =
    Boolean(activePollIdJs) &&
    canToggleVote &&
    allowedLiveActions.close &&
    voteIsOpen;
  const openVoteButtonCopy = getRegieOpenVoteButtonCopy({
    pollStatus: activePoll?.status,
  });
  const canGoNext = canGoNextBase && allowedLiveActions.next;
  const skipQuestionState = getRegieSkipQuestionState({
    isLocked: eventLocked,
    eventFinished,
    busy,
    hasActivePoll: Boolean(activePollIdJs),
    hasNextPoll: hasNextPollAfterActive,
    voteState: voteStateUi,
    pollType: activePoll?.type,
    leadEnabled: activePoll?.leadEnabled,
    contestQuotaReached,
  });
  const autoRevealUntilIsoRegie =
    typeof eventData?.autoRevealShowResultsAt === "string"
      ? eventData.autoRevealShowResultsAt
      : null;
  const displayIsResults =
    String(displayStateUi || "").toLowerCase() === "results" ||
    String(projectionDisplayStateUi || "").toLowerCase() === "results";
  const pendingAutoRevealRegie =
    !eventFinished &&
    !displayIsResults &&
    voteStateUi === "closed" &&
    isAutoRevealCountdownPending(autoRevealUntilIsoRegie);

  useEffect(() => {
    if (!pendingAutoRevealRegie) return;
    const id = setInterval(() => setAutoRevealTick((k) => k + 1), 1000);
    return () => clearInterval(id);
  }, [pendingAutoRevealRegie, autoRevealUntilIsoRegie]);

  const autoRevealCountdownSecRegie = useMemo(() => {
    void autoRevealTick;
    return getAutoRevealCountdownSec(autoRevealUntilIsoRegie);
  }, [autoRevealUntilIsoRegie, autoRevealTick]);

  const primaryLiveActionLabel = getRegiePrimaryLiveActionLabel(
    primaryLiveAction,
    { pendingAutoReveal: pendingAutoRevealRegie },
  );
  const pilotageStepLabel = getRegiePilotageStepLabel({
    voteState: voteStateUi,
    displayState: projectionDisplayStateUi,
    pollStatus: activePoll?.status,
    pollType: activePoll?.type,
    leadEnabled: activePoll?.leadEnabled,
    eventFinished,
  });
  const liveFlowInput = {
    voteState: voteStateUi,
    displayState: projectionDisplayStateUi,
    pollStatus: activePoll?.status,
    pollType: activePoll?.type,
    leadEnabled: activePoll?.leadEnabled,
    contestQuotaReached,
    eventFinished,
    hasActivePoll: Boolean(activePollIdJs),
    hasNextPoll: hasNextPollAfterActive,
  };
  const liveFlowStep = deriveRegieLiveFlowStep(liveFlowInput);
  const liveFlowNextHint = getRegieLiveFlowNextHint({
    ...liveFlowInput,
    pendingAutoReveal: pendingAutoRevealRegie,
  });
  const liveFlowModeLine = getRegieLiveFlowModeLine({ inTestMode });
  const liveFlowPrimaryTitle = getRegiePrimaryLiveActionTitle(primaryLiveAction, {
    openTitle: openVoteButtonCopy.title,
  });
  const regieToolGlossary = getRegieToolGlossary();
  const connectedScreensPresence = resolveConnectedScreensPresence({
    serverCount: screenClientsCount,
    mainConnected: screenMainConnected,
    bConnected: screenBConnected,
    mainKnown: screenMainPresenceKnown,
    bKnown: screenBPresenceKnown,
  });
  const projectionAdvancedScreensLabel = getProjectionAdvancedScreensLabel({
    known: connectedScreensPresence.known,
    count: connectedScreensPresence.count,
  });
  const activeParticipationCount = Math.max(0, Number(activePoll?.voteCount || 0));
  const activeParticipationUnit = isContestPoll(activePoll)
    ? activeParticipationCount === 1
      ? "inscrit"
      : "inscrits"
    : isLeadPoll(activePoll)
      ? activeParticipationCount === 1
        ? "lead"
        : "leads"
      : activeParticipationCount === 1
        ? "vote"
        : "votes";
  const antennaStatusLabel = activePoll
    ? getRegiePollStatusLabel({
        pollStatus: activePoll.status,
        isActive: true,
        voteState: voteStateUi,
        displayState: projectionDisplayStateUi,
        pollType: activePoll.type,
        leadEnabled: activePoll.leadEnabled,
      })
    : eventFinished
      ? "Terminée"
      : "—";
  const canRunPrimaryDraw =
    Boolean(activePollIdJs) &&
    !busy &&
    !eventFinished &&
    !eventLocked &&
    allowedLiveActions.draw &&
    !contestEligibleLoading &&
    contestEligibleCount > 0 &&
    !contestEligibleError &&
    !contestQuotaReached &&
    voteStateUi !== "open";
  const primaryActionEnabledBase =
    !busy &&
    ((primaryLiveAction === "open" && canOpenVote) ||
      (primaryLiveAction === "close" && canCloseVote) ||
      (primaryLiveAction === "show-results" && canShowResultsForActive) ||
      (primaryLiveAction === "draw" && canRunPrimaryDraw) ||
      (primaryLiveAction === "next" && canGoNext) ||
      (primaryLiveAction === "finish" &&
        !eventFinished &&
        allowedLiveActions.finish));
  const canShowQuestionQuick =
    canManageActivePoll && String(projectionDisplayStateUi || "").toLowerCase() !== "question";
  const canShowResultsQuick =
    canManageActivePoll && String(projectionDisplayStateUi || "").toLowerCase() !== "results";
  const isScreenBlack = String(projectionDisplayStateUi || "").toLowerCase() === "black";
  const participantsUsedValue =
    typeof eventData?.participantsUsed === "number" && !Number.isNaN(eventData.participantsUsed)
      ? Math.max(0, eventData.participantsUsed)
      : null;
  const participantsLimitValue =
    typeof eventData?.participantsLimit === "number" && !Number.isNaN(eventData.participantsLimit)
      ? Math.max(1, eventData.participantsLimit)
      : null;
  const hasParticipantsLimit = participantsLimitValue !== null;
  const effectiveParticipantsUsed = participantsUsedValue ?? 0;
  const participantsRatio = hasParticipantsLimit
    ? effectiveParticipantsUsed / participantsLimitValue
    : null;
  const participantsProgressPercent = participantsRatio !== null
    ? Math.max(0, Math.min(100, Math.round(participantsRatio * 100)))
    : 0;
  /** En MODE TEST : ne pas présenter le plafond technique 500 comme offre commerciale. */
  const participantsDisplay = resolveRegieParticipantsCounterDisplay({
    inTestMode,
    participantsUsed: effectiveParticipantsUsed,
    participantsLimit: participantsLimitValue,
    isFreePlan,
  });
  const participantsStatus =
    inTestMode || participantsRatio === null || participantsRatio < 0.8
      ? {
          tone: "neutral",
          message: inTestMode ? participantsDisplay.hint || "" : "",
        }
      : participantsRatio < 1
        ? {
            tone: "soft",
            message: `⚠️ Plus que ${Math.max(0, participantsLimitValue - effectiveParticipantsUsed)} places restantes`,
          }
        : { tone: "strong", message: "🚫 Limite atteinte — nouveaux participants bloqués" };
  const participantsCounterLabel =
    participantsLimitValue == null && !inTestMode
      ? "Participants non disponibles"
      : participantsDisplay.label;
  const landingPhotosCount = Array.isArray(eventData?.landingPhotos)
    ? eventData.landingPhotos.length
    : 0;
  const participantsCounterStyle =
    participantsStatus.tone === "strong"
      ? {
          border: "1px solid #fecaca",
          background: "#fff1f2",
          valueColor: "#9f1239",
          hintColor: "#b91c1c",
        }
      : participantsStatus.tone === "soft"
        ? {
            border: "1px solid #fde68a",
            background: "#fffbeb",
            valueColor: "#92400e",
            hintColor: "#b45309",
          }
        : {
            border: "1px solid #dbeafe",
            background: "#eff6ff",
            valueColor: "#1e3a8a",
            hintColor: "#475569",
          };
  const participantsTrackColor =
    participantsStatus.tone === "strong"
      ? "#fecaca"
      : participantsStatus.tone === "soft"
        ? "#fde68a"
        : "#dbeafe";
  const participantsFillColor =
    participantsStatus.tone === "strong"
      ? "#dc2626"
      : participantsStatus.tone === "soft"
        ? "#d97706"
        : "#2563eb";
  const ecranLabel = activePoll
    ? activePoll.question || activePoll.title
    : getRegieIdleProjectionHint({
        projectionDisplayState: projectionDisplayStateUi,
        eventFinished,
        eventLocked,
      });
  const questionProgressSummary =
    totalQuestions > 0
      ? eventFinished
        ? "Événement terminé"
        : activeQuestionIndex >= 0
          ? `Question ${activeQuestionIndex + 1} / ${totalQuestions}`
          : `Questions prêtes : ${totalQuestions}`
      : "Aucune question";
  const activeQuestionTitle =
    activePoll?.question ||
    activePoll?.title ||
    (totalQuestions > 0 ? "Aucune question active pour le moment." : "Ajoutez une question pour commencer.");
  const topInfoCardStyle = {
    border: PREMIUM_BORDER,
    borderRadius: "16px",
    background: "rgba(255,255,255,0.82)",
    backdropFilter: "blur(14px)",
    padding: compactTopPanel ? "0.76rem 0.82rem" : "0.85rem 0.95rem",
    minWidth: 0,
    boxSizing: "border-box",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.75), 0 10px 24px rgba(15, 23, 42, 0.04)",
  };
  const controlGroupCardStyle = {
    border: PREMIUM_BORDER,
    borderRadius: "18px",
    background: "rgba(255,255,255,0.88)",
    backdropFilter: "blur(14px)",
    padding: compactTopPanel ? "0.88rem 0.92rem" : "0.98rem 1rem",
    minWidth: 0,
    boxSizing: "border-box",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.85), 0 16px 34px rgba(15, 23, 42, 0.05)",
  };
  const liveFunctionCardStyle = {
    ...controlGroupCardStyle,
    display: "flex",
    flexDirection: "column",
    gap: "0.72rem",
    padding: desktop ? "1rem 1rem 1.05rem" : "0.92rem",
    minHeight: desktop ? "100%" : undefined,
    height: desktop ? "100%" : "auto",
    border: "1px solid rgba(148, 163, 184, 0.12)",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.05)",
    background:
      "linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(248,250,252,0.94) 100%)",
  };
  const liveFunctionCardTitleStyle = {
    margin: 0,
    fontSize: "0.64rem",
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "#64748b",
  };
  const liveExperienceShellStyle = {
    ...CARD,
    padding: compactTopPanel ? "1rem" : "1.12rem 1.16rem 1.2rem",
    border: "1px solid rgba(129, 140, 248, 0.18)",
    borderRadius: desktop ? "30px" : "24px",
    background:
      "linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(238,242,255,0.98) 100%)",
    boxShadow: "0 28px 60px rgba(15, 23, 42, 0.10)",
    overflow: "hidden",
  };
  const liveBandDivider = "1px solid rgba(148, 163, 184, 0.18)";
  autoRotateRef.current = autoRotate;
  screenBIndependentRef.current = screenBIndependent;
  pollIdRef.current = activePollIdJs;
  displayStateRefRegie.current = displayStateUi;
  screenDisplayStateRefRegie.current = String(
    projectionDisplayStateUi || "waiting",
  ).toLowerCase();
  voteStateRefRegie.current = voteStateUi;

  useEffect(() => {
    const slug = eventData?.slug;
    if (!slug) return;
    setScreenBIndependent(readScreenBIndependent(slug));
  }, [eventData?.slug]);

  const handleScreenBIndependentChange = useCallback(
    (next) => {
      const independent = Boolean(next);
      setScreenBIndependent(independent);
      screenBIndependentRef.current = independent;
      const slug = eventData?.slug;
      if (slug) writeScreenBIndependent(slug, independent);
      const main = String(projectionDisplayStateUi || "waiting").toLowerCase();
      const mainSafe = ["question", "results", "waiting", "black"].includes(main)
        ? main
        : "waiting";
      if (eventId && socketRef.current?.connected) {
        socketRef.current.emit("screen:b_mode", {
          eventId,
          independent,
          // Obligatoire au décochage : B doit reprendre A tout de suite (pas seulement via fetch).
          syncDisplayState: independent ? null : mainSafe,
        });
      }
      if (!independent) {
        // Reprend l’état A pour le badge régie (plus d’écart affiché).
        setScreenBDisplayState(
          /** @type {"question" | "results" | "waiting" | "black"} */ (mainSafe),
        );
      } else {
        // Indépendant : démarre sur l’état courant de A, sans le modifier.
        setScreenBDisplayState(
          /** @type {"question" | "results" | "waiting" | "black"} */ (mainSafe),
        );
        const type =
          mainSafe === "question"
            ? "QUESTION"
            : mainSafe === "results"
              ? "RESULTS"
              : mainSafe === "black"
                ? "BLACK"
                : "WAITING";
        sendScreenAction(type, "B");
      }
    },
    [eventData?.slug, eventId, projectionDisplayStateUi, sendScreenAction],
  );

  useEffect(() => {
    if (
      prevPollForAutoRef.current !== undefined &&
      prevPollForAutoRef.current !== activePollIdJs
    ) {
      setAutoRotate(false);
    }
    prevPollForAutoRef.current = activePollIdJs ?? null;
  }, [activePollIdJs]);

  // V1 : rotation masquée — forcer off (évite un timer fantôme si state résiduel).
  useEffect(() => {
    if (!REGIE_V1_AUTO_ROTATE_UI_ENABLED && autoRotate) {
      setAutoRotate(false);
    }
  }, [autoRotate]);

  useEffect(() => {
    if (voteStateUi !== "open" || displayStateUi === "black") {
      setAutoRotate(false);
    }
  }, [voteStateUi, displayStateUi]);

  useEffect(() => {
    if (!eventId) return;
    const s = socketRef.current;
    if (s?.connected) {
      s.emit("screen:auto_rotate", {
        eventId,
        enabled: REGIE_V1_AUTO_ROTATE_UI_ENABLED ? autoRotate : false,
      });
    }
  }, [autoRotate, eventId]);

  useEffect(() => {
    if (!REGIE_V1_AUTO_ROTATE_UI_ENABLED) return undefined;
    if (!autoRotate || !activePollIdJs || !eventId) return undefined;
    if (voteStateUi !== "open" || displayStateUi === "black") return undefined;

    const ds = displayStateUi;
    if (ds !== "question" && ds !== "results" && ds !== "waiting") {
      return undefined;
    }

    const runSwitch = async () => {
      if (!autoRotateRef.current) return;
      const pid = pollIdRef.current;
      const cur = displayStateRefRegie.current;
      if (!pid || voteStateRefRegie.current !== "open" || cur === "black") {
        setAutoRotate(false);
        return;
      }
      try {
        if (cur === "waiting") {
          await adminFetch(`${apiBaseBrowser()}/polls/${pid}/display-question`, {
            method: "POST",
          });
        } else if (cur === "question") {
          await adminFetch(`${apiBaseBrowser()}/polls/${pid}/show-results`, {
            method: "POST",
          });
        } else if (cur === "results") {
          await adminFetch(`${apiBaseBrowser()}/polls/${pid}/display-question`, {
            method: "POST",
          });
        }
        if (!autoRotateRef.current) return;
        await fetchEvent({ silent: true });
      } catch {
        setAutoRotate(false);
      }
    };

    if (ds === "waiting") {
      const t = setTimeout(() => {
        void runSwitch();
      }, 0);
      return () => clearTimeout(t);
    }

    const needSec =
      ds === "question"
        ? clampAutoRotateSec(autoRotateQuestionSec)
        : ds === "results"
          ? clampAutoRotateSec(autoRotateResultsSec)
          : 0;
    let secs = 0;
    const id = setInterval(() => {
      if (!autoRotateRef.current) {
        clearInterval(id);
        return;
      }
      if (
        voteStateRefRegie.current !== "open" ||
        displayStateRefRegie.current === "black"
      ) {
        setAutoRotate(false);
        clearInterval(id);
        return;
      }
      secs += 1;
      if (secs < needSec) return;
      clearInterval(id);
      void runSwitch();
    }, 1000);

    return () => clearInterval(id);
  }, [
      activePollIdJs,
    displayStateUi,
    voteStateUi,
    eventId,
    fetchEvent,
      ]);

  const autoRotateAllowed =
    Boolean(activePollIdJs) &&
    voteStateUi === "open" &&
    displayStateUi !== "black";

  /** Playlist stable par `order` (numérotation N/Total respectée après réorga). */
  const pollsOrdonnes = useMemo(
    () => sortPollsByPlaylistOrder(eventData?.polls),
    [eventData?.polls],
  );

  /** Sync sélection → antenne quand le live change ; jamais l’inverse (clic ≠ pilotage). */
  useEffect(() => {
    const ap = eventData?.activePollId ? String(eventData.activePollId) : null;
    const ids = new Set((eventData?.polls || []).map((p) => String(p.id)));
    setSelectedPollId((prev) => {
      if (prev && ids.has(String(prev))) return prev;
      if (ap && ids.has(ap)) return ap;
      const first = pollsOrdonnes[0]?.id;
      return first ? String(first) : null;
    });
  }, [eventData?.activePollId, eventData?.polls, pollsOrdonnes]);

  const selectedPoll = useMemo(() => {
    const sid = String(selectedPollId || "");
    if (!sid) return null;
    return (eventData?.polls || []).find((p) => String(p.id) === sid) || null;
  }, [eventData?.polls, selectedPollId]);

  const selectedIsConsultOnly = isRegieConsultSelectionOnly(
    selectedPollId,
    eventData?.activePollId,
  );
  const primaryActionEnabled =
    !selectedIsConsultOnly && primaryActionEnabledBase;
  const returnToLiveAntenna = useCallback(() => {
    const ap = eventData?.activePollId ? String(eventData.activePollId) : null;
    if (ap) setSelectedPollId(ap);
  }, [eventData?.activePollId]);
  const runPrimaryLiveAction = useCallback(async () => {
    if (selectedIsConsultOnly || !primaryLiveAction || busy) return;
    if (primaryLiveAction === "open") {
      if (!activePollIdJs || !canOpenVote) return;
      await postAction(`/polls/${activePollIdJs}/open`, "Vote ouvert");
      return;
    }
    if (primaryLiveAction === "close") {
      if (!activePollIdJs || !canCloseVote) return;
      await postAction(`/polls/${activePollIdJs}/close`, "Vote ferme");
      return;
    }
    if (primaryLiveAction === "show-results") {
      if (!activePollIdJs || !canShowResultsForActive) return;
      await postAction(
        `/polls/${activePollIdJs}/show-results`,
        "Resultats affiches",
      );
      return;
    }
    if (primaryLiveAction === "draw") {
      if (!canRunPrimaryDraw) return;
      setContestDrawModalOpen(true);
      return;
    }
    if (primaryLiveAction === "next") {
      if (!canGoNext) return;
      await postAction(
        `/events/${eventId}/next-poll`,
        "Question suivante diffusee",
      );
      return;
    }
    if (primaryLiveAction === "finish") {
      setFinishModalOpen(true);
    }
  }, [
    selectedIsConsultOnly,
    primaryLiveAction,
    busy,
    activePollIdJs,
    canOpenVote,
    canCloseVote,
    canShowResultsForActive,
    canRunPrimaryDraw,
    canGoNext,
    eventId,
    postAction,
  ]);

  const confirmFinishEvent = useCallback(async () => {
    if (!eventId || busy || finishBusy) return;
    setFinishBusy(true);
    try {
      await postAction(`/events/${eventId}/finish`, "Evenement termine");
      setFinishModalOpen(false);
    } finally {
      setFinishBusy(false);
    }
  }, [eventId, busy, finishBusy, postAction]);

  const handleSkipQuestion = useCallback(async () => {
    if (!eventId || !skipQuestionState.canSkip) return;
    if (typeof window === "undefined") return;

    if (skipQuestionState.isLastQuestion) {
      setFinishModalOpen(true);
      return;
    }

    const ok = window.confirm(
      skipQuestionState.confirmMessage ||
        "Passer cette question et préparer la suivante ?",
    );
    if (!ok) return;

    setAutoRotate(false);
    setBusy(true);
    setActionError(null);
    try {
      const res = await adminFetch(
        `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/skip-poll`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildSkipPollRequestBody(skipQuestionState)),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(body, res.status));
      }
      await fetchEvent({ silent: true });
      setToastNotif("Question passee");
      window.setTimeout(() => setToastNotif(null), 2200);
    } catch (e) {
      setActionError(e.message || "Impossible de passer cette question.");
    } finally {
      setBusy(false);
    }
  }, [eventId, skipQuestionState, postAction, fetchEvent]);

  const selectedQuestionIndex = pollsOrdonnes.findIndex(
    (p) => String(p.id) === String(selectedPollId || ""),
  );
  const selectedQuestionNumberLabel =
    selectedQuestionIndex >= 0
      ? getRegieQuestionNumberLabel(selectedQuestionIndex, pollsOrdonnes.length)
      : null;
  const consultBannerState = getRegieConsultBannerState({
    eventFinished,
    selectedQuestionNumberLabel,
    activeQuestionIndex,
    totalQuestions,
  });
  const selectedStatusLabel = selectedPoll
    ? getRegiePollStatusLabel({
        pollStatus: selectedPoll.status,
        isActive:
          String(selectedPoll.id) === String(eventData?.activePollId || ""),
        voteState: voteStateUi,
        displayState: projectionDisplayStateUi,
        pollType: selectedPoll.type,
        leadEnabled: selectedPoll.leadEnabled,
      })
    : "—";
  const selectedTypeLabel = selectedPoll
    ? getRegiePollTypeLabel(selectedPoll)
    : "—";
  const selectedTitle =
    selectedPoll?.question ||
    selectedPoll?.title ||
    (pollsOrdonnes.length > 0
      ? "Sélectionnez une question dans la playlist."
      : "Ajoutez une question pour commencer.");
  const selectedConsultOptions = useMemo(() => {
    if (!selectedPoll) return [];
    const opts = normalizePollOptions(selectedPoll?.options);
    const isQuiz = String(selectedPoll?.type || "").toUpperCase() === "QUIZ";
    const totalVotesSafe = Math.max(
      0,
      Number(
        selectedPoll?.voteCount ||
          opts.reduce((acc, o) => acc + optionVoteCount(o), 0),
      ),
    );
    // Ordre stable (option.order API) — pas de tri par votes.
    return opts.map((o, i) => {
      const voteCount = optionVoteCount(o);
      const pctRaw = Number(o?.votePct);
      const pct =
        Number.isFinite(pctRaw) && pctRaw >= 0
          ? pctRaw
          : totalVotesSafe > 0
            ? (voteCount / totalVotesSafe) * 100
            : 0;
      const isCorrect = Boolean(o?.isCorrect);
      return {
        id: String(o?.id || i),
        label: String(o?.label || `Option ${i + 1}`),
        voteCount,
        pct: Math.max(0, Math.min(100, pct)),
        showBonneReponse: isQuiz && isCorrect,
        showMauvaiseReponse: isQuiz && !isCorrect,
      };
    });
  }, [selectedPoll]);

  /** Stats antenne (même format que la consultation playlist). */
  const activePilotageStatsOptions = useMemo(() => {
    if (!activePoll) return [];
    const opts = normalizePollOptions(activePoll?.options);
    const isQuiz = String(activePoll?.type || "").toUpperCase() === "QUIZ";
    const totalVotesSafe = Math.max(
      0,
      Number(
        activePoll?.voteCount ||
          opts.reduce((acc, o) => acc + optionVoteCount(o), 0),
      ),
    );
    // Ordre stable (option.order API) — pas de tri par votes.
    return opts.map((o, i) => {
      const voteCount = optionVoteCount(o);
      const pctRaw = Number(o?.votePct);
      const pct =
        Number.isFinite(pctRaw) && pctRaw >= 0
          ? pctRaw
          : totalVotesSafe > 0
            ? (voteCount / totalVotesSafe) * 100
            : 0;
      return {
        id: String(o?.id || i),
        label: String(o?.label || `Option ${i + 1}`),
        voteCount,
        pct: Math.max(0, Math.min(100, pct)),
        showBonneReponse: isQuiz && Boolean(o?.isCorrect),
        showMauvaiseReponse: isQuiz && !Boolean(o?.isCorrect),
      };
    });
  }, [activePoll]);

  /** Agrégat bonnes / mauvaises réponses (régie, sans identité participant). */
  const activeQuizCorrectnessSummary = useMemo(() => {
    if (!isQuizPoll(activePoll)) return null;
    const opts = normalizePollOptions(activePoll?.options);
    let correct = 0;
    let incorrect = 0;
    for (const o of opts) {
      const n = optionVoteCount(o);
      if (Boolean(o?.isCorrect)) correct += n;
      else incorrect += n;
    }
    if (correct + incorrect < 1) return null;
    return { correct, incorrect };
  }, [activePoll]);

  /** Libellé régie dès que la bonne réponse est connue côté owner. */
  const activeQuizBonneReponseLabel = useMemo(() => {
    if (!isQuizPoll(activePoll)) return null;
    const saved = getSavedQuizCorrectAnswer(activePoll);
    return saved.hasSaved ? saved.label : null;
  }, [activePoll]);

  const handleSelectPlaylistPoll = useCallback((pollId) => {
    setSelectedPollId(String(pollId || "") || null);
  }, []);

  const useTelecommandeChrome =
    !isSelfServiceRegie &&
    shouldUseTelecommandeChrome({
      desktop,
      forceFullRegie: mobileFullRegie,
    });

  const telecommandeVoteToggle = getTelecommandeVoteToggle({
    canOpenVote,
    canCloseVote,
    canShowResults: canShowResultsForActive,
    canDraw: canRunPrimaryDraw,
    openLabel: openVoteButtonCopy.label,
    closeLabel: "Fermer le vote",
    showResultsLabel: getRegiePrimaryLiveActionLabel("show-results", {
      pendingAutoReveal: pendingAutoRevealRegie,
    }),
    drawLabel: "Tirer au sort",
  });

  const telecommandeNextAction = getTelecommandeNextAction({
    canGoNext,
    canSkip: skipQuestionState.canSkip && !canGoNext,
    skipLabel: skipQuestionState.buttonLabel || "Question suivante",
    isLastQuestion: skipQuestionState.isLastQuestion,
  });

  const openMobileFullRegie = useCallback(() => {
    setMobileFullRegie(true);
    setTelecommandeQrOpen(false);
    setTelecommandeQuestionsOpen(false);
    if (typeof window === "undefined") return;
    const next = buildRegieModeHref(window.location.href, true);
    window.history.replaceState({}, "", next);
  }, []);

  const openMobileTelecommande = useCallback(() => {
    setMobileFullRegie(false);
    setMenuOpen(false);
    if (typeof window === "undefined") return;
    const next = buildRegieModeHref(window.location.href, false);
    window.history.replaceState({}, "", next);
  }, []);

  const runTelecommandeVoteToggle = useCallback(async () => {
    if (busy || !telecommandeVoteToggle.enabled) return;
    const action = telecommandeVoteToggle.action;
    if (action === "open") {
      if (!activePollIdJs || !canOpenVote) return;
      await postAction(`/polls/${activePollIdJs}/open`, "Vote ouvert");
      return;
    }
    if (action === "close") {
      if (!activePollIdJs || !canCloseVote) return;
      await postAction(`/polls/${activePollIdJs}/close`, "Vote ferme");
      return;
    }
    if (action === "show-results") {
      if (!activePollIdJs || !canShowResultsForActive) return;
      await postAction(
        `/polls/${activePollIdJs}/show-results`,
        "Resultats affiches",
      );
      return;
    }
    if (action === "draw") {
      if (!canRunPrimaryDraw) return;
      setContestDrawModalOpen(true);
    }
  }, [
    busy,
    telecommandeVoteToggle.enabled,
    telecommandeVoteToggle.action,
    activePollIdJs,
    canOpenVote,
    canCloseVote,
    canShowResultsForActive,
    canRunPrimaryDraw,
    postAction,
  ]);

  const runTelecommandeNext = useCallback(async () => {
    if (busy || !telecommandeNextAction.enabled) return;
    if (telecommandeNextAction.mode === "next") {
      if (!canGoNext) return;
      await postAction(
        `/events/${eventId}/next-poll`,
        "Question suivante diffusee",
      );
      return;
    }
    if (telecommandeNextAction.mode === "skip") {
      await handleSkipQuestion();
    }
  }, [
    busy,
    telecommandeNextAction.enabled,
    telecommandeNextAction.mode,
    canGoNext,
    eventId,
    postAction,
    handleSkipQuestion,
  ]);

  const runTelecommandeFinish = useCallback(async () => {
    if (busy || eventFinished || !allowedLiveActions.finish) return;
    setFinishModalOpen(true);
  }, [busy, eventFinished, allowedLiveActions.finish]);

  const telecommandeQuestions = useMemo(
    () =>
      pollsOrdonnes.map((poll, index) => ({
        id: String(poll.id),
        title: String(poll.question || poll.title || "Question"),
        numberLabel: getRegieQuestionNumberLabel(index, pollsOrdonnes.length),
        isActive: String(poll.id) === String(eventData?.activePollId || ""),
        statusLabel: getRegiePollStatusLabel({
          pollStatus: poll.status,
          isActive: String(poll.id) === String(eventData?.activePollId || ""),
          voteState:
            String(poll.id) === String(eventData?.activePollId || "")
              ? voteStateUi
              : null,
          displayState:
            String(poll.id) === String(eventData?.activePollId || "")
              ? projectionDisplayStateUi
              : null,
          pollType: poll.type,
          leadEnabled: poll.leadEnabled,
        }),
      })),
    [
      pollsOrdonnes,
      eventData?.activePollId,
      voteStateUi,
      projectionDisplayStateUi,
    ],
  );

  const handlePlaylistMove = useCallback(
    async (pollId, direction) => {
      if (!eventId || busy || eventLocked) return;
      setAutoRotate(false);
      setBusy(true);
      setActionError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}/polls/reorder`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pollId, direction }),
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(mapApiError(body, res.status));
        }
        await fetchEvent({ silent: true });
      } catch (e) {
        setActionError(e.message || "Réordonnancement échoué.");
      } finally {
        setBusy(false);
      }
    },
    [eventId, busy, eventLocked, fetchEvent],
  );

  const handlePlaylistDelete = useCallback(
    async (poll, actions) => {
      if (!poll?.id || busy || eventLocked) return;
      if (actions && actions.canDelete === false) return;
      if (typeof window === "undefined") return;
      const confirmMsg =
        (actions && actions.deleteConfirmMessage) ||
        "Supprimer cette question de la playlist ?";
      const ok = window.confirm(confirmMsg);
      if (!ok) return;
      const confirmWipeTestData = Boolean(actions?.requiresWipeConfirm);
      setAutoRotate(false);
      setBusy(true);
      setActionError(null);
      const pid = String(poll.id);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/polls/${encodeURIComponent(pid)}`,
          {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ confirmWipeTestData }),
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(mapApiError(body, res.status));
        }
        setSelectedPollId((prev) =>
          String(prev || "") === pid ? null : prev,
        );
        setPollDrawSummary((prev) => {
          const next = { ...prev };
          delete next[pid];
          return next;
        });
        await fetchEvent({ silent: true });
        setToastNotif("Question supprimée");
        window.setTimeout(() => setToastNotif(null), 2200);
      } catch (e) {
        setActionError(e.message || "Suppression échouée.");
      } finally {
        setBusy(false);
      }
    },
    [busy, eventLocked, fetchEvent],
  );

  const selectedReplayGate = canOfferReplayTestPoll({
    isTestMode: inTestMode,
    voteState: voteStateUi,
    eventFinished,
    eventLocked,
    busy,
    poll: selectedPoll,
  });
  const canReplaySelected = selectedReplayGate.ok === true;

  const handleReplaySelectedTestPoll = useCallback(async () => {
    if (!selectedPoll?.id || !canReplaySelected) return;
    if (typeof window === "undefined") return;
    const ok = window.confirm(getReplayTestPollConfirmMessage(selectedPoll));
    if (!ok) return;
    const pid = String(selectedPoll.id);
    const success = await postAction(
      `/polls/${encodeURIComponent(pid)}/replay-test`,
      "Question réinitialisée (MODE TEST)",
    );
    if (success) {
      setSelectedPollId(pid);
      setContestWinners([]);
      setPollDrawSummary((prev) => {
        const next = { ...prev };
        delete next[pid];
        return next;
      });
    }
  }, [
    selectedPoll,
    canReplaySelected,
    // postAction is stable enough via closure; replay gated on selected + flags
  ]);

  const handleContestShortcut = useCallback(
    (poll) => {
      const isContest = isContestPoll(poll);
      if (!isContest) return;
      const isActive = String(eventData?.activePollId || "") === String(poll?.id || "");
      const voteOpen =
        isActive &&
        String(eventData?.voteState || "").toLowerCase().trim() === "open";
      if (voteOpen) {
        setToastNotif("Fermez d’abord les participations avant de tirer au sort.");
        window.setTimeout(() => setToastNotif(null), 2800);
        return;
      }
      if (isActive) {
        setContestDrawModalOpen(true);
        return;
      }
      const el = document.getElementById("regie-concours-card");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setToastNotif("Astuce : activez d’abord cette question pour le tirage.");
      window.setTimeout(() => setToastNotif(null), 2600);
    },
    [eventData?.activePollId, eventData?.voteState],
  );

  const handleLeadShortcut = useCallback(
    () => {
      if (!eventId) return;
      router.push(`/admin/event/${encodeURIComponent(eventId)}/leads`);
    },
    [eventId, router],
  );

  const setConsultationModeUi = useCallback(
    async (nextMode) => {
      if (!eventId || busy || eventLocked) return;
      setBusy(true);
      setError(null);
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${eventId}/consultation-mode`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: nextMode }),
          },
        );
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body.error || `Erreur ${res.status}`);
        }
        await fetchEvent({ silent: true });
        setToastNotif(
          nextMode === "self_service"
            ? "Mode Libre-service activé"
            : "Mode Live animé activé",
        );
      } catch (e) {
        setError(e?.message || "Changement de mode impossible.");
      } finally {
        setBusy(false);
      }
    },
    [eventId, busy, eventLocked, fetchEvent],
  );

  const regiePollsBloc = (
    <nav
      aria-label="Liste des questions"
      style={{
        marginTop: "0.2rem",
        paddingTop: "1rem",
        borderTop: PREMIUM_BORDER,
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <p
        style={{
          margin: "0 0 0.5rem 0",
          fontSize: "0.62rem",
          fontWeight: 700,
          letterSpacing: "0.09em",
          textTransform: "uppercase",
          color: "#64748b",
        }}
      >
        {isSelfServiceRegie ? "Gestion des questions" : "Questions"}
      </p>
      <button
        type="button"
        onClick={() => setAddQuestionModalOpen(true)}
        disabled={busy}
        style={{
          width: "100%",
          marginBottom: "0.55rem",
          padding: "0.56rem 0.68rem",
          fontSize: "0.78rem",
          fontWeight: 700,
          borderRadius: "12px",
          border: "1px solid rgba(167, 139, 250, 0.35)",
          background: busy ? "#f5f3ff" : "rgba(139, 92, 246, 0.08)",
          color: busy ? "#9ca3af" : "#5b21b6",
          cursor: busy ? "not-allowed" : "pointer",
          boxSizing: "border-box",
          boxShadow: busy ? "none" : "0 10px 22px rgba(139, 92, 246, 0.08)",
        }}
      >
        + Ajouter une question
      </button>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          paddingRight: "4px",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        {pollsOrdonnes.map((poll, index) => (
          <PollCard
            key={poll.id}
            poll={poll}
            compact
            liveActions={false}
            playlistVariant={isSelfServiceRegie ? "self_service" : "live"}
            isActive={
              isSelfServiceRegie
                ? false
                : poll.id === eventData?.activePollId
            }
            isSelected={
              isSelfServiceRegie
                ? false
                : String(poll.id) === String(selectedPollId || "")
            }
            onSelect={
              isSelfServiceRegie ? null : handleSelectPlaylistPoll
            }
            questionNumberLabel={getRegieQuestionNumberLabel(
              index,
              pollsOrdonnes.length,
            )}
            busy={busy}
            liveState={liveState}
            activePollId={eventData?.activePollId}
            voteState={voteStateUi}
            displayState={projectionDisplayStateUi}
            desktop={desktop}
            onOpen={(id) => postAction(`/polls/${id}/open`)}
            onCloseRegie={(id) => postAction(`/polls/${id}/close`)}
            onResults={(id) => postAction(`/polls/${id}/show-results`)}
            onContestShortcut={handleContestShortcut}
            onLeadShortcut={handleLeadShortcut}
            onEdit={openEditPollModal}
            editActionLabel={playlistEditActionLabel}
            contestDrawSummary={pollDrawSummary[String(poll.id)]}
            playlistIndex={index}
            playlistTotal={pollsOrdonnes.length}
            isLocked={eventLocked}
            isLiveConsumed={eventData?.isLiveConsumed}
            onMoveUp={(id) => handlePlaylistMove(id, "up")}
            onMoveDown={(id) => handlePlaylistMove(id, "down")}
            onDelete={handlePlaylistDelete}
          />
        ))}
      </div>
    </nav>
  );

  const presetChronoSec =
    chronoDays * 86400 +
    chronoHours * 3600 +
    chronoMinutes * 60 +
    chronoSeconds;
  /** État réel API uniquement — pas de second flag UI. */
  const chronoEnabled = isRegieChronoEnabled(tm);
  const chronoEnabledLabel = getRegieChronoEnabledLabel(tm);
  const chronoRunningHint = getRegieChronoRunningHint(tm);
  const chronoControlMode = getRegieChronoControlMode(tm);
  const chronoControls = getRegieChronoControlFlags(chronoControlMode);
  const telecommandeChronoAction = getTelecommandeChronoAction(chronoControls);

  function runTelecommandeChrono() {
    if (busy || !telecommandeChronoAction.enabled) return;
    if (telecommandeChronoAction.action === "pause") {
      void postQuestionTimer({ action: "pause" });
      return;
    }
    if (telecommandeChronoAction.action === "reprendre") {
      void postQuestionTimer({ action: "start" });
      return;
    }
    if (telecommandeChronoAction.action === "demarrer") {
      const total =
        typeof tm?.totalSec === "number" && tm.totalSec > 0
          ? tm.totalSec
          : presetChronoSec;
      if (total < 1) {
        setActionError("Indique au moins 1 seconde.");
        return;
      }
      void postQuestionTimer({
        action: "start",
        totalSec: total,
      });
    }
  }

  /** Durée « live » seulement si le chrono est armé/actif côté serveur. */
  const secondesChronoActif =
    secondesChrono !== null
      ? secondesChrono
      : chronoEnabled && typeof tm?.remainingSec === "number"
        ? tm.remainingSec
        : null;
  /** Durée affichée : réelle si actif, sinon preset (référence grisée). */
  const secondesAfficheGrand =
    secondesChronoActif !== null
      ? secondesChronoActif
      : presetChronoSec > 0
        ? presetChronoSec
        : null;
  const texteGrandChrono =
    secondesAfficheGrand !== null
      ? formatCountdownVerbose(secondesAfficheGrand)
      : "—";
  const legendeChrono = !chronoEnabled
    ? "Chrono inactif — activez-le pour l’utiliser"
    : tm?.running && !tm?.isPaused
      ? inTestMode
        ? "Compte à rebours (MODE TEST)"
        : "Compte à rebours sur l’écran"
      : tm?.isPaused
        ? "En pause — prêt à lancer"
        : "Arrêté — prêt à relancer";
  const chronoEtatLiveTexte = useMemo(
    () => formatCountdownCompact(secondesAfficheGrand),
    [secondesAfficheGrand],
  );

  const chronoAffichageLong = texteGrandChrono.includes(" j ");

  const chronoBtnOutline = {
    padding: "0.45rem 0.85rem",
    fontSize: "0.8rem",
    fontWeight: 600,
    borderRadius: "9px",
    border: "1px solid #c4b5fd",
    background: "#fff",
    color: "#5b21b6",
    cursor: busy ? "not-allowed" : "pointer",
    opacity: busy ? 0.55 : 1,
  };

  const chronoInputStyle = {
    display: "block",
    width: "3.1rem",
    marginTop: "0.2rem",
    padding: "0.22rem 0.28rem",
    borderRadius: "6px",
    border: "1px solid #d8b4fe",
    background: "#faf5ff",
    fontSize: "0.78rem",
  };
  const chronoLabelStyle = {
    fontSize: "0.65rem",
    fontWeight: 700,
    color: "#64748b",
    letterSpacing: "0.04em",
    textTransform: "uppercase",
  };

  const quizCorrectEditStatus = useMemo(
    () =>
      getQuizCorrectAnswerEditStatus({
        poll: {
          options: editOptionLabels.map((label, i) => ({
            label,
            isCorrect: Boolean(
              Array.isArray(editingPoll?.options)
                ? editingPoll.options[i]?.isCorrect
                : false,
            ),
          })),
        },
        draftOrder: editQuizCorrectOrder,
      }),
    [editingPoll, editQuizCorrectOrder, editOptionLabels],
  );

  const pollEditGuard = useMemo(
    () =>
      getRegiePollEditGuardState({
        isLocked: eventData?.isLocked,
        isLiveConsumed: eventData?.isLiveConsumed,
        voteCount: editingPoll?.voteCount,
        quizRevealed: editingPoll?.quizRevealed,
        isQuiz: String(editDraftType || "").toUpperCase() === "QUIZ",
        allowsOptionEdit: pollTypeAllowsOptionEdit(editDraftType, {
          leadEnabled: String(editDraftType || "").toUpperCase() === "LEAD",
        }),
      }),
    [
      eventData?.isLocked,
      eventData?.isLiveConsumed,
      editingPoll?.voteCount,
      editingPoll?.quizRevealed,
      editDraftType,
    ],
  );

  /** Panneau Régler : durée + Confirmer + Réinitialiser uniquement. */
  const chronoProjectionInner = (
    <div style={{ display: "grid", gap: "0.85rem" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "flex-end",
          gap: "0.65rem 1rem",
        }}
      >
        <label style={chronoLabelStyle}>
          Jours
          <input
            type="number"
            min={0}
            max={90}
            value={chronoDays}
            disabled={busy}
            onChange={(e) =>
              setChronoDays(
                Math.min(90, Math.max(0, parseInt(e.target.value, 10) || 0)),
              )
            }
            style={chronoInputStyle}
          />
        </label>
        <label style={chronoLabelStyle}>
          Heures
          <input
            type="number"
            min={0}
            max={23}
            value={chronoHours}
            disabled={busy}
            onChange={(e) =>
              setChronoHours(
                Math.min(23, Math.max(0, parseInt(e.target.value, 10) || 0)),
              )
            }
            style={chronoInputStyle}
          />
        </label>
        <label style={chronoLabelStyle}>
          Minutes
          <input
            type="number"
            min={0}
            max={59}
            value={chronoMinutes}
            disabled={busy}
            onChange={(e) =>
              setChronoMinutes(
                Math.min(59, Math.max(0, parseInt(e.target.value, 10) || 0)),
              )
            }
            style={chronoInputStyle}
          />
        </label>
        <label style={chronoLabelStyle}>
          Secondes
          <input
            type="number"
            min={0}
            max={59}
            value={chronoSeconds}
            disabled={busy}
            onChange={(e) =>
              setChronoSeconds(
                Math.min(59, Math.max(0, parseInt(e.target.value, 10) || 0)),
              )
            }
            style={chronoInputStyle}
          />
        </label>
      </div>
      <p
        style={{
          margin: 0,
          textAlign: "center",
          fontSize: "0.68rem",
          color: "#94a3b8",
          fontWeight: 500,
        }}
      >
        Max. {Math.floor(QUESTION_TIMER_MAX_SEC / 86400)} j — la durée n’est
        appliquée qu’après confirmation.
      </p>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0.5rem",
        }}
      >
        <button
          type="button"
          disabled={busy}
          onClick={() => void confirmChronoSelection()}
          style={{
            padding: "0.48rem 1rem",
            fontSize: "0.82rem",
            fontWeight: 800,
            borderRadius: "10px",
            border: "1px solid #0d9488",
            background: busy
              ? "#99f6e4"
              : "linear-gradient(180deg, #14b8a6 0%, #0d9488 100%)",
            color: "#fff",
            cursor: busy ? "not-allowed" : "pointer",
          }}
          title="Applique la durée sur le chrono serveur sans démarrer le décompte."
        >
          Confirmer la sélection
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void reinitialiserChronoSelection()}
          style={chronoBtnOutline}
          title="Remet la durée configurée et arrête le décompte, sans désactiver."
        >
          Réinitialiser
        </button>
      </div>
    </div>
  );

  if (!eventId) {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui" }}>
        <p>Identifiant d’événement manquant.</p>
      </main>
    );
  }

  const shellFont = {
    fontFamily:
      'system-ui, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
    lineHeight: 1.5,
    color: "#111827",
    boxSizing: "border-box",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        width: "100%",
        maxWidth: "none",
        margin: 0,
        padding: 0,
        background:
          "radial-gradient(circle at top left, rgba(167, 139, 250, 0.18) 0%, rgba(241, 245, 249, 0) 28%), radial-gradient(circle at top right, rgba(59, 130, 246, 0.14) 0%, rgba(241, 245, 249, 0) 24%), linear-gradient(180deg, #f8fafc 0%, #f1f5f9 34%, #eef2ff 100%)",
        ...shellFont,
      }}
    >
      <input
        ref={quickLandingPhotoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void uploadQuickLandingPhoto(f);
        }}
      />
      {loading && !eventData ? (
        <p style={{ padding: "1rem 1rem", color: "#6b7280" }}>Chargement...</p>
      ) : null}
      {error ? (
        <p style={{ padding: "1rem 1rem", color: "#b91c1c" }} role="alert">
          {error}
        </p>
      ) : null}
      {actionError && !useTelecommandeChrome ? (
        <div
          style={{
            margin: "0 1rem 0.35rem",
            padding: "0.55rem 0.7rem",
            borderRadius: "10px",
            border: "1px solid #fecaca",
            background: "#fff1f2",
            color: "#b91c1c",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.55rem",
          }}
          role="alert"
        >
          <span style={{ fontSize: "0.86rem", fontWeight: 700 }}>{actionError}</span>
          {isActivationShortageError(actionError) ? (
            <Link
              href="/pricing"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "0.34rem 0.65rem",
                borderRadius: "8px",
                border: "1px solid #fca5a5",
                background: "#fff",
                color: "#b91c1c",
                fontSize: "0.78rem",
                fontWeight: 800,
                textDecoration: "none",
              }}
            >
              Choisir une formule
            </Link>
          ) : null}
        </div>
      ) : null}

      {toastNotif ? (
        <div
          role="status"
          style={{
            position: "fixed",
            top: "0.75rem",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 10000,
            padding: "0.55rem 1.15rem",
            borderRadius: "10px",
            background: "#0f172a",
            color: "#f8fafc",
            fontSize: "0.88rem",
            fontWeight: 700,
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.22)",
            pointerEvents: "none",
          }}
        >
          {toastNotif}
        </div>
      ) : null}

      {eventId ? (
        <AjouterQuestionLiveModal
          open={addQuestionModalOpen}
          onClose={() => setAddQuestionModalOpen(false)}
          apiBase={apiBaseBrowser()}
          eventId={eventId}
          onSuccess={handleQuestionLiveAdded}
        />
      ) : null}
      {eventId ? (
        <TelecommandeQrModal
          open={telecommandeAccessQrOpen}
          onClose={() => setTelecommandeAccessQrOpen(false)}
          eventId={eventId}
          eventTitle={eventData?.title ?? null}
        />
      ) : null}
      {editPollModalOpen && editingPoll ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10012,
            background: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            boxSizing: "border-box",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setEditPollModalOpen(false);
            }
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth:
                editDraftType === "LEAD" || editDraftType === "CONTEST_ENTRY"
                  ? "34rem"
                  : "30rem",
              maxHeight: "min(92vh, 760px)",
              overflow: "auto",
              borderRadius: "14px",
              background: "#fff",
              border: "1px solid #e5e7eb",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.25)",
              padding: "1rem 1.1rem",
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#6b7280",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              {pollEditGuard.eventLocked
                ? "Consulter la question"
                : "Modifier la question"}
            </p>
            {pollEditGuard.canChangeType ? (
              <label
                style={{
                  display: "block",
                  margin: "0.28rem 0 0 0",
                  fontSize: "0.86rem",
                  color: "#64748b",
                }}
              >
                Type
                <select
                  value={editDraftType}
                  disabled={busy}
                  data-testid="regie-edit-poll-type"
                  onChange={(e) => {
                    const next = String(e.target.value || "").toUpperCase();
                    setEditDraftType(next);
                    if (next === "LEAD") {
                      setEditOptionLabels([...LEAD_DEFAULT_OPTIONS]);
                      setEditLeadTriggerOrder(0);
                      const defaults = defaultFormStateForPollKind("LEAD");
                      setEditFormDefinition(defaults.formDefinition);
                      setEditFormTemplateKey(defaults.formTemplateKey);
                    } else if (next === "CONTEST_ENTRY") {
                      setEditOptionLabels([...CONTEST_DEFAULT_OPTIONS]);
                      setEditLeadTriggerOrder(0);
                      setEditContestPrize((prev) => prev || "");
                      setEditContestWinnerCount((prev) =>
                        normalizeContestWinnerCount(prev),
                      );
                      const defaults =
                        defaultFormStateForPollKind("CONTEST_ENTRY");
                      setEditFormDefinition(defaults.formDefinition);
                      setEditFormTemplateKey(defaults.formTemplateKey);
                    } else {
                      setEditFormDefinition(null);
                      setEditFormTemplateKey(null);
                      setEditOptionLabels((prev) =>
                        Array.isArray(prev) && prev.length >= 2
                          ? prev
                          : ["", ""],
                      );
                      if (next === "QUIZ") {
                        setEditQuizCorrectOrder(0);
                      }
                    }
                  }}
                  style={{
                    display: "block",
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "0.32rem",
                    padding: "0.5rem 0.6rem",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.88rem",
                    background: "#fff",
                    color: "#111827",
                  }}
                >
                  {QUESTION_TYPE_META.map((meta) => (
                    <option key={meta.type} value={meta.type}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p
                style={{
                  margin: "0.28rem 0 0 0",
                  fontSize: "0.86rem",
                  color: "#64748b",
                }}
              >
                Type :{" "}
                <strong style={{ color: "#111827" }}>
                  {QUESTION_TYPE_META.find((m) => m.type === editDraftType)
                    ?.label ||
                    getRegiePollTypeLabel({
                      type:
                        editDraftType === "LEAD"
                          ? "SINGLE_CHOICE"
                          : editDraftType || editingPoll.type,
                      leadEnabled: editDraftType === "LEAD",
                    })}
                </strong>
                {" · "}
                {Number(editingPoll?.voteCount || 0) > 0
                  ? "verrouillé après le premier vote"
                  : "non modifiable"}
              </p>
            )}
            {pollEditGuard.lockedReason ? (
              <p
                style={{
                  margin: "0.55rem 0 0 0",
                  padding: "0.5rem 0.6rem",
                  borderRadius: "8px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "#991b1b",
                }}
              >
                {pollEditGuard.lockedReason}
              </p>
            ) : null}
            {pollEditGuard.softWarning ? (
              <p
                style={{
                  margin: "0.55rem 0 0 0",
                  padding: "0.5rem 0.6rem",
                  borderRadius: "8px",
                  background: "#fffbeb",
                  border: "1px solid #fde68a",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "#92400e",
                }}
              >
                {pollEditGuard.softWarning}
              </p>
            ) : null}
            {pollEditGuard.optionsBlockedReason ? (
              <p
                style={{
                  margin: "0.55rem 0 0 0",
                  padding: "0.5rem 0.6rem",
                  borderRadius: "8px",
                  background: "#fff7ed",
                  border: "1px solid #fed7aa",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "#9a3412",
                }}
              >
                {pollEditGuard.optionsBlockedReason}
              </p>
            ) : null}
            {editModalError ? (
              <p
                role="alert"
                style={{
                  margin: "0.55rem 0 0 0",
                  padding: "0.5rem 0.6rem",
                  borderRadius: "8px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "#991b1b",
                }}
              >
                {editModalError}
              </p>
            ) : null}
            <label
              style={{
                display: "block",
                marginTop: "0.7rem",
                fontSize: "0.78rem",
                fontWeight: 700,
                color: "#475569",
              }}
            >
              Texte de la question
            </label>
            <textarea
              value={editQuestionText}
              onChange={(e) => setEditQuestionText(e.target.value)}
              disabled={busy || !pollEditGuard.canEditSoftFields}
              rows={3}
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginTop: "0.32rem",
                padding: "0.52rem 0.62rem",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.88rem",
                fontFamily: "inherit",
                resize: "vertical",
              }}
            />
            {String(editDraftType || "").toUpperCase() === "CONTEST_ENTRY" ? (
              <>
                <label
                  style={{
                    display: "block",
                    marginTop: "0.62rem",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: "#475569",
                  }}
                >
                  Lot à gagner
                </label>
                <input
                  type="text"
                  value={editContestPrize}
                  onChange={(e) => setEditContestPrize(e.target.value)}
                  disabled={busy || !pollEditGuard.canEditSoftFields}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "0.32rem",
                    padding: "0.5rem 0.6rem",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.88rem",
                  }}
                />
                <label
                  style={{
                    display: "block",
                    marginTop: "0.62rem",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: "#475569",
                  }}
                >
                  Nombre de gagnants
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={normalizeContestWinnerCount(editContestWinnerCount)}
                  onChange={(e) => setEditContestWinnerCount(e.target.value)}
                  onBlur={(e) =>
                    setEditContestWinnerCount(
                      normalizeContestWinnerCount(e.target.value),
                    )
                  }
                  disabled={busy || !pollEditGuard.canEditSoftFields}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "0.32rem",
                    padding: "0.5rem 0.6rem",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.88rem",
                  }}
                />
              </>
            ) : null}
            {pollTypeAllowsOptionEdit(editDraftType, {
              leadEnabled: String(editDraftType || "").toUpperCase() === "LEAD",
            }) ? (
              <div style={{ marginTop: "0.85rem" }}>
                <p
                  style={{
                    margin: "0 0 0.4rem 0",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    color: "#64748b",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                  }}
                >
                  Réponses
                </p>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.45rem",
                    marginBottom: "0.55rem",
                  }}
                >
                  {editOptionLabels.map((r, i) => (
                    <div
                      key={`edit-opt-${i}`}
                      style={{
                        display: "flex",
                        gap: "0.35rem",
                        alignItems: "center",
                      }}
                    >
                      <input
                        type="text"
                        value={r}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditOptionLabels((prev) => {
                            const next = [...prev];
                            next[i] = val;
                            return next;
                          });
                        }}
                        disabled={busy || !pollEditGuard.canEditOptions}
                        placeholder={`Réponse ${i + 1}`}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          padding: "0.4rem 0.5rem",
                          borderRadius: "7px",
                          border: "1px solid #cbd5e1",
                          fontSize: "0.86rem",
                          background: pollEditGuard.canEditOptions
                            ? "#fff"
                            : "#f8fafc",
                        }}
                      />
                      <button
                        type="button"
                        disabled={
                          busy ||
                          !pollEditGuard.canEditOptions ||
                          editOptionLabels.length <= 2
                        }
                        onClick={() => {
                          setEditOptionLabels((prev) => {
                            if (prev.length <= 2) return prev;
                            const next = prev.filter((_, idx) => idx !== i);
                            setEditQuizCorrectOrder((cur) =>
                              Math.min(cur, Math.max(0, next.length - 1)),
                            );
                            setEditLeadTriggerOrder((cur) =>
                              Math.min(cur, Math.max(0, next.length - 1)),
                            );
                            return next;
                          });
                        }}
                        style={{
                          flexShrink: 0,
                          padding: "0.35rem 0.5rem",
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          borderRadius: "6px",
                          border: "1px solid #e2e8f0",
                          background: "#f8fafc",
                          color: "#64748b",
                          cursor:
                            busy ||
                            !pollEditGuard.canEditOptions ||
                            editOptionLabels.length <= 2
                              ? "not-allowed"
                              : "pointer",
                        }}
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={
                    busy ||
                    !pollEditGuard.canEditOptions ||
                    editOptionLabels.length >= 32
                  }
                  onClick={() =>
                    setEditOptionLabels((prev) =>
                      prev.length >= 32 ? prev : [...prev, ""],
                    )
                  }
                  style={{
                    marginBottom: "0.55rem",
                    padding: "0.4rem 0.65rem",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    borderRadius: "8px",
                    border: "1px dashed #94a3b8",
                    background: "#f8fafc",
                    color: "#475569",
                    cursor:
                      busy || !pollEditGuard.canEditOptions
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  + Ajouter une réponse
                </button>
                {String(editDraftType || "").toUpperCase() === "LEAD" ? (
                  <div
                    style={{
                      margin: "0.35rem 0 0.55rem 0",
                      padding: "0.55rem 0.65rem",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      background: "#f8fafc",
                    }}
                  >
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        color: "#475569",
                        marginBottom: "0.35rem",
                      }}
                    >
                      Déclencheur du formulaire
                    </label>
                    <select
                      value={Math.min(
                        Math.max(0, Number(editLeadTriggerOrder ?? 0)),
                        Math.max(0, editOptionLabels.length - 1),
                      )}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setEditLeadTriggerOrder(
                          Number.isFinite(n) && n >= 0 ? n : 0,
                        );
                      }}
                      disabled={busy || !pollEditGuard.canEditOptions}
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        padding: "0.42rem 0.5rem",
                        borderRadius: "7px",
                        border: "1px solid #cbd5e1",
                        fontSize: "0.84rem",
                        background: "#fff",
                      }}
                    >
                      {editOptionLabels.map((r, idx) => (
                        <option key={`edit-lead-trigger-${idx}`} value={idx}>
                          {`Option ${idx + 1}${
                            String(r || "").trim()
                              ? ` - ${String(r).trim()}`
                              : ""
                          }`}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
            ) : null}
            {(editDraftType === "LEAD" || editDraftType === "CONTEST_ENTRY") &&
            editFormDefinition ? (
              <div
                data-testid="regie-edit-form-builder"
                style={{ marginTop: "0.85rem" }}
              >
                <FormBuilderPanel
                  pollKind={
                    editDraftType === "CONTEST_ENTRY"
                      ? "CONTEST_ENTRY"
                      : "LEAD"
                  }
                  formTemplateKey={editFormTemplateKey}
                  formDefinition={editFormDefinition}
                  disabled={busy || !pollEditGuard.canEditSoftFields}
                  usedFieldIds={editUsedFieldIds}
                  usedOptionIdsByField={editUsedOptionIdsByField}
                  onChange={(next) => {
                    setEditFormTemplateKey(next.formTemplateKey);
                    setEditFormDefinition(next.formDefinition);
                  }}
                />
              </div>
            ) : null}
            {String(editDraftType || "").toUpperCase() === "QUIZ" ? (
              <div
                style={{
                  marginTop: "0.7rem",
                  padding: "0.55rem 0.65rem",
                  borderRadius: "8px",
                  border: "1px solid #dcfce7",
                  background: "#f0fdf4",
                }}
              >
                <label
                  style={{
                    display: "block",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    color: "#166534",
                    marginBottom: "0.35rem",
                  }}
                >
                  Bonne réponse
                </label>
                <select
                  value={Math.min(
                    Math.max(0, Number(editQuizCorrectOrder ?? 0)),
                    Math.max(0, editOptionLabels.length - 1),
                  )}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setEditQuizCorrectOrder(
                      Number.isFinite(n) && n >= 0 ? n : 0,
                    );
                  }}
                  disabled={busy || !pollEditGuard.canEditQuizCorrect}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "0.42rem 0.5rem",
                    borderRadius: "7px",
                    border: "1px solid #86efac",
                    fontSize: "0.84rem",
                    background: pollEditGuard.canEditQuizCorrect
                      ? "#fff"
                      : "#f8fafc",
                    opacity: pollEditGuard.canEditQuizCorrect ? 1 : 0.72,
                  }}
                >
                  {editOptionLabels.map((r, idx) => (
                    <option key={`edit-quiz-correct-${idx}`} value={idx}>
                      {`Option ${idx + 1}${
                        String(r || "").trim()
                          ? ` - ${String(r).trim()}`
                          : ""
                      }`}
                    </option>
                  ))}
                </select>
                {pollEditGuard.quizBlockedReason ? (
                  <p
                    style={{
                      margin: "0.45rem 0 0 0",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      color: "#991b1b",
                    }}
                  >
                    {pollEditGuard.quizBlockedReason}
                  </p>
                ) : null}
                {pollEditGuard.quizHint ? (
                  <p
                    style={{
                      margin: "0.35rem 0 0 0",
                      fontSize: "0.74rem",
                      fontWeight: 600,
                      color: "#92400e",
                    }}
                  >
                    {pollEditGuard.quizHint}
                  </p>
                ) : null}
                <p
                  style={{
                    margin: "0.45rem 0 0 0",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: quizCorrectEditStatus.hasSaved
                      ? "#166534"
                      : "#b45309",
                  }}
                >
                  {quizCorrectEditStatus.hasSaved
                    ? `Bonne réponse enregistrée : ${quizCorrectEditStatus.savedLabel}`
                    : "Aucune bonne réponse enregistrée"}
                </p>
                {pollEditGuard.canEditQuizCorrect &&
                quizCorrectEditStatus.draftPending &&
                quizCorrectEditStatus.draftLabel ? (
                  <p
                    style={{
                      margin: "0.25rem 0 0 0",
                      fontSize: "0.74rem",
                      fontWeight: 600,
                      color: "#b45309",
                    }}
                  >
                    {quizCorrectEditStatus.hasSaved
                      ? `Modification non enregistrée : ${quizCorrectEditStatus.draftLabel}`
                      : `Sélection en cours (non enregistrée) : ${quizCorrectEditStatus.draftLabel}`}
                  </p>
                ) : null}
                <p
                  style={{
                    margin: "0.35rem 0 0 0",
                    fontSize: "0.72rem",
                    color: "#64748b",
                  }}
                >
                  Visible sur Screen et participants seulement après « Afficher
                  les résultats » (vote fermé).
                </p>
              </div>
            ) : null}
            <div
              style={{
                marginTop: "0.95rem",
                display: "flex",
                gap: "0.55rem",
                justifyContent: "flex-end",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditPollModalOpen(false)}
                style={{
                  padding: "0.45rem 0.75rem",
                  borderRadius: "9px",
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  color: "#475569",
                  fontWeight: 700,
                  cursor: busy ? "not-allowed" : "pointer",
                }}
              >
                {pollEditGuard.eventLocked ? "Fermer" : "Annuler"}
              </button>
              {pollEditGuard.canEditSoftFields ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submitPollEdit()}
                  style={{
                    padding: "0.45rem 0.82rem",
                    borderRadius: "9px",
                    border: "1px solid #1d4ed8",
                    background: busy ? "#f1f5f9" : "#2563eb",
                    color: busy ? "#94a3b8" : "#fff",
                    fontWeight: 800,
                    cursor: busy ? "not-allowed" : "pointer",
                  }}
                >
                  {busy ? "Enregistrement..." : "Enregistrer"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      <RegieFinishEventModal
        open={finishModalOpen}
        busy={busy || finishBusy}
        onCancel={() => !finishBusy && setFinishModalOpen(false)}
        onConfirm={confirmFinishEvent}
      />
      {startRealPlanModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="start-real-plan-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10009,
            background: "rgba(15, 23, 42, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            boxSizing: "border-box",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setStartRealPlanModalOpen(false);
            }
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "26rem",
              borderRadius: "16px",
              background: "#fff",
              border: "1px solid #ddd6fe",
              boxShadow: "0 24px 60px rgba(76, 29, 149, 0.22)",
              padding: "1.15rem 1.2rem",
            }}
          >
            <h3
              id="start-real-plan-title"
              style={{
                margin: 0,
                fontSize: "1.05rem",
                fontWeight: 850,
                color: "#0f172a",
                letterSpacing: "-0.02em",
              }}
            >
              Choisissez un pack pour cet événement
            </h3>
            <p
              style={{
                margin: "0.5rem 0 1rem",
                fontSize: "0.86rem",
                color: "#64748b",
                lineHeight: 1.45,
              }}
            >
              {REGIE_START_REAL_MODAL_INTRO}
            </p>
            <div style={{ display: "grid", gap: "0.65rem" }}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void startRealLiveFree()}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: "0.2rem",
                  width: "100%",
                  padding: "0.75rem 0.9rem",
                  borderRadius: "12px",
                  border: "1px solid #86efac",
                  background: "linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)",
                  color: "#166534",
                  fontWeight: 800,
                  fontSize: "0.9rem",
                  cursor: busy ? "not-allowed" : "pointer",
                  textAlign: "left",
                }}
              >
                <span>{FREE_OFFER_LABEL}</span>
                <span style={{ fontSize: "0.78rem", fontWeight: 700, opacity: 0.9 }}>
                  0 € — sans carte · recharge possible ensuite
                </span>
              </button>
              {startRealPackOptions.map((size) => {
                const meta = PARTICIPANT_PACKS[size];
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={busy}
                    onClick={() => void startRealLive(size)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: "0.2rem",
                      width: "100%",
                      padding: "0.75rem 0.9rem",
                      borderRadius: "12px",
                      border: "1px solid #c4b5fd",
                      background: "linear-gradient(180deg, #faf5ff 0%, #ede9fe 100%)",
                      color: "#5b21b6",
                      fontWeight: 800,
                      fontSize: "0.9rem",
                      cursor: busy ? "not-allowed" : "pointer",
                      textAlign: "left",
                    }}
                  >
                    <span>{meta.label}</span>
                    <span style={{ fontSize: "0.78rem", fontWeight: 700, opacity: 0.9 }}>
                      {meta.priceLabel} TTC
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => setStartRealPlanModalOpen(false)}
              style={{
                marginTop: "0.85rem",
                padding: "0.45rem 0.65rem",
                border: "none",
                background: "transparent",
                color: "#64748b",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: busy ? "not-allowed" : "pointer",
              }}
            >
              Annuler
            </button>
          </div>
        </div>
      ) : null}
      {topupModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="topup-pack-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10009,
            background: "rgba(15, 23, 42, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            boxSizing: "border-box",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && topupBusyPack == null) {
              setTopupModalOpen(false);
            }
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "26rem",
              borderRadius: "16px",
              background: "#fff",
              border: "1px solid #ddd6fe",
              boxShadow: "0 24px 60px rgba(76, 29, 149, 0.22)",
              padding: "1.15rem 1.2rem",
            }}
          >
            <h3
              id="topup-pack-title"
              style={{
                margin: 0,
                fontSize: "1.05rem",
                fontWeight: 850,
                color: "#0f172a",
                letterSpacing: "-0.02em",
              }}
            >
              Ajouter des participants
            </h3>
            <p
              style={{
                margin: "0.5rem 0 0.35rem",
                fontSize: "0.86rem",
                color: "#64748b",
                lineHeight: 1.45,
              }}
            >
              Capacité actuelle : {effectiveParticipantsUsed}
              {hasParticipantsLimit ? ` / ${participantsLimitValue}` : ""}. Les packs s’additionnent après confirmation du paiement.
            </p>
            <div style={{ display: "grid", gap: "0.65rem", marginTop: "0.85rem" }}>
              {PARTICIPANT_PACK_SIZES.map((size) => {
                const meta = PARTICIPANT_PACKS[size];
                const busyPack = topupBusyPack === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={topupBusyPack != null}
                    onClick={() => void startTopupCheckout(size)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: "0.2rem",
                      width: "100%",
                      padding: "0.75rem 0.9rem",
                      borderRadius: "12px",
                      border: "1px solid #c4b5fd",
                      background: "linear-gradient(180deg, #faf5ff 0%, #ede9fe 100%)",
                      color: "#5b21b6",
                      fontWeight: 800,
                      fontSize: "0.9rem",
                      cursor: topupBusyPack != null ? "not-allowed" : "pointer",
                      textAlign: "left",
                      opacity: topupBusyPack != null && !busyPack ? 0.55 : 1,
                    }}
                  >
                    <span>{meta.label}</span>
                    <span style={{ fontSize: "0.78rem", fontWeight: 700, opacity: 0.9 }}>
                      {busyPack ? "Redirection Stripe…" : `${meta.priceLabel} TTC`}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={topupBusyPack != null}
              onClick={() => setTopupModalOpen(false)}
              style={{
                marginTop: "0.85rem",
                padding: "0.45rem 0.65rem",
                border: "none",
                background: "transparent",
                color: "#64748b",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: topupBusyPack != null ? "not-allowed" : "pointer",
              }}
            >
              Annuler
            </button>
          </div>
        </div>
      ) : null}
      {contestDrawModalOpen && String(activePoll?.type || "").toUpperCase() === "CONTEST_ENTRY" ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10010,
            background: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            boxSizing: "border-box",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setContestDrawModalOpen(false);
            }
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "28rem",
              borderRadius: "14px",
              background: "#fff",
              border: "1px solid #e5e7eb",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.25)",
              padding: "1rem 1.1rem",
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#6b7280",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              Concours
            </p>
            <h3
              style={{
                margin: "0.35rem 0 0 0",
                fontSize: "1.05rem",
                fontWeight: 800,
                color: "#111827",
                letterSpacing: "-0.01em",
              }}
            >
              Tirer un gagnant maintenant ?
            </h3>
            <p
              style={{
                margin: "0.55rem 0 0 0",
                fontSize: "0.9rem",
                color: "#4b5563",
              }}
            >
              Lot à gagner :{" "}
              <strong
                style={{
                  color: "#5b21b6",
                  fontWeight: 800,
                  overflowWrap: "anywhere",
                }}
              >
                {String(activePoll?.contestPrize || "").trim() || "Lot à gagner non précisé"}
              </strong>
            </p>
            <p style={{ margin: "0.55rem 0 0 0", fontSize: "0.88rem", color: "#4b5563" }}>
              Participants éligibles :{" "}
              <strong style={{ color: "#111827" }}>{contestEligibleCount}</strong>
            </p>
            <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.88rem", color: "#4b5563" }}>
              Gagnants tirés :{" "}
              <strong style={{ color: "#111827" }}>
                {activeContestTotalWinners} / {activeContestWinnerQuota}
              </strong>
            </p>
            <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.82rem", color: "#64748b" }}>
              Confirmez le tirage pour sélectionner le prochain gagnant.
            </p>
            <div
              style={{
                marginTop: "0.9rem",
                display: "flex",
                gap: "0.55rem",
                justifyContent: "flex-end",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                disabled={busy}
                onClick={() => setContestDrawModalOpen(false)}
                style={{
                  padding: "0.45rem 0.75rem",
                  borderRadius: "9px",
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  color: "#475569",
                  fontWeight: 700,
                  cursor: busy ? "not-allowed" : "pointer",
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  !activePoll?.id ||
                  contestQuotaReached ||
                  voteStateUi === "open"
                }
                onClick={() => void postContestDraw(activePoll?.id || "")}
                style={{
                  padding: "0.45rem 0.8rem",
                  borderRadius: "9px",
                  border: "1px solid #7c3aed",
                  background:
                    busy || contestQuotaReached || voteStateUi === "open"
                      ? "#f1f5f9"
                      : "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
                  color:
                    busy || contestQuotaReached || voteStateUi === "open"
                      ? "#94a3b8"
                      : "#fff",
                  fontWeight: 800,
                  cursor:
                    busy || contestQuotaReached || voteStateUi === "open"
                      ? "not-allowed"
                      : "pointer",
                }}
              >
                {busy ? "Tirage..." : "Confirmer le tirage"}
              </button>
            </div>
            {contestQuotaReached ? (
              <p
                style={{
                  margin: "0.65rem 0 0 0",
                  fontSize: "0.78rem",
                  color: "#6b7280",
                }}
              >
                Tous les gagnants ont déjà été tirés.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {contestReplaceModalOpen &&
      String(activePoll?.type || "").toUpperCase() === "CONTEST_ENTRY" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contest-replace-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            background: "rgba(15, 23, 42, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
          onClick={() => {
            if (!busy) setContestReplaceModalOpen(false);
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "28rem",
              borderRadius: "14px",
              background: "#fff",
              border: "1px solid #e5e7eb",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.25)",
              padding: "1rem 1.1rem",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <p
              style={{
                margin: 0,
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#6b7280",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              Concours
            </p>
            <h3
              id="contest-replace-title"
              style={{
                margin: "0.35rem 0 0 0",
                fontSize: "1.05rem",
                fontWeight: 800,
                color: "#111827",
                letterSpacing: "-0.01em",
              }}
            >
              Remplacer un gagnant ?
            </h3>
            <p style={{ margin: "0.55rem 0 0 0", fontSize: "0.88rem", color: "#4b5563" }}>
              Un nouveau gagnant sera tiré au sort parmi les participants éligibles
              n’ayant jamais gagné. L’ancien gagnant restera visible comme{" "}
              <strong>Remplacé</strong> dans l’historique. Le nombre de gagnants
              actifs ne dépassera pas le quota ({activeContestWinnerQuota}).
            </p>
            {activeContestWinnersOnly.length > 1 ? (
              <label
                style={{
                  display: "grid",
                  gap: "0.35rem",
                  marginTop: "0.75rem",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  color: "#374151",
                }}
              >
                Gagnant à remplacer
                <select
                  value={contestReplaceWinnerId}
                  disabled={busy}
                  onChange={(e) => setContestReplaceWinnerId(e.target.value)}
                  style={{
                    padding: "0.45rem 0.55rem",
                    borderRadius: "8px",
                    border: "1px solid #d1d5db",
                    fontWeight: 600,
                    color: "#111827",
                  }}
                >
                  {activeContestWinnersOnly.map((w) => (
                    <option key={w.id} value={w.id}>
                      {formatWinnerFullName(w)}
                      {formatWinnerRegieContact(w)
                        ? ` — ${formatWinnerRegieContact(w)}`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : activeContestWinnersOnly[0] ? (
              <p style={{ margin: "0.65rem 0 0 0", fontSize: "0.88rem", color: "#111827", fontWeight: 700 }}>
                {formatWinnerFullName(activeContestWinnersOnly[0])}
                {formatWinnerRegieContact(activeContestWinnersOnly[0])
                  ? ` — ${formatWinnerRegieContact(activeContestWinnersOnly[0])}`
                  : ""}
              </p>
            ) : (
              <p style={{ margin: "0.65rem 0 0 0", fontSize: "0.86rem", color: "#b91c1c" }}>
                Aucun gagnant actif à remplacer.
              </p>
            )}
            <div
              style={{
                marginTop: "0.9rem",
                display: "flex",
                gap: "0.55rem",
                justifyContent: "flex-end",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                disabled={busy}
                onClick={() => setContestReplaceModalOpen(false)}
                style={{
                  padding: "0.45rem 0.75rem",
                  borderRadius: "9px",
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  color: "#475569",
                  fontWeight: 700,
                  cursor: busy ? "not-allowed" : "pointer",
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  !activePoll?.id ||
                  !contestReplaceWinnerId ||
                  activeContestWinnersOnly.length < 1
                }
                onClick={() =>
                  void postContestReplaceWinner(
                    activePoll?.id || "",
                    contestReplaceWinnerId,
                  )
                }
                style={{
                  padding: "0.45rem 0.8rem",
                  borderRadius: "9px",
                  border: "1px solid #7c3aed",
                  background:
                    busy || !contestReplaceWinnerId
                      ? "#f1f5f9"
                      : "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
                  color: busy || !contestReplaceWinnerId ? "#94a3b8" : "#fff",
                  fontWeight: 800,
                  cursor:
                    busy || !contestReplaceWinnerId ? "not-allowed" : "pointer",
                }}
              >
                {busy ? "Remplacement..." : "Confirmer le remplacement"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {shouldRenderRegieEventBody({ eventData, loading }) &&
      useTelecommandeChrome ? (
        <RegieTelecommande
          title={eventData.title}
          modeBadge={modeBadge}
          voteLabel={voteLabel}
          voteIsOpen={voteIsOpen}
          stateLabel={stateLabel}
          participantsCounterLabel={participantsCounterLabel}
          questionProgressSummary={questionProgressSummary}
          activeQuestionTitle={activeQuestionTitle}
          participationText={
            activePoll
              ? `${activeParticipationCount} ${activeParticipationUnit}`
              : "Aucune question à l’antenne"
          }
          chronoText={chronoEtatLiveTexte}
          chronoEnabled={chronoEnabled}
          chronoAction={telecommandeChronoAction}
          onChronoAction={runTelecommandeChrono}
          socketConnected={socketConnected}
          socketReconnecting={socketReconnecting}
          voteToggle={telecommandeVoteToggle}
          onVoteToggle={() => void runTelecommandeVoteToggle()}
          nextAction={telecommandeNextAction}
          onNext={() => void runTelecommandeNext()}
          finishEnabled={
            !busy && !eventFinished && Boolean(allowedLiveActions.finish)
          }
          onFinish={() => void runTelecommandeFinish()}
          onShowQr={() => setTelecommandeQrOpen(true)}
          onOpenQuestions={() => setTelecommandeQuestionsOpen(true)}
          onOpenFullRegie={openMobileFullRegie}
          actionError={
            actionError && !isActivationShortageError(actionError)
              ? actionError
              : null
          }
          busy={busy}
          questionsSheetOpen={telecommandeQuestionsOpen}
          onCloseQuestions={() => setTelecommandeQuestionsOpen(false)}
          questions={telecommandeQuestions}
          onSelectQuestion={(id) => {
            handleSelectPlaylistPoll(id);
            setTelecommandeQuestionsOpen(false);
          }}
          qrSheetOpen={telecommandeQrOpen}
          onCloseQr={() => setTelecommandeQrOpen(false)}
          qrChildren={
            eventData.slug ? (
              <PanneauQrParticipant
                slug={eventData.slug}
                liveState={liveState}
                stateLabel={stateLabel}
                variant="mobile"
                sceneBadge={sceneBadge}
                rehearsalToken={
                  typeof eventData.rehearsalAccessToken === "string"
                    ? eventData.rehearsalAccessToken
                    : null
                }
              />
            ) : (
              <p style={{ margin: 0, color: "#64748b" }}>
                Slug événement indisponible.
              </p>
            )
          }
        />
      ) : null}

      {shouldRenderRegieEventBody({ eventData, loading }) &&
      !useTelecommandeChrome ? (
        <div
          style={
            desktop
              ? {
                  display: "grid",
                  gridTemplateColumns: leftSidebarCollapsed
                    ? "2.75rem minmax(360px, 1fr) minmax(220px, 264px)"
                    : "minmax(220px, 270px) minmax(360px, 1fr) minmax(220px, 264px)",
                  gap: "1.4rem",
                  padding: "1.35rem 1.6rem 1.7rem",
                  width: "100%",
                  alignItems: "stretch",
                  boxSizing: "border-box",
                }
              : {
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                  padding: "1rem",
                  width: "100%",
                  boxSizing: "border-box",
                }
          }
        >
          {desktop && leftSidebarCollapsed ? (
            <div
              style={{
                position: "sticky",
                top: "0.7rem",
                alignSelf: "stretch",
                width: "2.75rem",
                minWidth: "2.75rem",
                flexShrink: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-start",
                padding: "0.7rem 0.25rem",
                background: "linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(248,250,252,0.9) 100%)",
                border: PREMIUM_BORDER,
                borderRadius: "18px",
                boxShadow: PREMIUM_SHADOW_SOFT,
                boxSizing: "border-box",
              }}
            >
              <button
                type="button"
                onClick={expandLeftSidebar}
                title="Afficher la colonne gauche (questions, liens)"
                aria-expanded={false}
                aria-label="Déplier la colonne gauche"
                style={{
                  padding: "0.55rem 0.3rem",
                  borderRadius: "12px",
                  border: "1px solid rgba(167, 139, 250, 0.28)",
                  background: "linear-gradient(180deg, rgba(250,245,255,0.98) 0%, rgba(237,233,254,0.98) 100%)",
                  color: "#5b21b6",
                  fontWeight: 800,
                  fontSize: "0.7rem",
                  cursor: "pointer",
                  writingMode: "vertical-rl",
                  textOrientation: "mixed",
                  letterSpacing: "0.08em",
                  lineHeight: 1.25,
                  minHeight: "6.5rem",
                }}
              >
                Déplier
              </button>
            </div>
          ) : desktop ? (
            <SidebarRegieDesktop
              title={eventData.title}
              slug={eventData.slug}
              descriptionText={regieDescriptionText}
              descriptionStored={eventData.description ?? null}
              eventId={eventId}
              onDescriptionSaved={() => fetchEvent({ silent: true })}
              stateLabel={stateLabel}
              liveState={liveState}
              sceneBadge={sceneBadge}
              pollsBlock={regiePollsBloc}
              autoReveal={Boolean(eventData.autoReveal)}
              autoRevealDelaySec={eventData.autoRevealDelaySec ?? 5}
              onAutoRevealSaved={() => fetchEvent({ silent: true })}
              joinPreviewDesktop
              previewJoinOpen={previewJoinOpen}
              onTogglePreviewJoin={togglePreviewJoin}
              newLeadCount={newLeadCount}
              onRequestCollapse={collapseLeftSidebar}
            />
          ) : null}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1.75rem",
              minWidth: 0,
            }}
          >
            {!desktop ? (
              <>
                <RegieSidebarDrawer
                  open={menuOpen}
                  onClose={() => setMenuOpen(false)}
                  title={eventData.title}
                  slug={eventData.slug}
                  descriptionText={regieDescriptionText}
                  descriptionStored={eventData.description ?? null}
                  eventId={eventId}
                  onDescriptionSaved={() => fetchEvent({ silent: true })}
                  stateLabel={stateLabel}
                  liveState={liveState}
                  sceneBadge={sceneBadge}
                  pollsBlock={regiePollsBloc}
                  autoReveal={Boolean(eventData.autoReveal)}
                  autoRevealDelaySec={eventData.autoRevealDelaySec ?? 5}
                  onAutoRevealSaved={() => fetchEvent({ silent: true })}
                  onOpenJoinPreviewMobile={() => {
                    setMenuOpen(false);
                    setMobileJoinPreviewOpen(true);
                  }}
                  newLeadCount={newLeadCount}
                />
                {mobileFullRegie && !isSelfServiceRegie ? (
                  <div
                    style={{
                      ...CARD,
                      padding: "0.55rem 0.85rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      background: "#f0fdfa",
                      borderColor: "#99f6e4",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        color: "#0f766e",
                      }}
                    >
                      Régie complète (mobile)
                    </span>
                    <button
                      type="button"
                      onClick={openMobileTelecommande}
                      style={{
                        background: "transparent",
                        border: "none",
                        padding: 0,
                        fontSize: "0.78rem",
                        fontWeight: 800,
                        color: "#0f766e",
                        textDecoration: "underline",
                        textUnderlineOffset: "3px",
                        cursor: "pointer",
                      }}
                    >
                      Télécommande
                    </button>
                  </div>
                ) : null}
                <header
                  style={{
                    ...CARD,
                    padding: "0.65rem 1rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.45rem",
                      flexShrink: 0,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setMenuOpen(true)}
                      style={btnGhost}
                      aria-expanded={menuOpen}
                      aria-controls="regie-menu-drawer"
                    >
                      Menu
                    </button>
                    {eventData.slug ? (
                      <button
                        type="button"
                        onClick={() => setMobileJoinPreviewOpen(true)}
                        style={{
                          ...btnGhost,
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          color: "#312e81",
                          borderColor: "#c7d2fe",
                          background: "linear-gradient(180deg, #eef2ff 0%, #e0e7ff 100%)",
                        }}
                      >
                        Voir ma salle
                      </button>
                    ) : null}
                  </div>
                  <span
                    style={{
                      fontSize: "1rem",
                      fontWeight: 800,
                      letterSpacing: "-0.02em",
                      flex: 1,
                      textAlign: "center",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      minWidth: 0,
                    }}
                  >
                    {isSelfServiceRegie ? "Libre-service" : "Pilotage"}
                  </span>
                  <Link
                    href="/admin/events"
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      color: "#7c3aed",
                      textDecoration: "none",
                      flexShrink: 0,
                      maxWidth: "5.2rem",
                      lineHeight: 1.2,
                      textAlign: "right",
                    }}
                  >
                    Mes&nbsp;événements
                  </Link>
                </header>
              </>
            ) : null}

            <RegieTopBar
              title={eventData.title}
              desktop={desktop}
              consultationMode={eventData?.consultationMode}
              modeDisabled={busy || eventLocked || eventFinished}
              onSelectMode={(mode) => {
                void setConsultationModeUi(mode);
              }}
              modeStatus={
                eventFinished || eventLocked
                  ? {
                      label: "Événement terminé",
                      color: "#334155",
                      bg: "#e2e8f0",
                      border: "#cbd5e1",
                    }
                  : isSelfServiceRegie
                    ? {
                        label: eventData?.selfServiceOpen
                          ? "Consultation ouverte"
                          : "Consultation en pause",
                        color: eventData?.selfServiceOpen
                          ? "#166534"
                          : "#9a3412",
                        bg: eventData?.selfServiceOpen ? "#dcfce7" : "#ffedd5",
                        border: eventData?.selfServiceOpen
                          ? "#86efac"
                          : "#fdba74",
                      }
                    : {
                        label: voteLabel,
                        color: voteIsOpen ? "#166534" : "#334155",
                        bg: voteIsOpen ? "#dcfce7" : "rgba(255,255,255,0.74)",
                        border: voteIsOpen ? "#86efac" : "#cbd5e1",
                      }
              }
              statusPills={[
                {
                  label: participantsCounterLabel,
                  color: participantsCounterStyle.valueColor,
                  bg: participantsCounterStyle.background,
                  border: participantsCounterStyle.borderColor || "#cbd5e1",
                },
                {
                  label: socketStatusLabel,
                  color: socketStatusColor,
                  bg: socketStatusBg,
                  border: "#cbd5e1",
                },
                {
                  label: modeBadge.label,
                  color: modeBadge.color,
                  bg: modeBadge.bg,
                  border: modeBadge.border,
                },
                ...(inTestMode
                  ? [
                      {
                        label: `Offre gratuite : ${FREE_PARTICIPANTS_LIMIT}`,
                        color: "#166534",
                        bg: "#dcfce7",
                        border: "#86efac",
                      },
                    ]
                  : []),
                ...(!inTestMode && hasParticipantsLimit
                  ? [
                      {
                        label: isFreePlan
                          ? `${FREE_OFFER_LABEL} + recharges`
                          : eventPackSize
                            ? `Pack ${eventPackSize} + recharges`
                            : `Capacité ${participantsLimitValue}`,
                        color: isFreePlan ? "#166534" : "#5b21b6",
                        bg: isFreePlan ? "#dcfce7" : "#ede9fe",
                        border: isFreePlan ? "#86efac" : "#c4b5fd",
                      },
                      {
                        label: `Capacité ${effectiveParticipantsUsed} / ${participantsLimitValue}`,
                        color: participantsCounterStyle.valueColor,
                        bg: "rgba(255,255,255,0.74)",
                        border:
                          participantsCounterStyle.borderColor || "#cbd5e1",
                      },
                    ]
                  : []),
                ...(!isSelfServiceRegie && hasDisplayGap
                  ? [
                      {
                        label: "Écart global / écran B",
                        color: "#9a3412",
                        bg: "rgba(255, 247, 237, 0.9)",
                        border: "rgba(251, 191, 36, 0.24)",
                      },
                    ]
                  : []),
              ]}
              actions={
                inTestMode && !eventLocked ? (
                  <>
                    {!activationsLoaded ? (
                      <span
                        style={{
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          color: "rgba(224, 231, 255, 0.65)",
                        }}
                      >
                        Chargement des activations…
                      </span>
                    ) : (
                      <>
                        <span
                          style={{
                            display: "inline-flex",
                            flexDirection: "column",
                            alignItems: desktop ? "flex-end" : "flex-start",
                            gap: "0.1rem",
                            maxWidth: "16rem",
                            textAlign: desktop ? "right" : "left",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              color: "rgba(204, 251, 241, 0.92)",
                            }}
                          >
                            {REGIE_NO_ACTIVATION_STATUS}
                          </span>
                          <span
                            style={{
                              fontSize: "0.64rem",
                              fontWeight: 600,
                              color: "rgba(224, 231, 255, 0.68)",
                              lineHeight: 1.35,
                            }}
                          >
                            {REGIE_NO_ACTIVATION_HINT}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={startRealDisabled}
                          onClick={() => void startRealLiveFree()}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "0.5rem 0.95rem",
                            borderRadius: "999px",
                            border: "1px solid #86efac",
                            background:
                              "linear-gradient(180deg, #22c55e 0%, #16a34a 100%)",
                            color: "#ffffff",
                            fontSize: "0.76rem",
                            fontWeight: 800,
                            letterSpacing: "0.01em",
                            cursor: startRealDisabled
                              ? "not-allowed"
                              : "pointer",
                            opacity: startRealDisabled ? 0.55 : 1,
                            whiteSpace: "nowrap",
                            boxShadow: "0 12px 26px rgba(34, 197, 94, 0.32)",
                          }}
                        >
                          {REGIE_START_REAL_FREE_CTA_LABEL}
                        </button>
                        {canStartRealWithActivation ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleStartRealClick}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "0.48rem 0.88rem",
                              borderRadius: "999px",
                              border: "1px solid rgba(196, 181, 253, 0.7)",
                              background: "rgba(255, 255, 255, 0.12)",
                              color: "#ede9fe",
                              fontSize: "0.76rem",
                              fontWeight: 800,
                              cursor: busy ? "not-allowed" : "pointer",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {REGIE_START_REAL_CTA_LABEL}
                          </button>
                        ) : (
                          <Link
                            href="/pricing"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "0.48rem 0.88rem",
                              borderRadius: "999px",
                              border: "1px solid rgba(148, 163, 184, 0.45)",
                              background: "rgba(255, 255, 255, 0.1)",
                              color: "#e2e8f0",
                              fontSize: "0.76rem",
                              fontWeight: 800,
                              textDecoration: "none",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {REGIE_PRICING_CTA_LABEL}
                          </Link>
                        )}
                      </>
                    )}
                    {activationsLoaded ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: desktop ? "flex-end" : "flex-start",
                          gap: "0.12rem",
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          color: "rgba(224, 231, 255, 0.65)",
                        }}
                      >
                        {PARTICIPANT_PACK_SIZES.map((size) => {
                          const n = Number(
                            activationBalance.byPack?.[String(size)] || 0,
                          );
                          if (n <= 0) return null;
                          return (
                            <span key={size}>
                              {PARTICIPANT_PACKS[size].label} : {n}
                            </span>
                          );
                        })}
                        {totalAvailable != null ? (
                          <span>Total packs : {totalAvailable}</span>
                        ) : null}
                      </div>
                    ) : null}
                  </>
                ) : null
              }
              footer={
                <>
                  {canTopupCapacity ? (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: "0.55rem",
                      }}
                    >
                      <button
                        type="button"
                        data-testid="regie-add-participants"
                        disabled={busy || topupBusyPack != null}
                        onClick={() => setTopupModalOpen(true)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "0.42rem 0.85rem",
                          borderRadius: "999px",
                          border: "1px solid #c4b5fd",
                          background:
                            "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
                          color: "#fff",
                          fontSize: "0.76rem",
                          fontWeight: 800,
                          cursor:
                            busy || topupBusyPack != null
                              ? "not-allowed"
                              : "pointer",
                          opacity: busy || topupBusyPack != null ? 0.6 : 1,
                          whiteSpace: "nowrap",
                        }}
                      >
                        Ajouter des participants
                      </button>
                      {participantsStatus.message ? (
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            color:
                              participantsCounterStyle.hintColor || "#64748b",
                          }}
                        >
                          {participantsStatus.message}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </>
              }
            />

            {isSelfServiceRegie ? (
              <SelfServiceRegieWorkspace
                eventId={eventId}
                slug={eventData.slug}
                selfServiceOpen={Boolean(eventData.selfServiceOpen)}
                polls={pollsOrdonnes}
                busy={busy}
                eventLocked={eventLocked}
                eventFinished={eventFinished}
                onChanged={() => fetchEvent({ silent: true })}
                onAddQuestion={() => setAddQuestionModalOpen(true)}
                onRequestFinish={() => setFinishModalOpen(true)}
                desktop={desktop}
                rehearsalToken={
                  typeof eventData.rehearsalAccessToken === "string"
                    ? eventData.rehearsalAccessToken
                    : null
                }
              />
            ) : null}

            {!isSelfServiceRegie ? (
            <div
              data-testid="regie-live-only"
              style={{
                display: "flex",
                flexDirection:
                  desktop && previewJoinOpen
                    ? desktopSplitWide
                      ? "row"
                      : "column"
                    : "column",
                gap: "1.15rem",
                alignItems: "stretch",
                minWidth: 0,
                ...liveExperienceShellStyle,
                // Aperçu ~390×844 : ne pas clipper — la page régie scrolle.
                overflow: desktop && previewJoinOpen ? "visible" : "hidden",
              }}
            >
              <div
                style={{
                  flex:
                    desktop && previewJoinOpen && desktopSplitWide
                      ? "1 1 65%"
                      : "1 1 auto",
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                }}
              >
            <div
              style={{
                display: "grid",
                gap: compactTopPanel ? "0.9rem" : "1rem",
                minWidth: 0,
              }}
            >
              <section
                style={{
                  padding: compactTopPanel ? "0.1rem 0 0 0" : "0.18rem 0 0 0",
                  border: "none",
                  borderRadius: 0,
                  background: "transparent",
                  minWidth: 0,
                  boxShadow: "none",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: "0.45rem 0.85rem",
                  }}
                >
                  <div style={{ display: "grid", gap: "0.18rem" }}>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: desktop ? "1.08rem" : "0.98rem",
                        fontWeight: 800,
                        color: "#111827",
                        letterSpacing: "-0.02em",
                        textTransform: "uppercase",
                      }}
                    >
                      {REGIE_ZONE_PILOTAGE}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.76rem",
                        fontWeight: 600,
                        color: "#64748b",
                        lineHeight: 1.35,
                      }}
                    >
                      Enchaînez les étapes du live — actions principales ici,
                      options avancées plus bas
                    </p>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "0.45rem",
                    }}
                  >
                    <p style={{ margin: 0, fontSize: "0.76rem", color: "#64748b" }}>
                      Pilotage = antenne · Clic playlist = consultation seule
                    </p>
                    {desktop ? (
                      <button
                        type="button"
                        onClick={() => setTelecommandeAccessQrOpen(true)}
                        aria-label={TELECOMMANDE_QR_COPY.triggerAria}
                        data-testid="regie-telecommande-qr-btn"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "0.35rem",
                          padding: "0.42rem 0.75rem",
                          borderRadius: "999px",
                          border: "1px solid rgba(45, 212, 191, 0.45)",
                          background:
                            "linear-gradient(180deg, rgba(20, 184, 166, 0.14) 0%, rgba(13, 148, 136, 0.18) 100%)",
                          color: "#0f766e",
                          fontSize: "0.74rem",
                          fontWeight: 800,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <TelecommandeIcon size={14} stroke="#0f766e" />
                        {TELECOMMANDE_QR_COPY.triggerButton}
                      </button>
                    ) : null}
                  </div>
                </div>

                <div
                  data-testid="regie-live-context-strip"
                  style={{
                    marginTop: "0.85rem",
                    display: "grid",
                    gridTemplateColumns: desktop
                      ? "minmax(0, 1fr) auto"
                      : "1fr",
                    gap: "0.75rem 1rem",
                    alignItems: "start",
                    padding: "0.85rem 0.95rem",
                    borderRadius: "16px",
                    border: "1px solid rgba(148, 163, 184, 0.22)",
                    background:
                      "linear-gradient(180deg, rgba(248,250,252,0.98) 0%, #ffffff 100%)",
                  }}
                >
                  <div style={{ display: "grid", gap: "0.22rem", minWidth: 0 }}>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        color: "#64748b",
                      }}
                    >
                      {selectedIsConsultOnly
                        ? `${selectedQuestionNumberLabel || "Consultation"} · ${selectedTypeLabel} · ${selectedStatusLabel}`
                        : `${stateLabel} · ${questionProgressSummary}`}
                    </p>
                    <h4
                      style={{
                        margin: 0,
                        fontSize: desktop ? "1.18rem" : "1.02rem",
                        fontWeight: 800,
                        letterSpacing: "-0.02em",
                        color: "#0f172a",
                        lineHeight: 1.2,
                      }}
                    >
                      {selectedIsConsultOnly ? selectedTitle : activeQuestionTitle}
                    </h4>
                    <p
                      style={{
                        margin: "0.1rem 0 0 0",
                        fontSize: "0.8rem",
                        color: "#475569",
                        lineHeight: 1.4,
                      }}
                    >
                      {selectedIsConsultOnly ? (
                        <>
                          Consultation régie — sans effet sur la salle / Screen /
                          Overlay.
                          {" · "}
                          Antenne :{" "}
                          <strong style={{ color: "#0f172a" }}>
                            {activePoll?.question ||
                              activePoll?.title ||
                              "aucune"}
                          </strong>
                          {" · "}
                          {antennaStatusLabel}
                        </>
                      ) : (
                        <>
                          À l’écran :{" "}
                          <strong style={{ color: "#0f172a" }}>
                            {displayLabelGlobal}
                          </strong>
                          {" · "}
                          {screenBConnected
                            ? `Écran B : ${displayLabelScreenB}`
                            : "Écran B non connecté"}
                          {" · "}
                          {antennaStatusLabel}
                        </>
                      )}
                    </p>
                    {inTestMode && !eventLocked ? (
                      <p
                        data-testid="regie-test-mode-help"
                        style={{
                          margin: "0.35rem 0 0",
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          color: "#64748b",
                          lineHeight: 1.4,
                        }}
                      >
                        {getRegieTestModeHelpLine()}
                      </p>
                    ) : null}
                  </div>
                  <div
                    style={{
                      flexShrink: 0,
                      minWidth: desktop ? "118px" : "100%",
                      display: "grid",
                      gap: "0.12rem",
                      justifyItems: desktop ? "end" : "start",
                      textAlign: desktop ? "right" : "left",
                      opacity: chronoEnabled ? 1 : 0.55,
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.62rem",
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "#64748b",
                      }}
                    >
                      Chrono scène
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: desktop ? "1.55rem" : "1.2rem",
                        fontWeight: 800,
                        lineHeight: 1.02,
                        color: chronoEnabled ? "#0f172a" : "#94a3b8",
                        fontFamily: "ui-monospace, monospace",
                        fontVariantNumeric: "tabular-nums",
                        letterSpacing: "-0.03em",
                      }}
                    >
                      {chronoEtatLiveTexte}
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        color: chronoEnabled ? "#475569" : "#94a3b8",
                      }}
                    >
                      {chronoEnabledLabel}
                      {chronoEnabled && chronoRunningHint
                        ? ` · ${chronoRunningHint}`
                        : ""}
                    </p>
                    <button
                      type="button"
                      onClick={scrollToChronoPanel}
                      style={{
                        ...btnGhost,
                        marginTop: "0.12rem",
                        width: "fit-content",
                        padding: "0.24rem 0.56rem",
                        fontSize: "0.68rem",
                        fontWeight: 700,
                      }}
                    >
                      Chrono
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: "0.85rem" }}>
                  <RegieLiveFlowStepper
                    steps={liveFlowStep.steps}
                    currentIndex={liveFlowStep.currentIndex}
                    completed={liveFlowStep.completed}
                    nextHint={liveFlowNextHint}
                    modeLine={liveFlowModeLine}
                    showGlossary={!compactTopPanel}
                    compact={compactTopPanel}
                  />
                </div>

                {eventFinished ? (
                  <div
                    style={{
                      marginTop: "0.95rem",
                      padding: desktop ? "2.5rem 1.5rem" : "2rem 1.15rem",
                      borderRadius: "20px",
                      border: "1px solid rgba(148, 163, 184, 0.35)",
                      background:
                        "linear-gradient(180deg, rgba(248, 250, 252, 0.98) 0%, rgba(255,255,255,0.99) 100%)",
                      boxShadow: "0 18px 40px rgba(15, 23, 42, 0.05)",
                      display: "grid",
                      placeItems: "center",
                      textAlign: "center",
                      gap: "0.65rem",
                      minHeight: desktop ? "14rem" : "11rem",
                      minWidth: 0,
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: desktop ? "1.65rem" : "1.35rem",
                        fontWeight: 900,
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                        color: "#0f172a",
                        lineHeight: 1.2,
                      }}
                    >
                      ÉVÉNEMENT TERMINÉ
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontSize: desktop ? "1.05rem" : "0.95rem",
                        fontWeight: 600,
                        color: "#64748b",
                        lineHeight: 1.4,
                      }}
                    >
                      Merci pour votre participation.
                    </p>
                  </div>
                ) : selectedIsConsultOnly ? (
                  <div
                    style={{
                      marginTop: "0.85rem",
                      padding: "0.95rem 1rem",
                      borderRadius: "18px",
                      border: "1px solid rgba(245, 158, 11, 0.35)",
                      background:
                        "linear-gradient(180deg, rgba(255, 251, 235, 0.98) 0%, rgba(255,255,255,0.99) 100%)",
                      boxShadow: "0 12px 28px rgba(180, 83, 9, 0.06)",
                      display: "grid",
                      gap: "0.7rem",
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.86rem",
                        fontWeight: 700,
                        color: "#92400e",
                        lineHeight: 1.4,
                      }}
                    >
                      {consultBannerState.title}
                    </p>
                    {consultBannerState.showReturnToLive ? (
                      <button
                        type="button"
                        onClick={returnToLiveAntenna}
                        style={{
                          width: "100%",
                          minHeight: "3.1rem",
                          padding: "0.75rem 1rem",
                          borderRadius: "14px",
                          border: "1px solid #0d9488",
                          background:
                            "linear-gradient(180deg, #14b8a6 0%, #0d9488 100%)",
                          color: "#fff",
                          fontWeight: 800,
                          fontSize: "0.95rem",
                          cursor: "pointer",
                          boxShadow: "0 14px 28px rgba(13, 148, 136, 0.18)",
                        }}
                      >
                        Retour au direct
                      </button>
                    ) : null}
                    <div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "1.05rem",
                          fontWeight: 800,
                          color: "#111827",
                          lineHeight: 1.3,
                        }}
                      >
                        {selectedTitle}
                      </p>
                      <p
                        style={{
                          margin: "0.35rem 0 0 0",
                          fontSize: "0.78rem",
                          color: "#64748b",
                        }}
                      >
                        {selectedTypeLabel} · {selectedStatusLabel} ·{" "}
                        {selectedPoll?.voteCount ?? 0} vote
                        {(selectedPoll?.voteCount ?? 0) !== 1 ? "s" : ""}
                      </p>
                      {selectedConsultOptions.length > 0 ? (
                        <RegieOptionStatsList
                          options={selectedConsultOptions}
                          keyPrefix="consult-stat"
                        />
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      marginTop: "0.95rem",
                      padding: desktop ? "1.15rem 1.25rem" : "1rem",
                      borderRadius: "20px",
                      border: "1px solid rgba(15, 23, 42, 0.08)",
                      background:
                        "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,250,252,0.96) 100%)",
                      boxShadow: "0 18px 40px rgba(15, 23, 42, 0.05)",
                      display: "grid",
                      gap: "1rem",
                      minWidth: 0,
                    }}
                  >
                    <div style={{ display: "grid", gap: "0.35rem" }}>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          color: "#64748b",
                          letterSpacing: "0.02em",
                        }}
                      >
                        {questionProgressSummary}
                        {activePoll
                          ? ` · ${getRegiePollTypeLabel(activePoll)}`
                          : ""}
                        {" · "}
                        {pilotageStepLabel}
                      </p>
                      <h4
                        style={{
                          margin: 0,
                          fontSize: desktop ? "1.35rem" : "1.12rem",
                          fontWeight: 800,
                          color: "#0f172a",
                          letterSpacing: "-0.02em",
                          lineHeight: 1.25,
                          overflowWrap: "anywhere",
                        }}
                      >
                        {activeQuestionTitle}
                      </h4>
                      {activeQuizBonneReponseLabel ? (
                        <p
                          style={{
                            margin: 0,
                            fontSize: "0.88rem",
                            fontWeight: 800,
                            color: "#166534",
                          }}
                        >
                          Bonne réponse : {activeQuizBonneReponseLabel}
                        </p>
                      ) : null}
                      {activeQuizCorrectnessSummary ? (
                        <p
                          style={{
                            margin: 0,
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            color: "#475569",
                          }}
                        >
                          Participants — bonnes :{" "}
                          {activeQuizCorrectnessSummary.correct} · mauvaises :{" "}
                          {activeQuizCorrectnessSummary.incorrect}
                        </p>
                      ) : null}
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.92rem",
                          fontWeight: 700,
                          color: "#334155",
                        }}
                      >
                        {activePoll
                          ? `${activeParticipationCount} ${activeParticipationUnit}`
                          : "Aucune question à l’antenne"}
                      </p>
                      {activePilotageStatsOptions.length > 0 ? (
                        <RegieOptionStatsList
                          options={activePilotageStatsOptions}
                          keyPrefix="pilotage-stat"
                        />
                      ) : null}
                      {pendingAutoRevealRegie &&
                      autoRevealCountdownSecRegie != null ? (
                        <p
                          style={{
                            margin: "0.15rem 0 0 0",
                            fontSize: desktop ? "1.05rem" : "0.95rem",
                            fontWeight: 800,
                            color: "#0f766e",
                            letterSpacing: "-0.01em",
                            fontVariantNumeric: "tabular-nums",
                          }}
                          aria-live="polite"
                        >
                          VOTE TERMINÉ —{" "}
                          {formatAutoRevealCountdownLabel(
                            autoRevealCountdownSecRegie,
                          )}
                        </p>
                      ) : null}
                    </div>

                    {primaryLiveActionLabel ? (
                      <button
                        type="button"
                        disabled={!primaryActionEnabled}
                        onClick={() => void runPrimaryLiveAction()}
                        title={
                          liveFlowPrimaryTitle ||
                          (primaryLiveAction === "show-results"
                            ? pendingAutoRevealRegie
                              ? "Interrompt le décompte et affiche les résultats partout maintenant."
                              : isQuizPoll(activePoll)
                                ? "Affiche les résultats finaux. Si le vote est fermé, révèle aussi la bonne réponse."
                                : "Affiche les résultats finaux à la salle et à l’écran."
                            : primaryLiveAction === "next"
                              ? "Prépare la question suivante sans ouvrir le vote."
                              : primaryLiveAction === "draw"
                                ? "Ouvre le tirage au sort pour cette question concours."
                                : undefined)
                        }
                        style={{
                          width: "100%",
                          maxWidth: desktop ? "28rem" : "100%",
                          margin: "0.15rem auto 0",
                          minHeight: "3.4rem",
                          padding: "0.85rem 1.25rem",
                          borderRadius: "16px",
                          border:
                            primaryLiveAction === "close"
                              ? "1px solid #e11d48"
                              : primaryLiveAction === "finish"
                                ? "1px solid #be123c"
                                : primaryLiveAction === "open"
                                  ? "1px solid #059669"
                                  : "1px solid #0d9488",
                          background: !primaryActionEnabled
                            ? "#f1f5f9"
                            : primaryLiveAction === "close"
                              ? "linear-gradient(180deg, #fb7185 0%, #e11d48 100%)"
                              : primaryLiveAction === "finish"
                                ? "linear-gradient(180deg, #fb7185 0%, #be123c 100%)"
                                : primaryLiveAction === "open"
                                  ? "linear-gradient(180deg, #34d399 0%, #059669 100%)"
                                  : "linear-gradient(180deg, #2dd4bf 0%, #0d9488 100%)",
                          color: primaryActionEnabled ? "#fff" : "#94a3b8",
                          fontWeight: 800,
                          fontSize: desktop ? "1.05rem" : "0.95rem",
                          letterSpacing: "0.01em",
                          cursor: primaryActionEnabled ? "pointer" : "not-allowed",
                          boxShadow: primaryActionEnabled
                            ? "0 16px 32px rgba(13, 148, 136, 0.18)"
                            : "none",
                          opacity: primaryActionEnabled ? 1 : 0.65,
                        }}
                      >
                        {primaryLiveActionLabel}
                      </button>
                    ) : (
                      <p
                        style={{
                          margin: 0,
                          textAlign: "center",
                          fontSize: "0.88rem",
                          color: "#64748b",
                          fontWeight: 600,
                        }}
                      >
                        {eventFinished
                          ? "Événement terminé — plus d’action live."
                          : "Aucune action disponible."}
                      </p>
                    )}

                    <div
                      id="regie-chrono-panel"
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: "0.45rem 0.75rem",
                        paddingTop: "0.15rem",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          color: "#64748b",
                        }}
                        title={regieToolGlossary.chrono.body}
                      >
                        Chrono
                      </span>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          letterSpacing: "0.04em",
                          textTransform: "uppercase",
                          color: chronoEnabled ? "#0f766e" : "#94a3b8",
                        }}
                      >
                        {chronoEnabledLabel}
                      </span>
                      <span
                        style={{
                          fontFamily: "ui-monospace, monospace",
                          fontVariantNumeric: "tabular-nums",
                          fontWeight: 800,
                          fontSize: "1.05rem",
                          color: chronoEnabled ? "#0f172a" : "#94a3b8",
                          letterSpacing: "-0.02em",
                          opacity: chronoEnabled ? 1 : 0.7,
                        }}
                      >
                        {chronoEtatLiveTexte}
                      </span>
                      {chronoControls.activer ? (
                        <button
                          type="button"
                          disabled={busy || presetChronoSec < 1}
                          onClick={() => {
                            if (presetChronoSec < 1) {
                              setActionError("Indique au moins 1 seconde.");
                              return;
                            }
                            if (presetChronoSec > QUESTION_TIMER_MAX_SEC) {
                              setActionError(
                                `Durée max. ${Math.floor(QUESTION_TIMER_MAX_SEC / 86400)} jours (réglage API).`,
                              );
                              return;
                            }
                            void activateQuestionTimer(presetChronoSec);
                          }}
                          style={{
                            ...btnGhost,
                            minHeight: "1.9rem",
                            padding: "0.2rem 0.55rem",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            borderColor: "rgba(13, 148, 136, 0.35)",
                            background: "rgba(13, 148, 136, 0.08)",
                            color: "#0f766e",
                          }}
                          title="Active le chrono avec la durée réglée, sans le démarrer."
                        >
                          Activer
                        </button>
                      ) : null}
                      {chronoControls.demarrer ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const total =
                              typeof tm?.totalSec === "number" && tm.totalSec > 0
                                ? tm.totalSec
                                : presetChronoSec;
                            if (total < 1) {
                              setActionError("Indique au moins 1 seconde.");
                              return;
                            }
                            void postQuestionTimer({
                              action: "start",
                              totalSec: total,
                            });
                          }}
                          style={{
                            ...btnGhost,
                            minHeight: "1.9rem",
                            padding: "0.2rem 0.55rem",
                            fontSize: "0.72rem",
                            fontWeight: 800,
                            borderColor: "rgba(13, 148, 136, 0.45)",
                            background:
                              "linear-gradient(180deg, #14b8a6 0%, #0d9488 100%)",
                            color: "#fff",
                          }}
                          title="Démarre le compte à rebours sur le chrono serveur."
                        >
                          Démarrer
                        </button>
                      ) : null}
                      {chronoControls.reprendre ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void postQuestionTimer({ action: "start" })
                          }
                          style={{
                            ...btnGhost,
                            minHeight: "1.9rem",
                            padding: "0.2rem 0.55rem",
                            fontSize: "0.72rem",
                            fontWeight: 800,
                            borderColor: "rgba(13, 148, 136, 0.45)",
                            background:
                              "linear-gradient(180deg, #14b8a6 0%, #0d9488 100%)",
                            color: "#fff",
                          }}
                          title="Reprend le compte à rebours en pause."
                        >
                          Reprendre
                        </button>
                      ) : null}
                      {chronoControls.pause ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void postQuestionTimer({ action: "pause" })
                          }
                          style={{
                            ...btnGhost,
                            minHeight: "1.9rem",
                            padding: "0.2rem 0.55rem",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                          }}
                          title="Mettre le chrono en pause"
                        >
                          Pause
                        </button>
                      ) : null}
                      {chronoControls.desactiver ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void postQuestionTimer({ action: "reset" })
                          }
                          style={{
                            ...btnGhost,
                            minHeight: "1.9rem",
                            padding: "0.2rem 0.55rem",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            borderColor: "rgba(148, 163, 184, 0.45)",
                            color: "#475569",
                          }}
                          title="Désactive le chrono (aucune durée armée côté serveur)."
                        >
                          Désactiver
                        </button>
                      ) : null}
                      {chronoControls.regler ? (
                        <button
                          type="button"
                          onClick={() => setChronoReglerOpen((v) => !v)}
                          style={{
                            ...btnGhost,
                            minHeight: "1.9rem",
                            padding: "0.2rem 0.55rem",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            borderColor: "rgba(15, 23, 42, 0.12)",
                          }}
                        >
                          {chronoReglerOpen ? "Masquer" : "Régler"}
                        </button>
                      ) : null}
                    </div>
                    {chronoReglerOpen ? (
                      <div
                        style={{
                          padding: "0.75rem",
                          borderRadius: "14px",
                          border: "1px solid rgba(196, 181, 253, 0.35)",
                          background: "rgba(250, 245, 255, 0.55)",
                        }}
                      >
                        {chronoProjectionInner}
                      </div>
                    ) : null}

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.45rem 0.85rem",
                        alignItems: "center",
                      }}
                    >
                      <button
                        type="button"
                        disabled={!skipQuestionState.canSkip}
                        onClick={() => void handleSkipQuestion()}
                        title={
                          skipQuestionState.blockedReason ||
                          (skipQuestionState.isLastQuestion
                            ? "Dernière question : propose de terminer l’événement"
                            : "Passe à la question suivante sans publier les résultats")
                        }
                        style={{
                          background: "transparent",
                          border: "none",
                          padding: 0,
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          color: skipQuestionState.canSkip
                            ? "#0f766e"
                            : "#94a3b8",
                          cursor: skipQuestionState.canSkip
                            ? "pointer"
                            : "not-allowed",
                          textDecoration: "underline",
                          textUnderlineOffset: "3px",
                        }}
                      >
                        {skipQuestionState.buttonLabel}
                      </button>
                      {primaryLiveAction !== "finish" ? (
                        <button
                          type="button"
                          disabled={busy || eventFinished || !allowedLiveActions.finish}
                          title={REGIE_FINISH_EVENT_TITLE}
                          onClick={() => setFinishModalOpen(true)}
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            color:
                              busy || eventFinished ? "#94a3b8" : "#be123c",
                            cursor:
                              busy || eventFinished ? "not-allowed" : "pointer",
                            textDecoration: "underline",
                            textUnderlineOffset: "3px",
                          }}
                        >
                          Terminer l’événement
                        </button>
                      ) : null}
                    </div>

                    <details
                      style={{
                        borderTop: "1px solid rgba(15, 23, 42, 0.06)",
                        paddingTop: "0.75rem",
                      }}
                    >
                      <summary
                        style={{
                          cursor: "pointer",
                          fontWeight: 800,
                          fontSize: "0.82rem",
                          color: "#0f172a",
                          listStyle: "none",
                        }}
                      >
                        Options avancées
                      </summary>
                      <div
                        style={{
                          marginTop: "0.75rem",
                          display: "grid",
                          gap: "0.75rem",
                        }}
                      >
                        {shouldScheduleAutoRevealForPoll({
                          pollType: activePoll?.type,
                          leadEnabled: activePoll?.leadEnabled,
                        }) ? (
                          <RegieAutoRevealCard
                            embedded
                            embeddedDividerAbove={false}
                            eventId={eventId}
                            autoReveal={Boolean(eventData?.autoReveal)}
                            autoRevealDelaySec={
                              eventData?.autoRevealDelaySec ?? 5
                            }
                            onSaved={() => fetchEvent({ silent: true })}
                          />
                        ) : null}
                        {canOpenVote &&
                        openVoteButtonCopy.isReopenWithoutWipe ? (
                          <button
                            type="button"
                            disabled={!canOpenVote}
                            title={openVoteButtonCopy.title}
                            onClick={async () => {
                              if (!activePollIdJs || !canOpenVote) return;
                              await postAction(
                                `/polls/${activePollIdJs}/open`,
                                "Vote ouvert",
                              );
                            }}
                            style={{
                              ...btnGhost,
                              width: "100%",
                              minHeight: "2.4rem",
                              fontWeight: 700,
                              fontSize: "0.8rem",
                            }}
                          >
                            {openVoteButtonCopy.label}
                          </button>
                        ) : null}
                        {inTestMode ? (
                          <div>
                            <button
                              type="button"
                              disabled={!canReplaySelected || busy}
                              onClick={() => void handleReplaySelectedTestPoll()}
                              title={
                                canReplaySelected
                                  ? "Efface les données TEST de cette question puis la remet en attente d’ouverture."
                                  : getReplayTestPollBlockedLabel(
                                      selectedReplayGate.reason,
                                    )
                              }
                              style={{
                                width: "100%",
                                minHeight: "2.4rem",
                                padding: "0.5rem 0.75rem",
                                fontSize: "0.8rem",
                                fontWeight: 800,
                                borderRadius: "12px",
                                border: canReplaySelected
                                  ? "1px solid #f59e0b"
                                  : "1px solid #e2e8f0",
                                background: canReplaySelected
                                  ? "linear-gradient(180deg, #fef3c7 0%, #fde68a 100%)"
                                  : "#f8fafc",
                                color: canReplaySelected ? "#92400e" : "#94a3b8",
                                cursor:
                                  !canReplaySelected || busy
                                    ? "not-allowed"
                                    : "pointer",
                                opacity: !canReplaySelected || busy ? 0.6 : 1,
                              }}
                            >
                              Rejouer la question
                            </button>
                            <p
                              style={{
                                margin: "0.35rem 0 0 0",
                                fontSize: "0.68rem",
                                color: "#a16207",
                                lineHeight: 1.35,
                              }}
                            >
                              MODE TEST — confirmation avant suppression des
                              données de cette question.
                            </p>
                          </div>
                        ) : null}
                        <p
                          style={{
                            margin: 0,
                            fontSize: "0.72rem",
                            color: "#64748b",
                            lineHeight: 1.4,
                          }}
                        >
                          Antenne :{" "}
                          <strong style={{ color: "#111827" }}>
                            {antennaStatusLabel}
                          </strong>
                          {" · "}
                          Vote :{" "}
                          <strong style={{ color: "#111827" }}>
                            {voteLabel}
                          </strong>
                        </p>
                      </div>
                    </details>
                  </div>
                )}

              </section>

              {desktop && liveAnswersOpen ? (
                <section
                  style={{
                    ...CARD,
                    border: "1px solid #dbeafe",
                    background: "#f8fbff",
                    padding: "0.7rem 0.75rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      marginBottom: "0.55rem",
                    }}
                  >
                    <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 800, color: "#0f172a" }}>
                      Réponses en direct
                    </p>
                    <span style={{ fontSize: "0.68rem", color: "#64748b", fontWeight: 700 }}>
                      Mise à jour live
                    </span>
                  </div>
                  {liveResponsesOptions.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
                      Aucune réponse à afficher pour le moment.
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "0.4rem" }}>
                      {liveResponsesOptions.map((opt) => (
                        <div key={opt.id} style={{ display: "grid", gap: "0.2rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                            <span style={{ flex: 1, fontSize: "0.78rem", fontWeight: 700, color: "#0f172a" }}>
                              {opt.label}
                              {opt.showBonneReponse ? (
                                <span
                                  style={{
                                    marginLeft: "0.4rem",
                                    fontSize: "0.66rem",
                                    fontWeight: 800,
                                    color: "#166534",
                                    background: "#dcfce7",
                                    borderRadius: "999px",
                                    padding: "0.1rem 0.4rem",
                                  }}
                                >
                                  Bonne réponse
                                </span>
                              ) : null}
                              {opt.showMauvaiseReponse ? (
                                <span
                                  style={{
                                    marginLeft: "0.4rem",
                                    fontSize: "0.66rem",
                                    fontWeight: 800,
                                    color: "#9f1239",
                                    background: "#ffe4e6",
                                    borderRadius: "999px",
                                    padding: "0.1rem 0.4rem",
                                  }}
                                >
                                  Mauvaise
                                </span>
                              ) : null}
                            </span>
                            <span style={{ fontSize: "0.74rem", fontWeight: 800, color: "#334155" }}>
                              {opt.voteCount} · {Number(opt.pct).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%
                            </span>
                          </div>
                          <div style={{ height: "7px", borderRadius: "999px", background: "#dbeafe", overflow: "hidden" }}>
                            <div
                              style={{
                                width: `${Math.max(0, Math.min(100, opt.pct))}%`,
                                height: "100%",
                                borderRadius: "999px",
                                background: opt.showBonneReponse ? "#16a34a" : "#2563eb",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ) : null}

              {isScreenBlack ? (
                <div
                  style={{
                    border: "1px solid #334155",
                    background: "#111827",
                    borderRadius: "12px",
                    padding: "0.6rem 0.7rem",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.55rem",
                  }}
                >
                  <span style={{ color: "#e2e8f0", fontSize: "0.8rem", fontWeight: 800 }}>
                    Écran noir actif
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      sendScreenAction("WAITING", null);
                      setToastNotif("Sortie de l’écran noir");
                      window.setTimeout(() => setToastNotif(null), 2200);
                    }}
                    style={{
                      ...btnGhost,
                      minHeight: "2.1rem",
                      padding: "0.38rem 0.7rem",
                      borderColor: "#93c5fd",
                      background: "#eff6ff",
                      color: "#1e3a8a",
                      fontWeight: 800,
                      fontSize: "0.76rem",
                    }}
                  >
                    Quitter l’écran noir
                  </button>
                </div>
              ) : null}

              {desktop && previewJoinOpen && eventData.slug ? (
                <div
                  style={{
                    marginTop: "0.35rem",
                    paddingTop: "1rem",
                    borderTop: liveBandDivider,
                  }}
                >
                  <RegiePublicPreviewPanel
                    key={eventData.slug}
                    slug={eventData.slug}
                    eventId={eventId}
                    newLeadCount={newLeadCount}
                    layout="below"
                    fused
                    onHide={() => persistPreviewJoinOpen(false)}
                  />
                </div>
              ) : null}
            </div>

            {!desktop && liveAnswersOpen ? (
              <>
                <div
                  onClick={() => setLiveAnswersOpen(false)}
                  style={{
                    position: "fixed",
                    inset: 0,
                    background: "rgba(15,23,42,0.35)",
                    zIndex: 1400,
                  }}
                />
                <aside
                  style={{
                    position: "fixed",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    maxHeight: "56vh",
                    overflowY: "auto",
                    background: "#fff",
                    borderTopLeftRadius: "14px",
                    borderTopRightRadius: "14px",
                    border: "1px solid #dbeafe",
                    boxShadow: "0 -8px 28px rgba(15,23,42,0.2)",
                    padding: "0.85rem 0.85rem 1rem",
                    zIndex: 1450,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", marginBottom: "0.55rem" }}>
                    <p style={{ margin: 0, fontSize: "0.84rem", fontWeight: 800, color: "#0f172a" }}>
                      Réponses en direct
                    </p>
                    <button
                      type="button"
                      onClick={() => setLiveAnswersOpen(false)}
                      style={{
                        ...btnGhost,
                        minHeight: "34px",
                        padding: "0.28rem 0.58rem",
                        fontSize: "0.74rem",
                      }}
                    >
                      Fermer
                    </button>
                  </div>
                  {liveResponsesOptions.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
                      Aucune réponse à afficher pour le moment.
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "0.45rem" }}>
                      {liveResponsesOptions.map((opt) => (
                        <div key={`mobile-${opt.id}`} style={{ display: "grid", gap: "0.22rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                            <span style={{ flex: 1, fontSize: "0.78rem", fontWeight: 700, color: "#0f172a" }}>
                              {opt.label}
                              {opt.showBonneReponse ? (
                                <span
                                  style={{
                                    marginLeft: "0.35rem",
                                    fontSize: "0.64rem",
                                    fontWeight: 800,
                                    color: "#166534",
                                    background: "#dcfce7",
                                    borderRadius: "999px",
                                    padding: "0.08rem 0.35rem",
                                  }}
                                >
                                  Bonne réponse
                                </span>
                              ) : null}
                              {opt.showMauvaiseReponse ? (
                                <span
                                  style={{
                                    marginLeft: "0.35rem",
                                    fontSize: "0.64rem",
                                    fontWeight: 800,
                                    color: "#9f1239",
                                    background: "#ffe4e6",
                                    borderRadius: "999px",
                                    padding: "0.08rem 0.35rem",
                                  }}
                                >
                                  Mauvaise
                                </span>
                              ) : null}
                            </span>
                            <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "#334155" }}>
                              {opt.voteCount} · {Number(opt.pct).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}%
                            </span>
                          </div>
                          <div style={{ height: "7px", borderRadius: "999px", background: "#dbeafe", overflow: "hidden" }}>
                            <div
                              style={{
                                width: `${Math.max(0, Math.min(100, opt.pct))}%`,
                                height: "100%",
                                borderRadius: "999px",
                                background: opt.showBonneReponse ? "#16a34a" : "#2563eb",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </aside>
              </>
            ) : null}

          {String(activePoll?.type || "").toUpperCase() === "CONTEST_ENTRY" ? (
            <section
              id="regie-concours-card"
              style={{
                ...CARD,
                marginTop: "0.9rem",
                padding: "0.9rem 1rem",
                border: "1px solid #ddd6fe",
                background: "linear-gradient(160deg, #faf5ff 0%, #ffffff 100%)",
              }}
            >
              <p
                style={{
                  margin: "0 0 0.35rem 0",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  color: "#6b7280",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                }}
              >
                Concours
              </p>
              <p
                style={{
                  margin: 0,
                  fontSize: desktop ? "1rem" : "0.92rem",
                  fontWeight: 800,
                  color: "#111827",
                }}
              >
                Lot à gagner :{" "}
                <span
                  style={{
                    color: "#5b21b6",
                    fontWeight: 800,
                    overflowWrap: "anywhere",
                  }}
                >
                  {String(activePoll?.contestPrize || "").trim() || "Lot à gagner non précisé"}
                </span>
              </p>
              <p
                style={{
                  margin: "0.35rem 0 0 0",
                  fontSize: desktop ? "1rem" : "0.92rem",
                  fontWeight: 800,
                  color: "#111827",
                }}
              >
                Participants éligibles :{" "}
                {contestEligibleLoading ? "…" : contestEligibleCount}
              </p>
              <p
                style={{
                  margin: "0.35rem 0 0 0",
                  fontSize: "0.86rem",
                  color: "#374151",
                  fontWeight: 700,
                }}
              >
                Gagnants tirés : {activeContestTotalWinners} / {activeContestWinnerQuota}
              </p>
              <p
                style={{
                  margin: "0.35rem 0 0 0",
                  fontSize: "0.8rem",
                  color: "#64748b",
                }}
              >
                Ont répondu "Oui" et complété le formulaire.
              </p>
              {contestEligibleError ? (
                <p
                  style={{
                    margin: "0.35rem 0 0 0",
                    fontSize: "0.74rem",
                    color: "#b91c1c",
                  }}
                >
                  {contestEligibleError}
                </p>
              ) : null}
              {primaryLiveAction === "draw" ? (
                <p
                  style={{
                    margin: "0.55rem 0 0 0",
                    fontSize: "0.76rem",
                    color: "#6d28d9",
                    fontWeight: 700,
                  }}
                >
                  Utilisez le bouton principal « Tirer au sort » ci-dessus.
                </p>
              ) : (
                <button
                  type="button"
                  disabled={
                    busy ||
                    contestEligibleLoading ||
                    contestEligibleCount <= 0 ||
                    !!contestEligibleError ||
                    contestQuotaReached ||
                    voteStateUi === "open" ||
                    selectedIsConsultOnly
                  }
                  onClick={() => setContestDrawModalOpen(true)}
                  title={
                    voteStateUi === "open"
                      ? "Fermez d’abord les participations avant de tirer au sort."
                      : undefined
                  }
                  style={{
                    marginTop: "0.6rem",
                    padding: "0.45rem 0.8rem",
                    borderRadius: "9px",
                    border: "1px solid #7c3aed",
                    background:
                      busy ||
                      contestEligibleLoading ||
                      contestEligibleCount <= 0 ||
                      !!contestEligibleError ||
                      contestQuotaReached ||
                      voteStateUi === "open" ||
                      selectedIsConsultOnly
                        ? "#f8fafc"
                        : "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
                    color:
                      busy ||
                      contestEligibleLoading ||
                      contestEligibleCount <= 0 ||
                      !!contestEligibleError ||
                      contestQuotaReached ||
                      voteStateUi === "open" ||
                      selectedIsConsultOnly
                        ? "#94a3b8"
                        : "#fff",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    cursor:
                      busy ||
                      contestEligibleLoading ||
                      contestEligibleCount <= 0 ||
                      !!contestEligibleError ||
                      contestQuotaReached ||
                      voteStateUi === "open" ||
                      selectedIsConsultOnly
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  Tirer au sort
                </button>
              )}
              <button
                type="button"
                disabled={busy || !canReplaceContestWinner || selectedIsConsultOnly}
                onClick={() => {
                  const firstActive = activeContestWinnersOnly[0];
                  setContestReplaceWinnerId(
                    firstActive ? String(firstActive.id || "") : "",
                  );
                  setContestReplaceModalOpen(true);
                }}
                style={{
                  marginTop: "0.45rem",
                  marginLeft: primaryLiveAction === "draw" ? 0 : "0.45rem",
                  padding: "0.45rem 0.8rem",
                  borderRadius: "9px",
                  border: "1px solid #c4b5fd",
                  background:
                    busy || !canReplaceContestWinner || selectedIsConsultOnly
                      ? "#f8fafc"
                      : "#fff",
                  color:
                    busy || !canReplaceContestWinner || selectedIsConsultOnly
                      ? "#94a3b8"
                      : "#5b21b6",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor:
                    busy || !canReplaceContestWinner || selectedIsConsultOnly
                      ? "not-allowed"
                      : "pointer",
                }}
              >
                Remplacer un gagnant
              </button>
              {contestQuotaReached ? (
                <p
                  style={{
                    margin: "0.45rem 0 0 0",
                    fontSize: "0.78rem",
                    color: "#6b7280",
                  }}
                >
                  Tous les gagnants ont déjà été tirés.
                </p>
              ) : null}
              {contestDrawResult &&
              String(contestDrawResult.pollId || "") ===
                String(activePoll?.id || "") ? (
                <div
                  style={{
                    marginTop: "0.65rem",
                    padding: "0.6rem 0.7rem",
                    borderRadius: "10px",
                    border: "1px solid #d8b4fe",
                    background: "#faf5ff",
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      color: "#6d28d9",
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                    }}
                  >
                    Gagnant tiré
                  </p>
                  <p
                    style={{
                      margin: "0.25rem 0 0 0",
                      fontSize: "0.9rem",
                      fontWeight: 800,
                      color: "#111827",
                    }}
                  >
                    {formatWinnerFullName(contestDrawResult.winner)}
                  </p>
                  <p
                    style={{
                      margin: "0.2rem 0 0 0",
                      fontSize: "0.8rem",
                      color: "#4b5563",
                    }}
                  >
                    {formatWinnerRegieContact(contestDrawResult.winner) ||
                      "Coordonnées indisponibles"}
                  </p>
                </div>
              ) : null}
              <div
                style={{
                  marginTop: "0.7rem",
                  paddingTop: "0.65rem",
                  borderTop: "1px dashed #ddd6fe",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.78rem",
                    fontWeight: 800,
                    color: "#374151",
                  }}
                >
                  Gagnants déjà tirés
                </p>
                {contestWinnersLoading ? (
                  <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.78rem", color: "#6b7280" }}>
                    Chargement...
                  </p>
                ) : contestWinners.length < 1 ? (
                  <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.78rem", color: "#6b7280" }}>
                    Aucun gagnant tiré pour le moment.
                  </p>
                ) : (
                  <ol
                    style={{
                      margin: "0.45rem 0 0 0",
                      paddingLeft: "1.1rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.25rem",
                    }}
                  >
                    {contestWinners.map((winner, idx) => {
                      const status = normalizeContestWinnerStatus(winner.status);
                      const isReplaced = status === CONTEST_WINNER_STATUS_REPLACED;
                      return (
                      <li
                        key={`${winner.id || winner.drawId}-${idx}`}
                        style={{
                          fontSize: "0.8rem",
                          color: isReplaced ? "#6b7280" : "#374151",
                          lineHeight: 1.35,
                        }}
                      >
                        <span style={{ display: "block" }}>
                          {formatWinnerFullName(winner)}
                          {formatWinnerRegieContact(winner)
                            ? ` — ${formatWinnerRegieContact(winner)}`
                            : ""}
                        </span>
                        <span
                          style={{
                            marginLeft: "0.4rem",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                            letterSpacing: "0.04em",
                            textTransform: "uppercase",
                            color: isReplaced ? "#92400e" : "#166534",
                          }}
                        >
                          {isReplaced ? "Remplacé" : "Actif"}
                        </span>
                      </li>
                      );
                    })}
                  </ol>
                )}
                {contestWinnersError ? (
                  <p style={{ margin: "0.35rem 0 0 0", fontSize: "0.74rem", color: "#6b7280" }}>
                    Liste des gagnants temporairement indisponible.
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}

          {eventData.slug ? (
            <details
              style={{
                ...CARD,
                padding: desktop ? "0.95rem 1.1rem" : "0.85rem 1rem",
                border: "1px solid #e2e8f0",
                background:
                  "linear-gradient(180deg, rgba(248,250,252,0.96) 0%, #ffffff 100%)",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  fontWeight: 800,
                  fontSize: desktop ? "0.98rem" : "0.92rem",
                  color: "#0f172a",
                  letterSpacing: "-0.01em",
                  listStyle: "none",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: "0.35rem 0.75rem",
                }}
              >
                <span>{REGIE_ZONE_PROJECTION_AVANCEE}</span>
                <span
                  data-testid="regie-projection-screens-count"
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: connectedScreensPresence.known
                      ? connectedScreensPresence.count &&
                        connectedScreensPresence.count > 0
                        ? "#14532d"
                        : "#64748b"
                      : "#92400e",
                    letterSpacing: "0",
                  }}
                >
                  {projectionAdvancedScreensLabel}
                </span>
              </summary>
              <p
                style={{
                  margin: "0.45rem 0 0.75rem 0",
                  fontSize: "0.78rem",
                  color: "#64748b",
                  lineHeight: 1.4,
                }}
              >
                Connexion des écrans, sync B et commandes de secours —
                hors parcours principal.
              </p>
              <BlocProjectionEcran
                slug={eventData.slug}
                activePollId={eventData.activePollId ?? null}
                liveState={liveState}
                displayState={projectionDisplayStateUi}
                busy={busy}
                postAction={postAction}
                sendScreenAction={sendScreenAction}
                screenMainConnected={screenMainConnected}
                screenBConnected={screenBConnected}
                screenBDisplayState={screenBDisplayState}
                screenBIndependent={screenBIndependent}
                onScreenBIndependentChange={handleScreenBIndependentChange}
                desktop={desktop}
                chronoSection={null}
                salleDisplayState={displayStateUi}
                voteState={voteStateUi}
                autoRotate={autoRotate}
                onAutoRotateChange={setAutoRotate}
                autoRotateAllowed={autoRotateAllowed}
                autoRotateQuestionSec={autoRotateQuestionSec}
                autoRotateResultsSec={autoRotateResultsSec}
                onAutoRotateQuestionSecChange={setAutoRotateQuestionSec}
                onAutoRotateResultsSecChange={setAutoRotateResultsSec}
                activePollType={activePoll?.type ?? null}
                activePollLeadEnabled={activePoll?.leadEnabled ?? null}
                rehearsalToken={
                  typeof eventData.rehearsalAccessToken === "string"
                    ? eventData.rehearsalAccessToken
                    : null
                }
              />
            </details>
          ) : null}
              </div>
            </div>
            ) : null}

          {!desktop && eventData.slug ? (
            <details
              style={{
                ...CARD,
                padding: "0.75rem 1rem",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  fontWeight: 800,
                  fontSize: "0.95rem",
                  color: "#0f172a",
                  listStyle: "none",
                }}
              >
                Partage & accès
              </summary>
              <div style={{ marginTop: "0.85rem" }}>
                <SidebarPartageDroit
                  slug={eventData.slug}
                  liveState={liveState}
                  stateLabel={stateLabel}
                  sceneBadge={sceneBadge}
                  showHeader={false}
                  noSticky
                  qrVariant="mobile"
                  isSelfService={isSelfServiceRegie}
                  rehearsalToken={
                    typeof eventData.rehearsalAccessToken === "string"
                      ? eventData.rehearsalAccessToken
                      : null
                  }
                  onQuickLandingPhoto={() => quickLandingPhotoInputRef.current?.click()}
                  landingPhotoUploading={landingPhotoUploading}
                  landingPhotoUploadLabel={landingPhotoUploadLabel}
                  landingPhotosCount={landingPhotosCount}
                  landingEnabled={Boolean(eventData?.landingEnabled)}
                  eventId={eventId}
                  onOverlayCopied={() => {
                    setToastNotif("Lien overlay copié");
                    window.setTimeout(() => setToastNotif(null), 3200);
                  }}
                />
              </div>
            </details>
          ) : null}
          </div>
          {desktop && eventData.slug ? (
            <div id="regie-overlay-panel">
              <SidebarPartageDroit
                slug={eventData.slug}
                liveState={liveState}
                stateLabel={stateLabel}
                sceneBadge={sceneBadge}
                isSelfService={isSelfServiceRegie}
                rehearsalToken={
                  typeof eventData.rehearsalAccessToken === "string"
                    ? eventData.rehearsalAccessToken
                    : null
                }
                onQuickLandingPhoto={() => quickLandingPhotoInputRef.current?.click()}
                landingPhotoUploading={landingPhotoUploading}
                landingPhotoUploadLabel={landingPhotoUploadLabel}
                landingPhotosCount={landingPhotosCount}
                landingEnabled={Boolean(eventData?.landingEnabled)}
                eventId={eventId}
                onOverlayCopied={() => {
                  setToastNotif("Lien overlay copié");
                  window.setTimeout(() => setToastNotif(null), 3200);
                }}
              />
            </div>
          ) : null}
          {!desktop && eventData.slug ? (
            <RegiePreviewJoinDrawerMobile
              open={mobileJoinPreviewOpen}
              onClose={() => setMobileJoinPreviewOpen(false)}
              slug={eventData.slug}
              eventId={eventId}
            />
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
