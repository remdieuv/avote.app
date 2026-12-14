"use client";

import { AccountActivationsPanel } from "@/components/account/AccountActivationsPanel";
import { AccountShell } from "@/components/account/AccountShell";

export default function AccountActivationsPage() {
  return (
    <AccountShell>
      <AccountActivationsPanel />
    </AccountShell>
  );
}
