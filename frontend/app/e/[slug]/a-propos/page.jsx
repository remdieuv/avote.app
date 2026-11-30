"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { MiniSiteShell } from "@/components/minisite/MiniSiteShell";
import { MiniSiteAbout } from "@/components/minisite/MiniSiteAbout";
import { useMiniSiteLanding } from "@/lib/useMiniSiteLanding";

export default function MiniSiteAboutPage() {
  const params = useParams();
  const router = useRouter();
  const slugParam = params?.slug;
  const slug =
    typeof slugParam === "string" ? slugParam : slugParam?.[0] ?? null;

  const { loading, error, payload } = useMiniSiteLanding(slug, {
    isDemo: slug === "demo",
  });

  const tabs = Array.isArray(payload?.tabs) ? payload.tabs : [];
  const aboutEnabled =
    tabs.some((t) => t && t.id === "a-propos" && t.enabled === true) ||
    payload?.miniSiteTabAbout === true;

  useEffect(() => {
    if (!slug || loading || !payload) return;
    if (aboutEnabled) return;
    router.replace(`/e/${encodeURIComponent(slug)}`);
  }, [slug, loading, payload, aboutEnabled, router]);

  if (!slug) {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <p style={{ color: "#b91c1c" }}>Lien invalide.</p>
      </main>
    );
  }

  if (slug === "demo") {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <p>
          Démo : l’onglet À propos n’est pas simulé ici.{" "}
          <Link href={`/e/${encodeURIComponent(slug)}`}>Retour à l’accueil</Link>
        </p>
      </main>
    );
  }

  if (loading) {
    return (
      <main
        style={{
          minHeight: "40vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          color: "#64748b",
        }}
      >
        Chargement…
      </main>
    );
  }

  if (error || !payload) {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <p style={{ color: "#b91c1c" }}>{error || "Mini-site indisponible."}</p>
        <p>
          <Link href={`/e/${encodeURIComponent(slug)}`}>Retour à l’accueil</Link>
        </p>
      </main>
    );
  }

  if (!aboutEnabled) {
    return (
      <main
        style={{
          minHeight: "40vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          color: "#64748b",
        }}
      >
        Redirection…
      </main>
    );
  }

  return (
    <MiniSiteShell
      slug={slug}
      activeTab="a-propos"
      primaryColor={
        typeof payload.primaryColor === "string" ? payload.primaryColor : null
      }
      tabs={payload.tabs}
      landingPayload={payload}
    >
      <MiniSiteAbout slug={slug} landingPayload={payload} />
    </MiniSiteShell>
  );
}
