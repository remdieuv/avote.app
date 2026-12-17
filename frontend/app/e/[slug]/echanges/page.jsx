"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { MiniSiteShell } from "@/components/minisite/MiniSiteShell";
import { MiniSiteExchangesTab } from "@/components/minisite/exchanges/MiniSiteExchangesTab";
import { useMiniSiteLanding } from "@/lib/useMiniSiteLanding";
import { isExchangesTabVisible } from "@/lib/exchangesCapabilities";

export default function MiniSiteExchangesPage() {
  const params = useParams();
  const router = useRouter();
  const slugParam = params?.slug;
  const slug =
    typeof slugParam === "string" ? slugParam : slugParam?.[0] ?? null;

  const { loading, error, payload } = useMiniSiteLanding(slug, {
    isDemo: slug === "demo",
  });

  const exchangesEnabled = isExchangesTabVisible(payload);

  useEffect(() => {
    if (!slug || loading || !payload) return;
    if (exchangesEnabled) return;
    router.replace(`/e/${encodeURIComponent(slug)}`);
  }, [slug, loading, payload, exchangesEnabled, router]);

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
          Démo : l’onglet Échanges n’est pas simulé ici.{" "}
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

  if (!exchangesEnabled) {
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
      activeTab="echanges"
      primaryColor={
        typeof payload.primaryColor === "string" ? payload.primaryColor : null
      }
      tabs={payload.tabs}
      landingPayload={payload}
    >
      <MiniSiteExchangesTab slug={slug} landingPayload={payload} />
    </MiniSiteShell>
  );
}
