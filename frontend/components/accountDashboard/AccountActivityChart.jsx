"use client";

import { useMemo, useState } from "react";
import { AccountChartExpandModal } from "@/components/accountDashboard/AccountChartExpandModal";
import { IconExpand } from "@/components/accountDashboard/AccountDashboardIcons";
import {
  ACCOUNT_DASHBOARD_ACCENT,
  formatActivityPeriodAxis,
  formatActivityPeriodTooltip,
  formatFrNumber,
} from "@/lib/accountDashboard";
import {
  buildIntegerYTicks,
  niceCeilDashboardCounts,
} from "@/lib/miniSiteHistoryGranularity";

const SERIES = Object.freeze([
  { id: "participants", label: "Participants", color: "#5b21b6", key: "participants" },
  { id: "votes", label: "Votes", color: "#7c3aed", key: "votes" },
  { id: "contacts", label: "Contacts", color: "#a78bfa", key: "contacts" },
]);

/**
 * Graphique d'évolution d'activité (dashboard compte + rapport partagé).
 * Principes alignés stats event (axes, tooltip, séries) sans modifier ces stats.
 */
export function AccountActivityChart({
  rows,
  granularity = "month",
  accent = ACCOUNT_DASHBOARD_ACCENT,
  expandable = true,
  compact = false,
}) {
  const [hidden, setHidden] = useState(() => new Set());
  const [hover, setHover] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const list = useMemo(
    () =>
      (Array.isArray(rows) ? rows : []).map((r) => ({
        period: String(r.period || r.month || ""),
        participants: Number(r.participants) || 0,
        votes: Number(r.votes) || 0,
        contacts: Number(r.contacts) || 0,
      })),
    [rows],
  );

  const visibleSeries = SERIES.filter((s) => !hidden.has(s.id));

  const yMaxRaw = Math.max(
    0,
    ...list.flatMap((r) => visibleSeries.map((s) => Number(r[s.key]) || 0)),
  );
  const yMax = niceCeilDashboardCounts(yMaxRaw);
  const yTicks = buildIntegerYTicks(yMax);

  const toggleSeries = (id) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        // Garder au moins une série visible.
        if (SERIES.length - next.size <= 1 && !next.has(id)) return prev;
        next.add(id);
      }
      return next;
    });
  };

  const chart = (
    <ActivitySvg
      list={list}
      granularity={granularity}
      visibleSeries={visibleSeries}
      yMax={yMax}
      yTicks={yTicks}
      hover={hover}
      setHover={setHover}
      tall={expanded || !compact}
    />
  );

  if (!list.length) {
    return <p className="av-dash-muted">Aucune activité sur la période.</p>;
  }

  return (
    <div className="av-dash-activity-wrap">
      <div className="av-dash-activity-toolbar">
        <div className="av-dash-legend" role="group" aria-label="Séries">
          {SERIES.map((s) => {
            const on = !hidden.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className={`av-dash-legend-btn${on ? " is-on" : ""}`}
                aria-pressed={on}
                onClick={() => toggleSeries(s.id)}
                title={on ? `Masquer ${s.label}` : `Afficher ${s.label}`}
              >
                <i style={{ background: on ? s.color : "#cbd5e1" }} />
                {s.label}
              </button>
            );
          })}
        </div>
        {expandable ? (
          <button
            type="button"
            className="av-dash-expand-btn"
            onClick={() => setExpanded(true)}
            aria-label="Agrandir le graphique"
            title="Agrandir"
          >
            <IconExpand />
          </button>
        ) : null}
      </div>
      {chart}
      <AccountChartExpandModal
        open={expanded}
        title="Évolution de l'activité"
        onClose={() => setExpanded(false)}
        accent={accent}
      >
        <div className="av-dash-legend" role="group" aria-label="Séries">
          {SERIES.map((s) => {
            const on = !hidden.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className={`av-dash-legend-btn${on ? " is-on" : ""}`}
                aria-pressed={on}
                onClick={() => toggleSeries(s.id)}
              >
                <i style={{ background: on ? s.color : "#cbd5e1" }} />
                {s.label}
              </button>
            );
          })}
        </div>
        <ActivitySvg
          list={list}
          granularity={granularity}
          visibleSeries={visibleSeries}
          yMax={yMax}
          yTicks={yTicks}
          hover={hover}
          setHover={setHover}
          tall
        />
      </AccountChartExpandModal>
    </div>
  );
}

