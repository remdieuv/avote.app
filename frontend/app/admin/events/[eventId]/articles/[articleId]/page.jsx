"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArticleEditor } from "@/components/articles/ArticleEditor";

export default function EditArticlePage() {
  const params = useParams();
  const eventIdRaw = params?.eventId;
  const articleIdRaw = params?.articleId;
  const eventId =
    typeof eventIdRaw === "string" ? eventIdRaw : eventIdRaw?.[0] ?? null;
  const articleId =
    typeof articleIdRaw === "string"
      ? articleIdRaw
      : articleIdRaw?.[0] ?? null;

  if (!eventId || !articleId) {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <p style={{ color: "#b91c1c" }}>Lien invalide.</p>
        <Link href="/admin/events">Retour</Link>
      </main>
    );
  }

  return <ArticleEditor eventId={eventId} articleId={articleId} />;
}
