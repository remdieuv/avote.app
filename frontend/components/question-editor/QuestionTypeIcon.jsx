"use client";

/**
 * Icônes des cinq types de questions — identité AVOTE.
 * La fiche contact reprend le glyphe déjà utilisé par IconContacts.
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
        <rect x="3.5" y="4" width="7.5" height="7.5" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M5.4 7.8 6.7 9.1 9.2 6.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="13" y="12.5" width="7.5" height="7.5" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M14.9 16.3 16.2 17.6 18.7 14.9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (t === "QUIZ") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9.6 9.4a2.5 2.5 0 0 1 4.7.9c0 1.6-2.3 2-2.3 3.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="16.6" r="0.9" fill="currentColor" />
      </svg>
    );
  }
  if (t === "RATING") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M4 16h3v4H4zm6-5h3v9h-3zm6-6h3v15h-3z" fill="currentColor" />
      </svg>
    );
  }
  if (t === "RANKING") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M5 7h14M5 12h10M5 17h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (t === "OPEN_TEXT") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M5 6.5h14M5 12h10M5 17.5h7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (t === "WORD_CLOUD") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M7 15.5c-2 0-3.5-1.4-3.5-3.2 0-1.6 1.2-2.9 2.8-3.2C6.8 7.3 8.4 6 10.4 6c1.6 0 3 .8 3.7 2.1.4-.2.9-.3 1.4-.3 1.9 0 3.5 1.5 3.5 3.4 0 .3 0 .6-.1.9 1.2.4 2.1 1.5 2.1 2.9 0 1.7-1.4 3-3.1 3H7Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (t === "LEAD") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <rect x="5" y="3.5" width="14" height="17" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="9" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8.2 16.5c.7-1.7 2-2.6 3.8-2.6s3.1.9 3.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path d="M8 4.5h8v3.2a4 4 0 0 1-8 0V4.5Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M8 6.2H5.6A2.2 2.2 0 0 0 7.8 9.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M16 6.2h2.4A2.2 2.2 0 0 1 16.2 9.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 11.7v3.2M9.2 19.5h5.6M10.2 16.8h3.6v2.7h-3.6z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}
