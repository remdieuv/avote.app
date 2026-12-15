"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import { marketingContentShellStyle } from "@/lib/marketingLayout";
import {
  clampCheckoutQuantity,
  formatEurosFromCents,
} from "@/lib/checkoutQuantity";
import { parseParticipantPackSize } from "@/lib/participantPacks";

export default function SuccessPage() {
  return (
    <div style={shell}>
      <LandingHeader />
      <main style={mainWrap}>
        <Suspense fallback={<SuccessPendingCard />}>
          <SuccessCheckoutStatus />
        </Suspense>
      </main>
    </div>
  );
}

function SuccessPendingCard() {
  return (
    <section style={card}>
      <p style={eyebrow}>Traitement</p>
      <h1 style={title}>Confirmation du paiement en cours…</h1>
      <p style={subtitleStyle}>
        Nous vérifions le paiement et l’attribution des activations.
      </p>
    </section>
  );
}

function SuccessCheckoutStatus() {
  const search = useSearchParams();
  const sessionId = String(search.get("session_id") || "").trim();
  const packHint = parseParticipantPackSize(search.get("pack"));
  const qtyHint = clampCheckoutQuantity(search.get("qty") || 1);
  const capacityHint =
    parseParticipantPackSize(search.get("capacity")) || packHint;

  const [status, setStatus] = useState(
    /** @type {"loading"|"pending"|"credited"|"failed"|"expired"} */ (
      "loading"
    ),
  );
  const [detail, setDetail] = useState(
    /** @type {null | {
     *   pack: number | null;
     *   capacity: number | null;
     *   quantity: number;
     *   unitAmountTtcCents: number | null;
     *   amountTtcCents: number | null;
     *   currency: string;
     * }} */ (null),
  );

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    /** @type {ReturnType<typeof setTimeout> | null} */
    let timer = null;

    async function poll() {
      attempts += 1;
      try {
        if (!sessionId) {
          if (!cancelled) setStatus("failed");
          return;
        }
        const res = await adminFetch(
          `${apiBaseBrowser()}/billing/checkout-status?session_id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.status === 401) {
          setStatus("failed");
          return;
        }
        const next = {
          pack: parseParticipantPackSize(body?.pack) || packHint || null,
          capacity:
            parseParticipantPackSize(body?.capacity) ||
            capacityHint ||
            packHint ||
            null,
          quantity: clampCheckoutQuantity(body?.quantity ?? qtyHint),
          unitAmountTtcCents:
            typeof body?.unitAmountTtcCents === "number"
              ? body.unitAmountTtcCents
              : null,
          amountTtcCents:
            typeof body?.amountTtcCents === "number"
              ? body.amountTtcCents
              : null,
          currency: String(body?.currency || "EUR"),
        };
        setDetail(next);
        if (body?.credited === true || body?.status === "credited") {
          setStatus("credited");
          return;
        }
        if (body?.status === "expired" || body?.paymentStatus === "unpaid") {
          setStatus("expired");
          return;
        }
        setStatus("pending");
        if (attempts < 20) {
          timer = setTimeout(poll, attempts < 5 ? 1200 : 2000);
        }
      } catch {
        if (!cancelled) {
          setStatus("pending");
          if (attempts < 20) timer = setTimeout(poll, 2000);
        }
      }
    }

    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId, packHint, qtyHint, capacityHint]);

  const summary = useMemo(() => {
    const pack = detail?.pack ?? packHint;
    const capacity = detail?.capacity ?? capacityHint ?? pack;
    const quantity = detail?.quantity ?? qtyHint;
    const amount =
      detail?.amountTtcCents != null
        ? formatEurosFromCents(detail.amountTtcCents)
        : null;
    const unit =
      detail?.unitAmountTtcCents != null
        ? formatEurosFromCents(detail.unitAmountTtcCents)
        : null;
    return { pack, capacity, quantity, amount, unit };
  }, [detail, packHint, capacityHint, qtyHint]);

  const headline =
    status === "credited"
      ? "Votre achat a bien été crédité."
      : status === "expired"
        ? "Paiement non finalisé."
        : status === "failed"
          ? "Impossible de confirmer cet achat."
          : "Confirmation du paiement en cours…";

  const subtitle =
    status === "credited"
      ? `${summary.quantity} activation${summary.quantity > 1 ? "s" : ""} ajoutée${summary.quantity > 1 ? "s" : ""} à votre compte.`
      : status === "pending" || status === "loading"
        ? "Nous vérifions le paiement et l’attribution des activations. Cela peut prendre quelques secondes."
        : status === "expired"
          ? "Aucune activation n’a été créditée. Vous pouvez relancer un achat depuis votre compte."
          : "Reconnectez-vous ou rouvrez le lien de retour Stripe si besoin.";

  return (
    <section style={card}>
      <p style={eyebrow}>
        {status === "credited"
          ? "Paiement confirmé"
          : status === "pending" || status === "loading"
            ? "Traitement"
            : "Achat"}
      </p>
      <h1 style={title}>{headline}</h1>
      <p style={subtitleStyle}>{subtitle}</p>

      {summary.pack ? (
        <ul style={facts}>
          <li>
            Pack : <strong>{summary.pack} participants</strong>
          </li>
          <li>
            Activations : <strong>{summary.quantity}</strong>
          </li>
          <li>
            Capacité / activation :{" "}
            <strong>{summary.capacity ?? summary.pack}</strong>
          </li>
          {summary.unit ? (
            <li>
              Prix unitaire : <strong>{summary.unit}</strong>
            </li>
          ) : null}
          {summary.amount && status === "credited" ? (
            <li>
              Montant total : <strong>{summary.amount}</strong>
            </li>
          ) : summary.amount &&
            (status === "pending" || status === "loading") ? (
            <li>
              Montant (session) : <strong>{summary.amount}</strong>
            </li>
          ) : null}
        </ul>
      ) : null}

      {status === "pending" || status === "loading" ? (
        <p style={activationLine}>
          Les activations apparaîtront dès que le paiement sera confirmé et
          attribué.
        </p>
      ) : null}

      <div style={ctaWrap}>
        <Link href="/admin/account/activations" style={btnPrimary}>
          Mes activations
        </Link>
        <Link href="/admin/events" style={btnSecondary}>
          Mes événements
        </Link>
      </div>
    </section>
  );
}

const shell = {
  minHeight: "100vh",
  background: "linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)",
  color: "#0f172a",
  fontFamily: "system-ui, sans-serif",
};

const mainWrap = marketingContentShellStyle({
  padding: "clamp(2rem, 5vw, 4rem) 1.25rem 3rem",
  display: "flex",
  justifyContent: "center",
});

const card = {
  width: "100%",
  maxWidth: "640px",
  border: "1px solid #ddd6fe",
  borderRadius: "16px",
  background:
    "radial-gradient(700px 220px at 20% -10%, rgba(124,58,237,0.11), transparent 62%), #fff",
  boxShadow: "0 12px 34px rgba(76, 29, 149, 0.08)",
  padding: "clamp(1rem, 3vw, 2rem)",
  textAlign: "center",
};

const eyebrow = {
  margin: 0,
  color: "#7c3aed",
  fontSize: "0.78rem",
  fontWeight: 800,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const title = {
  margin: "0.62rem 0 0",
  fontSize: "clamp(1.35rem, 3.8vw, 2rem)",
  lineHeight: 1.15,
  letterSpacing: "-0.02em",
  fontWeight: 850,
  color: "#0f172a",
};

const subtitleStyle = {
  margin: "0.55rem 0 0",
  color: "#334155",
  fontSize: "1rem",
  fontWeight: 700,
};

const facts = {
  listStyle: "none",
  margin: "1rem auto 0",
  padding: 0,
  display: "grid",
  gap: "0.35rem",
  textAlign: "left",
  maxWidth: "22rem",
  fontSize: "0.88rem",
  color: "#475569",
  fontWeight: 650,
};

const activationLine = {
  margin: "0.75rem 0 0",
  color: "#64748b",
  fontSize: "0.88rem",
  fontWeight: 700,
};

const ctaWrap = {
  marginTop: "1.1rem",
  display: "flex",
  flexWrap: "wrap",
  gap: "0.65rem",
  justifyContent: "center",
};

const btnPrimary = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0.7rem 1rem",
  borderRadius: "10px",
  border: "1px solid #7c3aed",
  background: "linear-gradient(180deg, #8b5cf6 0%, #7c3aed 100%)",
  color: "#fff",
  textDecoration: "none",
  fontSize: "0.88rem",
  fontWeight: 800,
};

const btnSecondary = {
  ...btnPrimary,
  border: "1px solid #c4b5fd",
  background: "#fff",
  color: "#5b21b6",
};
