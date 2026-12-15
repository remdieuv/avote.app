"use client";

import { AccountShell } from "@/components/account/AccountShell";
import { EventTemplatesPanel } from "@/components/account/EventTemplatesPanel";

export default function AccountEventTemplatesPage() {
  return (
    <AccountShell>
      <EventTemplatesPanel />
    </AccountShell>
  );
}
