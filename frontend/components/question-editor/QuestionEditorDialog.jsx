"use client";

import { useEffect, useId, useRef } from "react";
import "./question-editor.css";

/**
 * Fenêtre modale régie : en-tête et actions fixes, contenu central défilant.
 * Le clic sur l’arrière-plan ne ferme pas la fenêtre.
 *
 * @param {{
 *   open: boolean;
 *   title: string;
 *   onClose: () => void;
 *   busy?: boolean;
 *   children: import("react").ReactNode;
 *   footer: import("react").ReactNode;
 *   className?: string;
 *   testId?: string;
 * }} props
 */
export function QuestionEditorDialog({
  open,
  title,
  onClose,
  busy = false,
  children,
  footer,
  className = "",
  testId,
}) {
  const titleId = useId();
  const dialogRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const previousFocusRef = useRef(/** @type {HTMLElement | null} */ (null));
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  onCloseRef.current = onClose;
  busyRef.current = busy;

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = dialogRef.current;
    const focusables = () =>
      node
        ? Array.from(
            node.querySelectorAll(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el instanceof HTMLElement)
        : [];
    const first = focusables()[0];
    first?.focus();

    function onKey(event) {
      if (event.key === "Escape" && !busyRef.current) {
        if (document.querySelector('[data-testid="question-options-bulk"]')) {
          return;
        }
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !node) return;
      const items = focusables();
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocusRef.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="qe-overlay" role="presentation">
      <div
        ref={dialogRef}
        className={className ? `qe-dialog ${className}` : "qe-dialog"}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
      >
        <header className="qe-dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="qe-dialog-close"
            onClick={onClose}
            disabled={busy}
            aria-label="Fermer"
          >
            ×
          </button>
        </header>
        <div className="qe-dialog-body">{children}</div>
        <footer className="qe-dialog-foot">{footer}</footer>
      </div>
    </div>
  );
}
