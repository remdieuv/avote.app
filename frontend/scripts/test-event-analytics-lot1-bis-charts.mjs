/**
 * Lot 1 bis — rendu React réel CountHistoryChart / ResultBarsChart
 * (esbuild + react-dom/server). Non-régression mini-site layout default.
 *
 * Exécution : node frontend/scripts/test-event-analytics-lot1-bis-charts.mjs
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const front = join(here, "..");
/** Bundle sous frontend/ pour résoudre react depuis node_modules (ESM). */
const dir = join(here, ".tmp-lot1bis-charts");
mkdirSync(dir, { recursive: true });
const entry = join(dir, "entry.jsx");
const out = join(dir, "bundle.mjs");

writeFileSync(
  entry,
  `
import React from "react";
import { renderToString } from "react-dom/server";
import {
  CountHistoryChart,
  ResultBarsChart,
} from ${JSON.stringify(join(front, "components/minisite/MiniSiteResultsCharts.jsx"))};

const points = [
  { bucketStart: "2026-05-01T10:00:00.000Z", voteCount: 2 },
  { bucketStart: "2026-05-01T10:05:00.000Z", voteCount: 0 },
  { bucketStart: "2026-05-01T10:10:00.000Z", voteCount: 3 },
];

const dash = renderToString(React.createElement(CountHistoryChart, {
  points, accent: "#7c3aed", granularity: "5m", mode: "period",
  layout: "dashboard", title: "Votes dashboard",
}));
const cum = renderToString(React.createElement(CountHistoryChart, {
  points, accent: "#7c3aed", granularity: "5m", mode: "cumulative",
  layout: "dashboard", title: "Votes cumulés",
}));
const mini = renderToString(React.createElement(CountHistoryChart, {
  points, accent: "#7c3aed", granularity: "5m", mode: "period",
  layout: "default", title: "Votes mini",
}));
const bars = renderToString(React.createElement(ResultBarsChart, {
  options: [
    { id: "a", label: "A", answers: 3, percent: 100 },
    { id: "b", label: "B", answers: 1, percent: 33.3 },
  ],
  accent: "#7c3aed", variant: "dashboard", percentMayExceed100: true,
  percentBaseLabel: "base = participants",
}));

if (!/class="ms-r-chart ms-r-chart--dashboard"/.test(dash)) throw new Error("dashboard class");
if (!dash.includes("height:300px")) throw new Error("fixed height 300");
if (!cum.includes("cumul")) throw new Error("cumulative");
if (/class="ms-r-chart ms-r-chart--dashboard"/.test(mini)) throw new Error("mini dashboard leak");
if (!/class="ms-r-bars ms-r-bars--dashboard"/.test(bars)) throw new Error("bars dashboard");
if (!bars.includes("base = participants")) throw new Error("percent label");
console.log("ok — charts SSR dashboard vs default + cumulé");
`,
);

const build = spawnSync(
  "npx",
  [
    "--yes",
    "esbuild@0.25.0",
    entry,
    "--bundle",
    "--platform=node",
    "--format=esm",
    `--outfile=${out}`,
    "--jsx=automatic",
    "--jsx-import-source=react",
    `--alias:@=${front}`,
    "--packages=external",
  ],
  { cwd: front, encoding: "utf8" },
);
if (build.status !== 0) {
  rmSync(dir, { recursive: true, force: true });
  console.error(build.stdout, build.stderr);
  process.exit(1);
}

const run = spawnSync(process.execPath, [out], {
  cwd: front,
  encoding: "utf8",
  env: { ...process.env },
});
rmSync(dir, { recursive: true, force: true });
if (run.status !== 0) {
  console.error(run.stdout, run.stderr);
  process.exit(1);
}
assert.match(run.stdout, /ok — charts SSR/);
console.log(run.stdout.trim());
console.log("All lot1-bis chart SSR tests passed.");
