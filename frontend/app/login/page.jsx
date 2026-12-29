"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { invalidateAuthSession } from "@/components/navigation/useAuthMe";
import { resolvePostAuthPath } from "@/lib/accountSpace";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { CURRENT_CGU_VERSION } from "@/lib/cguAcceptance";
import { CguAcceptanceFields } from "@/components/legal/CguAcceptanceFields";

const field = {
  width: "100%",
  padding: "0.72rem 0.8rem",
  fontSize: "1rem",
  borderRadius: "10px",
  border: "1px solid #ddd6fe",
  boxSizing: "border-box",
  fontFamily: "inherit",
  color: "#0f172a",
  background: "#fff",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get("next");
  const modeParam = searchParams.get("mode");

  const [mode, setMode] = useState(() =>
    modeParam === "register" ? "register" : "login",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [cguAccepted, setCguAccepted] = useState(false);

  useEffect(() => {
    const m = searchParams.get("mode");
    if (m === "register") setMode("register");
    else if (m === "login") setMode("login");
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/me`, {
          cache: "no-store",
        });
        if (cancelled) return;
        if (res.ok) {
          const body = await res.json().catch(() => ({}));
          const nextPath = resolvePostAuthPath(
            nextRaw,
            body?.user?.preferredSpace,
          );
          router.replace(nextPath);
          return;
        }
      } catch {
        /* session absente : afficher le formulaire */
      }
      if (!cancelled) setSessionChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [nextRaw, router]);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (mode === "register" && !cguAccepted) {
      setError(
        "Vous devez accepter les Conditions générales d’utilisation pour créer un compte.",
      );
      return;
    }
    setBusy(true);
    try {
      const path = mode === "register" ? "/auth/register" : "/auth/login";
      const payload =
        mode === "register"
          ? {
              email: email.trim(),
              password,
              cguAccepted: true,
              cguVersion: CURRENT_CGU_VERSION,
            }
          : { email: email.trim(), password };
      const res = await adminFetch(`${apiBaseBrowser()}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || `Erreur ${res.status}`);
      }
      invalidateAuthSession();
      const nextPath = resolvePostAuthPath(
        nextRaw,
        body?.user?.preferredSpace,
      );
      router.replace(nextPath);
      router.refresh();
    } catch (err) {
      setError(err?.message || "Échec.");
    } finally {
      setBusy(false);
    }
  }

  if (!sessionChecked) {
    return (
      <main style={pageStyle}>
        <p style={{ color: "#64748b", fontWeight: 600 }}>Chargement…</p>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "1.1rem" }}>
          <Link href="/" aria-label="AVOTE, retour à l’accueil">
            <Image
              src="/avote-logo.png"
              alt="AVOTE"
              width={168}
              height={50}
              priority
              style={{ width: "168px", height: "auto" }}
            />
          </Link>
        </div>
        <h1
          style={{
            margin: "0 0 0.4rem",
            fontSize: "1.45rem",
            fontWeight: 800,
            color: "#0f172a",
            letterSpacing: "-0.02em",
          }}
        >
          {mode === "register" ? "Créer un compte" : "Connexion"}
        </h1>
        <p style={{ margin: "0 0 1.35rem", color: "#64748b", fontSize: "0.95rem", lineHeight: 1.45 }}>
          {mode === "register"
            ? "Créez votre compte gratuitement et lancez votre premier événement jusqu'à 10 participants."
            : "Connectez-vous pour organiser et gérer vos événements."}
        </p>

        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
          <label style={labelStyle}>
            E-mail
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              required
              style={field}
            />
          </label>
          <label style={labelStyle}>
            Mot de passe
            <span style={{ position: "relative", display: "block" }}>
              <input
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                value={password}
                onChange={(ev) => setPassword(ev.target.value)}
                required
                minLength={mode === "register" ? 8 : undefined}
                style={{ ...field, paddingRight: "2.8rem" }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                style={toggleStyle}
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </span>
          </label>

          {mode === "login" ? (
            <p style={{ margin: "-0.15rem 0 0", fontSize: "0.86rem" }}>
              <Link href="/forgot-password" style={actionLink}>
                Mot de passe oublié ?
              </Link>
            </p>
          ) : (
            <CguAcceptanceFields
              checked={cguAccepted}
              onCheckedChange={setCguAccepted}
              idPrefix="register-cgu"
            />
          )}

          {error ? (
            <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: "0.9rem" }}>
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={busy} style={submitStyle}>
            {busy ? "Patientez…" : mode === "register" ? "S’inscrire" : "Se connecter"}
          </button>
        </form>

        <p style={{ margin: "1.15rem 0 0", fontSize: "0.9rem", color: "#64748b" }}>
          {mode === "register" ? (
            <>
              Déjà un compte ?{" "}
              <button type="button" onClick={() => { setMode("login"); setError(null); }} style={textButton}>
                Connexion
              </button>
            </>
          ) : (
            <>
              Pas encore de compte ?{" "}
              <button type="button" onClick={() => { setMode("register"); setError(null); }} style={textButton}>
                Inscription
              </button>
            </>
          )}
        </p>

        <p style={{ margin: "1rem 0 0", fontSize: "0.86rem" }}>
          <Link href="/" style={{ color: "#64748b", fontWeight: 600 }}>
            ← Retour à l’accueil
          </Link>
        </p>
      </div>
      <style>{`
        .login-field:focus-visible,
        input:focus-visible,
        button:focus-visible,
        a:focus-visible {
          outline: 2px solid #c4b5fd;
          outline-offset: 2px;
        }
      `}</style>
    </main>
  );
}

const pageStyle = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "1.5rem",
  boxSizing: "border-box",
  fontFamily: 'system-ui, "Segoe UI", sans-serif',
  background: "linear-gradient(180deg, #f5f3ff 0%, #f8fafc 42%, #fff 100%)",
};

const cardStyle = {
  width: "100%",
  maxWidth: "440px",
  padding: "1.85rem 1.7rem",
  borderRadius: "16px",
  border: "1px solid #ede9fe",
  background: "#fff",
  boxShadow: "0 16px 40px rgba(91, 33, 182, 0.08)",
};

const labelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "0.4rem",
  fontSize: "0.86rem",
  fontWeight: 700,
  color: "#334155",
};

const actionLink = { color: "#6d28d9", fontWeight: 700 };

const textButton = {
  border: "none",
  background: "none",
  color: "#6d28d9",
  fontWeight: 700,
  cursor: "pointer",
  padding: 0,
  fontFamily: "inherit",
  fontSize: "inherit",
};

const toggleStyle = {
  position: "absolute",
  right: "0.4rem",
  top: "50%",
  transform: "translateY(-50%)",
  border: "none",
  background: "none",
  color: "#6d28d9",
  cursor: "pointer",
  padding: "0.25rem",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-4.4" />
      <path d="M9.9 5.1A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3.2 4.1" />
      <path d="M6.1 6.1C3.8 7.8 2 12 2 12s3.5 7 10 7a10.8 10.8 0 0 0 4.2-.8" />
    </svg>
  );
}

const submitStyle = {
  marginTop: "0.15rem",
  padding: "0.78rem 1rem",
  fontSize: "0.98rem",
  fontWeight: 800,
  borderRadius: "12px",
  border: "1px solid #6d28d9",
  background: "linear-gradient(180deg, #8b5cf6, #7c3aed)",
  color: "#fff",
  cursor: "pointer",
  fontFamily: "inherit",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "40vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b" }}>
          Chargement…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
