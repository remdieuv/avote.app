"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthMe, refreshAuthSession } from "@/components/navigation/useAuthMe";
import {
  fetchContributionRules,
  fetchPublicIdentity,
} from "@/lib/exchangesApi";

/**
 * Prérequis contributeur (réévalués au besoin). Source de vérité : serveur.
 *
 * @param {{ enabled?: boolean }} [opts]
 */
export function useExchangesContributor({ enabled = true } = {}) {
  const { ready: authReady, isAuthed, user } = useAuthMe();
  const [loading, setLoading] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [publicDisplayName, setPublicDisplayName] = useState(
    /** @type {string | null} */ (null),
  );
  const [publicAvatarInitials, setPublicAvatarInitials] = useState(
    /** @type {string | null} */ (null),
  );
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [rulesVersion, setRulesVersion] = useState(
    /** @type {string | null} */ (null),
  );
  const [rulesProvisional, setRulesProvisional] = useState(true);
  const [rulesLegallyEffective, setRulesLegallyEffective] = useState(false);
  const [rulesNote, setRulesNote] = useState(/** @type {string | null} */ (null));
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const reqIdRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      await refreshAuthSession();
      if (!isAuthed) {
        if (reqId !== reqIdRef.current) return;
        setEmailVerified(false);
        setPublicDisplayName(null);
        setPublicAvatarInitials(null);
        setRulesAccepted(false);
        setRulesVersion(null);
        setRulesProvisional(true);
        setRulesLegallyEffective(false);
        setRulesNote(null);
        return;
      }
      const [identityRes, rulesRes] = await Promise.all([
        fetchPublicIdentity(),
        fetchContributionRules(),
      ]);
      if (reqId !== reqIdRef.current) return;

      if (identityRes.res.ok) {
        const idBody = identityRes.body || {};
        setEmailVerified(Boolean(idBody.emailVerified));
        setPublicDisplayName(
          typeof idBody.publicDisplayName === "string" &&
            idBody.publicDisplayName.trim()
            ? idBody.publicDisplayName.trim()
            : null,
        );
        setPublicAvatarInitials(
          typeof idBody.publicAvatarInitials === "string"
            ? idBody.publicAvatarInitials
            : null,
        );
      } else if (identityRes.res.status === 401) {
        setEmailVerified(false);
        setPublicDisplayName(null);
        setPublicAvatarInitials(null);
      }

      if (rulesRes.res.ok) {
        const r = rulesRes.body || {};
        setRulesAccepted(r.accepted === true);
        setRulesVersion(
          typeof r.currentVersion === "string" ? r.currentVersion : null,
        );
        setRulesProvisional(r.provisional !== false);
        setRulesLegallyEffective(r.legallyEffective === true);
        setRulesNote(typeof r.note === "string" ? r.note : null);
      }
    } catch {
      if (reqId !== reqIdRef.current) return;
      setError("Impossible de vérifier vos prérequis de contribution.");
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, [enabled, isAuthed]);

  useEffect(() => {
    if (!enabled || !authReady) return;
    void refresh();
  }, [enabled, authReady, isAuthed, user?.id, refresh]);

  const missingStep = !authReady
    ? "loading"
    : !isAuthed
      ? "auth"
      : !emailVerified
        ? "email"
        : !publicDisplayName
          ? "pseudonym"
          : !rulesAccepted
            ? "rules"
            : null;

  return {
    authReady,
    isAuthed,
    userId: typeof user?.id === "string" ? user.id : null,
    userEmail: typeof user?.email === "string" ? user.email : null,
    loading,
    emailVerified,
    publicDisplayName,
    publicAvatarInitials,
    rulesAccepted,
    rulesVersion,
    rulesProvisional,
    rulesLegallyEffective,
    rulesNote,
    missingStep,
    canPublishNow: missingStep === null,
    error,
    refresh,
  };
}
