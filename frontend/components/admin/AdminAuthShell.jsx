"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminFetch, apiBaseBrowser } from "@/lib/config";
import {
  clearAuthSession,
  seedAuthSession,
} from "@/components/navigation/useAuthMe";
import { buildProtectedRouteLoginHref } from "@/lib/createEventAuth";
import { shouldDeferCguAcceptanceGate } from "@/lib/cguAcceptance";
import { CguAcceptanceGate } from "@/components/legal/CguAcceptanceGate";
import { AdminAccountBar } from "./AdminAccountBar";
import { AdminUserContext } from "./AdminUserContext";

/**
 * Protège toutes les routes sous `/admin` : session obligatoire.
 */
export function AdminAuthShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [cguRequired, setCguRequired] = useState(false);
  const [liveEventIds, setLiveEventIds] = useState(/** @type {string[]} */ ([]));
  const [user, setUser] = useState(
    /** @type {{
     *   id: string;
     *   email: string;
     *   firstName?: string | null;
     *   lastName?: string | null;
     *   photoUrl?: string | null;
     *   hasPhoto?: boolean;
     *   provider?: string | null;
     *   createdAt?: string | null;
     *   lastLoginAt?: string | null;
     *   eventCredits?: number | null;
     *   activationsAvailable?: Record<string, number> | { FUN: number; EVENT: number } | null;
     *   preferredSpace?: string | null;
     *   emailVerified?: boolean;
     * } | null} */ (null),
  );

  useEffect(() => {
    let cancelled = false;
    const path =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search || ""}`
        : "/admin";

    (async () => {
      try {
        const res = await adminFetch(`${apiBaseBrowser()}/auth/me`);
        if (cancelled) return;
        if (!res.ok) {
          clearAuthSession();
          router.replace(buildProtectedRouteLoginHref(path));
          return;
        }
        const data = await res.json().catch(() => ({}));
        const u = data?.user;
        if (
          u &&
          typeof u.id === "string" &&
          typeof u.email === "string"
        ) {
          const creditsRaw =
            typeof data?.eventCredits === "number"
              ? data.eventCredits
              : typeof u?.eventCredits === "number"
                ? u.eventCredits
                : null;
          const availRaw =
            data?.activationsAvailable ??
            data?.activationsByPack ??
            u?.activationsAvailable ??
            u?.activationsByPack ??
            null;
          const activationsAvailable =
            availRaw && typeof availRaw === "object" ? availRaw : null;
          const nextUser = {
            id: u.id,
            email: u.email,
            firstName: typeof u.firstName === "string" ? u.firstName : null,
            lastName: typeof u.lastName === "string" ? u.lastName : null,
            photoUrl: typeof u.photoUrl === "string" ? u.photoUrl : null,
            hasPhoto: Boolean(u.hasPhoto || u.photoUrl),
            provider: typeof u.provider === "string" ? u.provider : null,
            createdAt: typeof u.createdAt === "string" ? u.createdAt : null,
            lastLoginAt: typeof u.lastLoginAt === "string" ? u.lastLoginAt : null,
            eventCredits:
              creditsRaw == null || Number.isNaN(Number(creditsRaw))
                ? null
                : Math.max(0, Number(creditsRaw)),
            activationsAvailable,
            preferredSpace:
              String(u.preferredSpace || "").toUpperCase() === "PARTICIPANT"
                ? "PARTICIPANT"
                : "ORGANIZER",
            emailVerified: u.emailVerified === true,
          };
          setUser(nextUser);
          seedAuthSession(nextUser);
          setCguRequired(data?.cgu?.required === true);
          setLiveEventIds(
            Array.isArray(data?.cgu?.liveEventIds)
              ? data.cgu.liveEventIds.filter((id) => typeof id === "string")
              : [],
          );
          setReady(true);
          return;
        }
        clearAuthSession();
        router.replace(buildProtectedRouteLoginHref(path));
      } catch {
        if (!cancelled) {
          clearAuthSession();
          router.replace(buildProtectedRouteLoginHref(path));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const logout = useCallback(async () => {
    try {
      await adminFetch(`${apiBaseBrowser()}/auth/logout`, { method: "POST" });
    } catch {
      /* cookie cleared best-effort */
    }
    clearAuthSession();
    router.replace("/login");
  }, [router]);

  const replaceUser = useCallback((patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      seedAuthSession(next);
      return next;
    });
  }, []);

  const ctx = useMemo(
    () => ({ user, logout, replaceUser }),
    [user, logout, replaceUser],
  );

  if (!ready || !user) {
    return (
      <div
        style={{
          minHeight: "50vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: 'system-ui, "Segoe UI", sans-serif',
          color: "#64748b",
          fontSize: "0.95rem",
        }}
      >
        Vérification de la session…
      </div>
    );
  }

  const deferCgu = shouldDeferCguAcceptanceGate({
    pathname,
    liveEventIds,
  });

  if (cguRequired && !deferCgu) {
    return (
      <CguAcceptanceGate
        onAccepted={() => setCguRequired(false)}
        onLogout={logout}
      />
    );
  }

  return (
    <AdminUserContext.Provider value={ctx}>
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          width: "100%",
        }}
      >
        <AdminAccountBar />
        <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
      </div>
    </AdminUserContext.Provider>
  );
}
