"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ExchangesComposeForm } from "@/components/minisite/exchanges/ExchangesComposeForm";
import { ExchangesIdentityGate } from "@/components/minisite/exchanges/ExchangesIdentityGate";
import {
  publishExchangesComment,
  replyExchangesComment,
} from "@/lib/exchangesApi";
import {
  buildExchangesReturnPath,
  clearExchangesDraft,
  loadExchangesDraft,
  saveExchangesDraft,
  saveExchangesReturnPath,
} from "@/lib/exchangesDraft";
import { exchangesErrorMessage } from "@/lib/exchangesErrors";
import { useExchangesContributor } from "@/lib/useExchangesContributor";

/**
 * Panneau contribution racine ou réponse (parcours identification + publish).
 * @param {{
 *   slug: string;
 *   context: 'EVENT' | 'ARTICLE' | 'PHOTO';
 *   articleId?: string | null;
 *   photoId?: string | null;
 *   parentId?: string | null;
 *   accent?: string;
 *   enabled?: boolean;
 *   mode?: 'compose' | 'reply';
 *   returnPath?: string | null;
 *   onPublished?: (comment: any) => void;
 *   onCancel?: () => void;
 * }} props
 */
export function ExchangesContributionPanel({
  slug,
  context,
  articleId = null,
  photoId = null,
  parentId = null,
  accent = "#0f766e",
  enabled = true,
  mode = "compose",
  returnPath = null,
  onPublished,
  onCancel,
}) {
  const contributor = useExchangesContributor({ enabled });
  const draftCtx = useMemo(
    () => ({ slug, context, articleId, photoId, parentId, returnPath }),
    [slug, context, articleId, photoId, parentId, returnPath],
  );
  const [text, setText] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [statusMessage, setStatusMessage] = useState(
    /** @type {string | null} */ (null),
  );

  useEffect(() => {
    if (!enabled) return;
    const restored = loadExchangesDraft({
      ...draftCtx,
      currentUserId: contributor.userId,
    });
    if (typeof restored === "string") setText(restored);
    setHydrated(true);
  }, [enabled, draftCtx, contributor.userId]);

  const persistDraft = useCallback(
    (value) => {
      saveExchangesDraft({
        ...draftCtx,
        text: value,
        userId: contributor.userId,
      });
    },
    [draftCtx, contributor.userId],
  );

  const loginHref = useMemo(() => {
    const returnPath = buildExchangesReturnPath(draftCtx) || `/e/${slug}`;
    saveExchangesReturnPath(returnPath);
    return `/login?next=${encodeURIComponent(returnPath)}`;
  }, [draftCtx, slug]);

  const missing =
    contributor.missingStep === "loading" || contributor.loading
      ? "loading"
      : contributor.missingStep;

  // Un rafraîchissement ne doit pas démonter le formulaire : sinon la saisie
  // du nom public est perdue et l’étape reste affichée.
  const gateStep =
    contributor.missingStep === "loading" ? null : contributor.missingStep;

  async function handleSubmit({ body, honeypot }) {
    setError(null);
    setStatusMessage(null);
    persistDraft(body);
    setText(body);

    if (missing === "loading" || contributor.loading) {
      setError("Vérification de vos prérequis en cours…");
      return;
    }
    if (missing) {
      setGateOpen(true);
      return;
    }

    setBusy(true);
    try {
      const { res, body: resBody } = parentId
        ? await replyExchangesComment(slug, parentId, { body, honeypot })
        : await publishExchangesComment(slug, {
            context,
            articleId,
            photoId,
            body,
            honeypot,
          });

      if (res.status === 401) {
        setGateOpen(true);
        setError(exchangesErrorMessage(resBody));
        return;
      }

      if (!res.ok || resBody?.ok === false) {
        const code = typeof resBody?.code === "string" ? resBody.code : "";
        if (
          code === "AUTH_REQUIRED" ||
          code === "EMAIL_NOT_VERIFIED" ||
          code === "PUBLIC_IDENTITY_REQUIRED" ||
          code === "PUBLIC_IDENTITY_INVALID" ||
          code === "CONTRIBUTION_RULES_REQUIRED"
        ) {
          setGateOpen(true);
          await contributor.refresh();
        }
        setError(exchangesErrorMessage(resBody, "Publication impossible."));
        return;
      }

      const comment = resBody?.comment;
      const status = String(comment?.status || "");
      clearExchangesDraft(draftCtx);
      setText("");
      if (status === "PENDING") {
        setStatusMessage(
          "Votre commentaire a été transmis et sera visible après validation par l’organisateur.",
        );
      } else {
        setStatusMessage("Votre contribution a été publiée.");
      }
      setGateOpen(false);
      onPublished?.(comment);
    } catch {
      setError("Erreur réseau. Votre brouillon a été conservé.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled || !hydrated) return null;

  const showGate =
    gateOpen &&
    gateStep &&
    (gateStep === "auth" ||
      gateStep === "email" ||
      gateStep === "pseudonym" ||
      gateStep === "rules");

  return (
    <div data-testid="exchanges-contribution-panel" data-mode={mode}>
      <ExchangesComposeForm
        context={context}
        mode={mode}
        initialValue={text}
        accent={accent}
        busy={busy}
        disabled={contributor.loading && !text}
        onChangeText={(v) => {
          setText(v);
          persistDraft(v);
          setStatusMessage(null);
        }}
        onSubmit={handleSubmit}
        onCancel={mode === "reply" ? onCancel : undefined}
        error={error}
        statusMessage={statusMessage}
        submitLabel={mode === "reply" ? "Répondre" : "Publier"}
      />
      {contributor.error ? (
        <p
          role="alert"
          style={{
            margin: "0.55rem 0 0",
            fontSize: "0.86rem",
            color: "#b91c1c",
            fontWeight: 650,
          }}
        >
          {contributor.error}
        </p>
      ) : null}
      {showGate ? (
        <ExchangesIdentityGate
          step={/** @type {'auth'|'email'|'pseudonym'|'rules'} */ (gateStep)}
          accent={accent}
          loginHref={loginHref}
          rulesVersion={contributor.rulesVersion}
          rulesProvisional={contributor.rulesProvisional}
          rulesNote={contributor.rulesNote}
          publicDisplayName={contributor.publicDisplayName}
          onCompleted={async () => {
            await contributor.refresh();
            setGateOpen(true);
          }}
          onCancel={() => setGateOpen(false)}
        />
      ) : null}
      {gateOpen && missing === null ? (
        <p
          role="status"
          style={{
            margin: "0.55rem 0 0",
            fontSize: "0.86rem",
            color: "#475569",
            fontWeight: 600,
          }}
        >
          Prérequis complétés. Cliquez sur{" "}
          {mode === "reply" ? "Répondre" : "Publier"} pour confirmer
          l’envoi — aucune publication automatique.
        </p>
      ) : null}
    </div>
  );
}
