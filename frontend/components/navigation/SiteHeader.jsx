"use client";

import { AppHeaderShell } from "@/components/navigation/AppHeaderShell";
import { HeaderAuthCta } from "@/components/navigation/HeaderAuthCta";
import { useAuthMe } from "@/components/navigation/useAuthMe";
import { insertHomeFeaturesNav, siteNavItems } from "@/lib/siteNav";

/**
 * Header unifié pages classiques (public + connecté).
 * @param {{
 *  contentMaxWidth: number | string;
 *  accountVariant?: "primary" | "subtle";
 *  homeFeaturesNav?: boolean;
 * }} props
 */
export function SiteHeader({
  contentMaxWidth,
  accountVariant = "primary",
  homeFeaturesNav = false,
}) {
  const { ready, isAuthed, user, logout } = useAuthMe();
  // Pending / guest : nav publique seule (pas de liens privés non vérifiés).
  const baseNavItems = siteNavItems(ready && isAuthed, user?.preferredSpace);
  const navItems = homeFeaturesNav
    ? insertHomeFeaturesNav(baseNavItems)
    : baseNavItems;
  /** @type {"pending" | "guest" | "authed"} */
  const status = !ready ? "pending" : isAuthed ? "authed" : "guest";

  return (
    <AppHeaderShell
      logoHref="/"
      logoLabel="AVOTE"
      logoWordmarkSrc="/avote-wordmark.png"
      contentMaxWidth={contentMaxWidth}
      navItems={navItems}
      mobileQuickItem={null}
      mobileMoreItems={navItems}
      rightSlot={
        <HeaderAuthCta
          variant={accountVariant}
          status={status}
          user={user}
          logout={logout}
        />
      }
    />
  );
}
