"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { EventCommentsWorkspace } from "@/components/admin/exchanges/EventCommentsWorkspace";
import { adminFetch, apiBaseBrowser } from "@/lib/config";

/** Espace Commentaires organisateur (EE.4). Route `/admin/event/[eventId]/comments`. */
export default function EventCommentsPage() {
  const params = useParams();
  const raw = params?.eventId;
  const eventId =
    typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : null;
  const [meta, setMeta] = useState(
    /** @type {{ title?: string; slug?: string | null }} */ ({}),
  );

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await adminFetch(
          `${apiBaseBrowser()}/events/${encodeURIComponent(eventId)}`,
          { cache: "no-store" },
        );
        const body = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        setMeta({
          title: typeof body?.title === "string" ? body.title : "Événement",
          slug: typeof body?.slug === "string" ? body.slug : null,
        });
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  if (!eventId) {
    return (
      <p style={{ padding: "1.5rem", color: "#b91c1c", fontWeight: 700 }}>
        Événement introuvable.
      </p>
    );
  }

  return (
    <EventCommentsWorkspace
      eventId={eventId}
      eventTitle={meta.title || "Événement"}
      eventSlug={meta.slug || null}
    />
  );
}
