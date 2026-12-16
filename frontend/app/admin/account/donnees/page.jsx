"use client";

import { AccountPersonalDataPanel } from "@/components/account/AccountPersonalDataPanel";
import { AccountShell } from "@/components/account/AccountShell";

export default function AccountPersonalDataPage() {
  return (
    <AccountShell
      title="Mes données personnelles"
      subtitle="Export, consentements et demande de suppression de compte."
    >
      <AccountPersonalDataPanel />
    </AccountShell>
  );
}
