"use client";

import { useMemo, useState } from "react";
import { stableShuffle } from "@/lib/ratingRanking";

const DEFAULT_INSTRUCTION =
  "Réorganisez les propositions, de votre préférence principale à la dernière. Utilisez les flèches ou le glisser-déposer.";

const moveButtonStyle = {
  minWidth: 44,
  minHeight: 44,
  borderRadius: 10,
  border: "1px solid #ddd6fe",
  background: "#faf5ff",
  color: "#5b21b6",
  fontWeight: 800,
  fontSize: "1rem",
  cursor: "pointer",
};

export function RankingBallot({
  pollId,
  options,
  sessionId,
  shuffle,
  disabled,
  preview = false,
  instruction = DEFAULT_INSTRUCTION,
  onConfirm,
}) {
  const initial = useMemo(() => {
    const ids = (Array.isArray(options) ? options : []).map((opt) => opt.id);
    if (!shuffle) return ids;
    return stableShuffle(ids, `${pollId}:${sessionId || "session"}`);
  }, [options, pollId, sessionId, shuffle]);
  const [order, setOrder] = useState(initial);
  const [dragId, setDragId] = useState(null);
  const byId = useMemo(() => {
    const map = new Map();
    for (const opt of options || []) map.set(opt.id, opt);
    return map;
  }, [options]);

  function move(index, delta) {
    const next = index + delta;
    if (next < 0 || next >= order.length) return;
    setOrder((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item);
      return copy;
    });
  }

  function dropOn(targetId) {
    if (!dragId || dragId === targetId) return;
    setOrder((prev) => {
      const copy = prev.filter((id) => id !== dragId);
      const at = copy.indexOf(targetId);
      copy.splice(at < 0 ? copy.length : at, 0, dragId);
      return copy;
    });
    setDragId(null);
  }

  return (
    <div>
      {instruction ? (
        <p style={{ margin: "0 0 0.65rem", fontSize: "0.86rem", color: "#475569" }}>
          {instruction}
        </p>
      ) : null}
      <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.45rem" }}>
        {order.map((id, index) => {
          const opt = byId.get(id);
          return (
            <li
              key={id}
              draggable={!disabled}
              onDragStart={() => setDragId(id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => dropOn(id)}
              style={{
                display: "grid",
                gridTemplateColumns: "2rem minmax(0, 1fr) auto",
                gap: "0.45rem",
                alignItems: "center",
                padding: "0.55rem 0.65rem",
                border: "1px solid #e9e0ff",
                borderRadius: 12,
                background: "#fff",
              }}
            >
              <strong>{index + 1}</strong>
              <span>{opt?.label || id}</span>
              <span style={{ display: "flex", gap: "0.35rem" }}>
                <button
                  type="button"
                  disabled={disabled || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Monter ${opt?.label || "la proposition"}`}
                  style={moveButtonStyle}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={disabled || index === order.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Descendre ${opt?.label || "la proposition"}`}
                  style={moveButtonStyle}
                >
                  ↓
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      {preview ? null : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onConfirm?.(order)}
          style={{
            marginTop: "0.85rem",
            width: "100%",
            minHeight: 44,
            border: 0,
            borderRadius: 10,
            background: "#7c3aed",
            color: "#fff",
            fontWeight: 800,
          }}
        >
          Confirmer mon classement
        </button>
      )}
    </div>
  );
}
