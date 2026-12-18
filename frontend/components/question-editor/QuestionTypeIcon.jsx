"use client";

/**
 * Icônes des cinq types de questions — identité AVOTE.
 * @param {{ type?: string }} props
 */
export function QuestionTypeIcon({ type }) {
  const t = String(type || "");
  if (t === "SINGLE_CHOICE") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="3.2" fill="currentColor" />
      </svg>
    );
  }
  if (t === "MULTIPLE_CHOICE") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 12.2 10.4 14.6 16 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (t === "QUIZ") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M12 3.5 14.2 9.2 20 9.6 15.6 13.5 17 19.2 12 16.2 7 19.2 8.4 13.5 4 9.6 9.8 9.2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (t === "LEAD") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M5 6h14M5 12h14M5 18h9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 4.5 14 10h5.5L15.5 13.5 17.2 19 12 15.8 6.8 19 8.5 13.5 4.5 10H10Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
