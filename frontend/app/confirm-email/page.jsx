"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  loadExchangesReturnPath,
  sanitizeExchangesReturnPath,
} from "@/lib/exchangesDraft";

function ConfirmEmailInner() {
  const searchParams = useSearchParams();
  const token = useMemo(
    () => String(searchParams.get("token") || "").trim(),
    [searchParams],
  );
  const nextFromQuery = useMemo(
    () => sanitizeExchangesReturnPath(searchParams.get("next")),
    [searchParams],
  );
  const [status, setStatus] = useState(/** @type {"idle"|"busy"|"ok"|"err"} */ ("idle"));
  const [message, setMessage] = useState("");
  const [returnPath, setReturnPath] = useState(/** @type {string | null} */ (null));

  useEffect(() => {
    setReturnPath(nextFromQuery || loadExchangesReturnPath());
  }, [nextFromQuery]);

  useEffect(() => {
    if (!token) {
      setStatus("err");
      setMessage("Lien invalide ou incomplet.");
      return;
    }
    let cancelled = false;
    (async () => {
      setStatus("busy");
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/confirm-email`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          throw new Error(body.error || `Erreur ${res.status}`);
        }
        setStatus("ok");
        setMessage(
          typeof body.message === "string" && body.message.trim()
            ? body.message
            : "Confirmation réussie.",
        );
      } catch (e) {
        if (cancelled) return;
        setStatus("err");
        setMessage(e?.message || "Confirmation impossible.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
        boxSizing: "border-box",
        fontFamily: 'system-ui, "Segoe UI", sans-serif',
        background: "linear-gradient(180deg, #f1f5f9 0%, #f8fafc 40%, #fff 100%)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "400px",
          padding: "1.75rem",
          borderRadius: "14px",
          border: "1px solid #e2e8f0",
          background: "#fff",
          boxShadow: "0 8px 28px rgba(15, 23, 42, 0.08)",
        }}
      >
        <h1
          style={{
            margin: "0 0 0.35rem",
            fontSize: "1.35rem",
            fontWeight: 800,
            color: "#0f172a",
            letterSpacing: "-0.02em",
          }}
        >
          Confirmation e-mail
        </h1>
        <p style={{ margin: "0 0 1rem", color: "#64748b", fontSize: "0.92rem" }}>
          {status === "busy"
            ? "Vérification du lien…"
            : status === "ok"
              ? message
              : status === "err"
                ? message
                : "Préparation…"}
        </p>
        {status === "ok" || status === "err" ? (
          <p style={{ margin: 0, fontSize: "0.9rem" }}>
            {returnPath ? (
              <>
                <Link href={returnPath} style={{ color: "#0f766e", fontWeight: 700 }}>
                  Retour à la discussion
                </Link>
                {" · "}
              </>
            ) : null}
            <Link href="/admin/account/security" style={{ color: "#5b21b6", fontWeight: 700 }}>
              Connexion et sécurité
            </Link>
            {" · "}
            <Link href="/login" style={{ color: "#5b21b6", fontWeight: 700 }}>
              Connexion
            </Link>
          </p>
        ) : null}
      </div>
    </main>
  );
}

export default function ConfirmEmailPage() {
  return (
    <Suspense
      fallback={
        <main style={{ padding: "2rem", textAlign: "center" }}>Chargement…</main>
      }
    >
      <ConfirmEmailInner />
    </Suspense>
  );
}
