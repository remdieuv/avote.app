"use client";

import { AccountSecurityPanel } from "@/components/account/AccountSecurityPanel";
import { AccountShell } from "@/components/account/AccountShell";

export default function AccountSecurityPage() {
  return (
    <AccountShell>
      <AccountSecurityPanel />
    </AccountShell>
  );
}
