"use client";

import { Suspense } from "react";
import { EventCustomizationEditor } from "../customization/page";

export default function EventLandingPage() {
  return (
    <Suspense
      fallback={
        <main
          style={{
            minHeight: "100vh",
            padding: "2rem",
            fontFamily: "system-ui, sans-serif",
            color: "#64748b",
            background: "#f1f5f9",
          }}
        >
          Chargement…
        </main>
      }
    >
      <EventCustomizationEditor mode="landing" />
    </Suspense>
  );
}
