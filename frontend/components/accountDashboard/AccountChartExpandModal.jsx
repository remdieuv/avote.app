"use client";

import { useEffect } from "react";
import { IconClose } from "@/components/accountDashboard/AccountDashboardIcons";

/**
 * Modale plein écran pour agrandir un graphique (dashboard + rapport partagé).
 * Corps en flex pour exploiter hauteur/largeur sans grands blancs.
 */
export function AccountChartExpandModal({
  open,
  title,
  onClose,
  children,
  accent = "#7c3aed",
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="av-dash-expand-root"
      role="dialog"
      aria-modal="true"
      aria-label={title || "Graphique agrandi"}
    >
      <button
        type="button"
        className="av-dash-expand-backdrop"
        aria-label="Fermer"
        onClick={onClose}
      />
      <div className="av-dash-expand-panel">
        <header className="av-dash-expand-header">
          <h2>{title}</h2>
          <button
            type="button"
            className="av-dash-expand-close"
            onClick={onClose}
            aria-label="Fermer"
          >
            <IconClose />
          </button>
        </header>
        <div className="av-dash-expand-body">{children}</div>
      </div>
      <style>{`
        .av-dash-expand-root {
          position: fixed; inset: 0; z-index: 80;
          display: grid; place-items: stretch;
        }
        .av-dash-expand-backdrop {
          position: absolute; inset: 0; border: 0; padding: 0;
          background: rgba(15, 23, 42, 0.55); cursor: pointer;
        }
        .av-dash-expand-panel {
          position: relative; z-index: 1; margin: 0; width: 100%; height: 100%;
          background: #fff; display: flex; flex-direction: column; min-height: 0;
          box-sizing: border-box;
        }
        @media (min-width: 900px) {
          .av-dash-expand-root { place-items: center; padding: 1rem; }
          .av-dash-expand-panel {
            width: min(1180px, 100%); height: min(920px, 100%);
            border-radius: 16px; overflow: hidden;
            box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
          }
        }
        .av-dash-expand-header {
          display: flex; align-items: center; justify-content: space-between;
          gap: 0.75rem; padding: 0.75rem 1rem; border-bottom: 1px solid #e9e0ff;
          flex: 0 0 auto;
        }
        .av-dash-expand-header h2 {
          margin: 0; font-size: 1rem; font-weight: 800; color: #1e1b4b;
        }
        .av-dash-expand-close {
          width: 40px; height: 40px; border-radius: 10px; border: 1px solid #e2e8f0;
          background: #fff; color: ${accent}; display: grid; place-items: center; cursor: pointer;
        }
        .av-dash-expand-body {
          flex: 1 1 auto; min-height: 0; overflow: hidden; padding: 0.75rem 1rem 1rem;
          display: flex; flex-direction: column;
        }
        .av-dash-expand-chart {
          flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 0.45rem;
        }
        .av-dash-expand-chart .av-dash-activity-frame {
          flex: 1 1 auto; min-height: 0;
        }
        .av-dash-expand-body .av-dash-types {
          flex: 1 1 auto; min-height: 0; overflow: auto;
          -webkit-overflow-scrolling: touch;
        }
      `}</style>
    </div>
  );
}
