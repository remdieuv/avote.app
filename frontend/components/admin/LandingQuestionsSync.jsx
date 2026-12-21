"use client";

import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL } from "@/lib/config";
import {
  LANDING_QUESTIONS_SYNC_DEBOUNCE_MS,
  createLandingQuestionsDebounce,
} from "@/lib/landingQuestionsSync";

/**
 * Abonnement Socket.IO propre à la section Gestion des questions.
 * Une connexion, room événement, nettoyage à la sortie.
 *
 * @param {{
 *   eventId?: string | null;
 *   active?: boolean;
 *   onRemoteChange?: () => void;
 * }} props
 */
export function useLandingQuestionsSync({
  eventId = null,
  active = false,
  onRemoteChange,
}) {
  const [status, setStatus] = useState(
    /** @type {"idle"|"connected"|"reconnecting"|"offline"} */ ("idle"),
  );
  const onRemoteChangeRef = useRef(onRemoteChange);
  onRemoteChangeRef.current = onRemoteChange;

  useEffect(() => {
    if (!active || !eventId || typeof window === "undefined") {
      setStatus("idle");
      return undefined;
    }

    const socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
    const debounce = createLandingQuestionsDebounce(
      LANDING_QUESTIONS_SYNC_DEBOUNCE_MS,
      () => {
        onRemoteChangeRef.current?.();
      },
    );
    let joined = false;

    function joinAndRefresh() {
      socket.emit("join_event", eventId);
      joined = true;
      setStatus("connected");
      onRemoteChangeRef.current?.();
    }

    function onLive(payload) {
      const payloadEventId =
        payload && typeof payload === "object" && payload.eventId != null
          ? String(payload.eventId)
          : "";
      if (payloadEventId && payloadEventId !== String(eventId)) return;
      debounce.notify();
    }

    function onDisconnect() {
      setStatus("offline");
    }

    function onConnectError() {
      setStatus("reconnecting");
    }

    socket.on("connect", joinAndRefresh);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("event_live_updated", onLive);
    if (socket.connected) joinAndRefresh();

    return () => {
      debounce.cancel();
      if (joined) socket.emit("leave_event", eventId);
      socket.off("connect", joinAndRefresh);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("event_live_updated", onLive);
      socket.disconnect();
    };
  }, [active, eventId]);

  return status;
}
