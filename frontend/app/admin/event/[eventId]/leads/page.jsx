"use client";

import { useParams } from "next/navigation";
import { ContactsWorkspace } from "@/components/admin/contacts/ContactsWorkspace";

/** Contacts d’un événement. Route conservée `/admin/event/[eventId]/leads`. */
export default function EventContactsPage() {
  const params = useParams();
  const raw = params?.eventId;
  const eventId =
    typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : null;

  if (!eventId) {
    return (
      <p style={{ padding: "1.5rem", color: "#b91c1c", fontWeight: 700 }}>
        Événement introuvable.
      </p>
    );
  }

  return <ContactsWorkspace scope="event" eventId={eventId} />;
}
