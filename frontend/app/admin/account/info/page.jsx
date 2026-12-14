"use client";

import { AccountPersonalInfoPanel } from "@/components/account/AccountPersonalInfoPanel";
import { AccountShell } from "@/components/account/AccountShell";

export default function AccountInfoPage() {
  return (
    <AccountShell>
      <AccountPersonalInfoPanel />
    </AccountShell>
  );
}
