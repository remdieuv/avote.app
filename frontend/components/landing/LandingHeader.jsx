"use client";

import { SiteHeader } from "@/components/navigation/SiteHeader";
import { MARKETING_CONTENT_MAX } from "@/lib/marketingLayout";

/**
 * @param {{ homeFeaturesNav?: boolean }} [props]
 */
export function LandingHeader({ homeFeaturesNav = false } = {}) {
  return (
    <SiteHeader
      contentMaxWidth={MARKETING_CONTENT_MAX}
      homeFeaturesNav={homeFeaturesNav}
    />
  );
}