function ActivitySvg({
  list,
  granularity,
  visibleSeries,
  yMax,
  yTicks,
  hover,
  setHover,
  tall,
}) {
  const n = list.length;
  const w = Math.max(320, Math.min(960, 64 + n * (n > 20 ? 28 : 42)));
  const h = tall ? 320 : 220;
  const pad = { t: 16, r: 16, b: 44, l: 42 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const xAt = (i) =>
    pad.l + (n <= 1 ? innerW / 2 : (i / Math.max(1, n - 1)) * innerW);
  const yAt = (v) =>
    pad.t + innerH - (Math.max(0, Math.min(Number(v) || 0, yMax)) / Math.max(1, yMax)) * innerH;

  const pickIdx = (clientX, el) => {
    if (!el || n === 0) return null;
    const rect = el.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * w;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < n; i += 1) {
      const d = Math.abs(xAt(i) - svgX);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  };

  const xTickStep = n <= 8 ? 1 : n <= 16 ? 2 : Math.ceil(n / 8);
  const active = hover != null ? list[hover] : null;
  const activePct = hover != null ? (xAt(hover) / w) * 100 : 50;
  const tipAlign = activePct <= 32 ? "start" : activePct >= 68 ? "end" : "center";

  return (
    <div
      className="av-dash-activity-frame"
      style={{ height: tall ? 320 : 220 }}
      onPointerMove={(e) => setHover(pickIdx(e.clientX, e.currentTarget))}
      onPointerDown={(e) => setHover(pickIdx(e.clientX, e.currentTarget))}
      onPointerLeave={() => setHover(null)}
      role="img"
      aria-label="Évolution participants, votes et contacts"
    >
      <svg viewBox={`0 0 ${w} ${h}`} className="av-dash-activity-svg" preserveAspectRatio="none">
        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={`y-${tick}`}>
              <line
                x1={pad.l}
                y1={y}
                x2={pad.l + innerW}
                y2={y}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <text
                x={pad.l - 8}
                y={y + 3.5}
                textAnchor="end"
                className="av-dash-tick"
              >
                {formatFrNumber(tick)}
              </text>
            </g>
          );
        })}
        <line
          x1={pad.l}
          y1={pad.t + innerH}
          x2={pad.l + innerW}
          y2={pad.t + innerH}
          stroke="#cbd5e1"
          strokeWidth="1.25"
        />
        <line
          x1={pad.l}
          y1={pad.t}
          x2={pad.l}
          y2={pad.t + innerH}
          stroke="#cbd5e1"
          strokeWidth="1.25"
        />
        {list.map((r, i) => {
          if (i % xTickStep !== 0 && i !== n - 1) return null;
          const x = xAt(i);
          return (
            <text
              key={`x-${r.period}`}
              x={x}
              y={h - 12}
              textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
              className="av-dash-tick av-dash-tick-x"
            >
              {formatActivityPeriodAxis(r.period, granularity)}
            </text>
          );
        })}
        {hover != null ? (
          <line
            x1={xAt(hover)}
            y1={pad.t}
            x2={xAt(hover)}
            y2={pad.t + innerH}
            stroke="#94a3b8"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        ) : null}
        {visibleSeries.map((s) => {
          const d = list
            .map((r, i) => {
              const x = xAt(i);
              const y = yAt(r[s.key]);
              return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <g key={s.id}>
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {list.map((r, i) => (
                <circle
                  key={`${s.id}-${r.period}`}
                  cx={xAt(i)}
                  cy={yAt(r[s.key])}
                  r={hover === i ? 5 : n === 1 ? 4.5 : 3}
                  fill={s.color}
                />
              ))}
            </g>
          );
        })}
      </svg>
      {active ? (
        <div className={`av-dash-tip av-dash-tip--${tipAlign}`} style={tipAlign === "center" ? { left: `${activePct}%` } : undefined}>
          <p className="av-dash-tip-date">
            {formatActivityPeriodTooltip(active.period, granularity)}
          </p>
          <ul>
            {visibleSeries.map((s) => (
              <li key={s.id}>
                <span className="av-dash-tip-swatch" style={{ background: s.color }} />
                <span>{s.label}</span>
                <strong>{formatFrNumber(active[s.key])}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
