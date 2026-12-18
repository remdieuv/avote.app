import { NextResponse } from "next/server";
import { fetchUpstreamWithEaddrRetry } from "@/lib/backendProxyUpstream";

export const runtime = "nodejs";

/** En-têtes navigateur → Express (allowlist). Inclut user-agent (Lot 5 bis). */
export const BACKEND_PROXY_FORWARD_HEADERS = [
  "content-type",
  "authorization",
  "cookie",
  "accept",
  // CSRF compte (Lot 5) : le backend lit Origin/Referer sur mutations cookie.
  "origin",
  "referer",
  // Sessions compte (Lot 5 bis) : navigateur / OS / type d’appareil sans fingerprint.
  "user-agent",
  // Jeton répétition PUBLIC+TEST (Join / mini-site via proxy same-origin).
  "x-avote-reh",
  // Identification IP derrière le proxy (rate-limit vote / auth, trust proxy).
  "x-forwarded-for",
  "x-real-ip",
];

function backendOrigin() {
  const raw =
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:4000";
  return String(raw).replace(/\/$/, "");
}

/** Sur Vercel, 127.0.0.1 n’existe pas : il faut une API publique (BACKEND_URL). */
function vercelBackendMisconfigured(base) {
  if (process.env.VERCEL !== "1") return false;
  try {
    const u = new URL(
      base.startsWith("http://") || base.startsWith("https://")
        ? base
        : `https://${base}`,
    );
    const h = u.hostname;
    return h === "localhost" || h === "127.0.0.1";
  } catch {
    return false;
  }
}

/**
 * Unique proxy navigateur → API Express (cookies httpOnly, CORS évité).
 * Méthodes : GET/POST/PATCH/PUT/DELETE/OPTIONS — query, body, cookie, set-cookie.
 * Upstream : Connection: close + 1 retry max si EADDRINUSE (Windows loopback).
 */
async function proxy(request, { params }) {
  const resolved = await params;
  const segments = resolved?.path;
  const path = Array.isArray(segments)
    ? segments.join("/")
    : typeof segments === "string"
      ? segments
      : "";
  const base = backendOrigin();
  if (vercelBackendMisconfigured(base)) {
    return NextResponse.json(
      {
        error:
          "Configuration serveur : définissez BACKEND_URL (ou NEXT_PUBLIC_API_URL) sur Vercel avec l’URL HTTPS de votre API Express déployée (pas localhost).",
      },
      { status: 503 },
    );
  }
  const url = new URL(request.url);
  const target = `${base}/${path}${url.search}`;

  const forward = new Headers();
  const incoming = request.headers;
  // Liste exportable pour tests unitaires (pas un transit live navigateur→API).
  for (const name of BACKEND_PROXY_FORWARD_HEADERS) {
    const v = incoming.get(name);
    if (v) forward.set(name, v);
  }

  let body;
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    body = await request.arrayBuffer();
  }

  let upstream;
  try {
    upstream = await fetchUpstreamWithEaddrRetry(target, {
      method: request.method,
      headers: forward,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
    });
  } catch (e) {
    console.error("[api/backend proxy]", target, e);
    return NextResponse.json(
      {
        error:
          "API injoignable. Vérifiez que le backend tourne (port 4000) et BACKEND_URL / NEXT_PUBLIC_API_URL.",
      },
      { status: 502 },
    );
  }

  const out = new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
  });

  const skip = new Set([
    "content-encoding",
    "transfer-encoding",
    "connection",
    "keep-alive",
  ]);

  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];

  if (setCookies.length > 0) {
    for (const c of setCookies) {
      out.headers.append("set-cookie", c);
    }
  }

  upstream.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (skip.has(k)) return;
    if (k === "set-cookie" && setCookies.length > 0) return;
    try {
      out.headers.set(key, value);
    } catch {
      /* ignore en-têtes non transférables */
    }
  });

  return out;
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;
