"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { placeContextualHelp } from "@/lib/contextualHelp";
import "./contextual-help.css";

const OPEN_ATTR = "data-av-contextual-help-open";
let openCount = 0;

function markHelpOpen(delta) {
  if (typeof document === "undefined") return;
  openCount = Math.max(0, openCount + delta);
  if (openCount > 0) document.documentElement.setAttribute(OPEN_ATTR, "1");
  else document.documentElement.removeAttribute(OPEN_ATTR);
}

function isCoarsePointer() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(hover: none), (pointer: coarse)").matches;
}

/**
 * Aide contextuelle Info réutilisable. Survol (ordinateur), clic, clavier.
 * Le panneau est porté dans document.body pour échapper aux modales.
 *
 * @param {{ text: string; label: string }} props
 */
export function ContextualHelp({ text, label }) {
  const tipId = useId();
  const btnRef = useRef(/** @type {HTMLButtonElement | null} */ (null));
  const tipRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const hideTimer = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null));
  const pinnedRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  pinnedRef.current = pinned;

  const clearHide = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const close = useCallback(() => {
    clearHide();
    setPinned(false);
    setOpen(false);
  }, [clearHide]);

  const show = useCallback(
    (nextPinned) => {
      clearHide();
      setOpen(true);
      if (nextPinned) setPinned(true);
    },
    [clearHide],
  );

  const scheduleHide = useCallback(() => {
    if (pinnedRef.current) return;
    clearHide();
    hideTimer.current = setTimeout(() => {
      setOpen(false);
    }, 140);
  }, [clearHide]);

  useEffect(() => {
    setMounted(true);
    return () => clearHide();
  }, [clearHide]);

  useEffect(() => {
    if (!open) return undefined;
    markHelpOpen(1);
    return () => markHelpOpen(-1);
  }, [open]);

  const updatePosition = useCallback(() => {
    const btn = btnRef.current;
    const tip = tipRef.current;
    if (!btn || !tip) return;
    const next = placeContextualHelp({
      anchor: btn.getBoundingClientRect(),
      tip: { width: tip.offsetWidth, height: tip.offsetHeight },
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });
    setCoords(next);
  }, []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, text, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;

    function onKey(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
      btnRef.current?.focus();
    }

    function onPointer(event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (btnRef.current?.contains(target) || tipRef.current?.contains(target)) return;
      close();
    }

    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, [close, open]);

  if (!text) return null;

  const accessible = label ? `Aide : ${label}` : "Aide";

  return (
    <span className="av-help">
      <button
        ref={btnRef}
        type="button"
        className="av-help-btn"
        aria-label={accessible}
        aria-expanded={open}
        aria-controls={open ? tipId : undefined}
        data-testid="contextual-help"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (open && pinned) close();
          else show(true);
        }}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
        onMouseEnter={() => {
          if (isCoarsePointer()) return;
          show(false);
        }}
        onMouseLeave={scheduleHide}
        onFocus={() => {
          if (isCoarsePointer()) return;
          show(false);
        }}
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Node && tipRef.current?.contains(next)) return;
          if (!pinnedRef.current) close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            close();
          }
        }}
      >
        <svg
          className="av-help-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M12 16v-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M12 8h.01"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {mounted && open
        ? createPortal(
            <div
              ref={tipRef}
              id={tipId}
              role="tooltip"
              className="av-help-tip"
              style={{ top: coords.top, left: coords.left }}
              onMouseEnter={() => {
                if (isCoarsePointer()) return;
                show(false);
              }}
              onMouseLeave={scheduleHide}
            >
              {text}
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
