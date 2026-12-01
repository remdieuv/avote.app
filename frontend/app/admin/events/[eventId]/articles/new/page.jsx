"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArticleEditor } from "@/components/articles/ArticleEditor";

export default function NewArticlePage() {
  const params = useParams();
  const eventIdRaw = params?.eventId;
  const eventId =
    typeof eventIdRaw === "string" ? eventIdRaw : eventIdRaw?.[0] ?? null;

  if (!eventId) {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <p style={{ color: "#b91c1c" }}>Événement invalide.</p>
        <Link href="/admin/events">Retour</Link>
      </main>
    );
  }

  return <ArticleEditor eventId={eventId} />;
}
