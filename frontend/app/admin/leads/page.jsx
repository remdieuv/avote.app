"use client";

import { ContactsWorkspace } from "@/components/admin/contacts/ContactsWorkspace";

/** Mes contacts (tous les événements de l’organisateur). Route conservée `/admin/leads`. */
export default function MesContactsPage() {
  return <ContactsWorkspace scope="global" />;
}
