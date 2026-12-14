"use client";

import { AccountShell } from "@/components/account/AccountShell";
import { OrganizerProfilesPanel } from "@/components/admin/OrganizerProfilesPanel";

export default function AccountProfilesPage() {
  return (
    <AccountShell>
      <OrganizerProfilesPanel />
    </AccountShell>
  );
}
