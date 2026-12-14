"use client";

import { AccountPurchasesPanel } from "@/components/account/AccountPurchasesPanel";
import { AccountShell } from "@/components/account/AccountShell";

export default function AccountPurchasesPage() {
  return (
    <AccountShell>
      <AccountPurchasesPanel />
    </AccountShell>
  );
}
