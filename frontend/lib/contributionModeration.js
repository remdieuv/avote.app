/**
 * MOD.1 — visibilité de la modération publique (nuage de mots, texte libre public).
 * Compteurs = éléments réellement modérables (termes distincts pour le nuage).
 */

/**
 * @param {unknown} poll
 */
export function pollHasPublicContributionModeration(poll) {
  const type = String(poll?.type || "")
    .trim()
    .toUpperCase();
  if (type === "WORD_CLOUD") return true;
  if (type === "OPEN_TEXT") return poll?.openTextPublic === true;
  return false;
}

/**
 * @param {unknown} poll
 * @returns {number | null} null si la question n’a pas de modération publique
 */
export function pendingPublicModerationCount(poll) {
  if (!pollHasPublicContributionModeration(poll)) return null;
  const type = String(poll?.type || "")
    .trim()
    .toUpperCase();
  if (type === "WORD_CLOUD") {
    const raw = poll?.wordCloudResults?.pendingCount;
    return Number.isFinite(Number(raw)) ? Math.max(0, Number(raw)) : 0;
  }
  const raw = poll?.openTextResults?.pendingCount;
  return Number.isFinite(Number(raw)) ? Math.max(0, Number(raw)) : 0;
}

/**
 * @param {number | null | undefined} pendingCount
 */
export function moderateRegieButtonLabel(pendingCount) {
  const n = Math.max(0, Number(pendingCount) || 0);
  return `Modérer (${n} en attente)`;
}

/**
 * @param {unknown} poll
 * @param {Record<string, unknown> | null | undefined} summary
 */
export function moderationFilterCounts(poll, summary) {
  const type = String(poll?.type || "")
    .trim()
    .toUpperCase();
  const src =
    summary && typeof summary === "object"
      ? summary
      : type === "WORD_CLOUD"
        ? poll?.wordCloudResults || {}
        : poll?.openTextResults || {};
  if (type === "WORD_CLOUD") {
    const pending = Math.max(0, Number(src.pendingCount) || 0);
    const approved = Math.max(0, Number(src.approvedTermCount) || 0);
    const hidden = Math.max(0, Number(src.hiddenCount) || 0);
    const distinct = Math.max(
      0,
      Number(src.distinctCount) || pending + approved + hidden,
    );
    return { all: distinct, pending, approved, hidden };
  }
  const pending = Math.max(0, Number(src.pendingCount) || 0);
  const approved = Math.max(0, Number(src.approvedCount) || 0);
  const hidden = Math.max(0, Number(src.hiddenCount) || 0);
  const total = Math.max(
    0,
    Number(src.contributionCount) || pending + approved + hidden,
  );
  return { all: total, pending, approved, hidden };
}

/**
 * @param {unknown} poll
 */
export function publicModerationIntro(poll) {
  const type = String(poll?.type || "")
    .trim()
    .toUpperCase();
  if (type === "WORD_CLOUD") {
    return "Approuvez les termes que vous souhaitez afficher dans le nuage public. Les termes masqués ne seront pas visibles par les participants.";
  }
  return "Approuvez les contributions que vous souhaitez afficher dans les résultats publics. Les contributions masquées ne seront pas visibles par les participants.";
}

/**
 * Termes réellement publiables pour l’aperçu « Résultats publics ».
 * N’utilise jamais la page de modération (`terms` filtrés / tous statuts).
 * @param {unknown} pollResults
 * @param {Record<string, unknown> | null | undefined} contributionsPayload
 */
export function organizerPublicWordCloudTerms(pollResults, contributionsPayload) {
  const fromPayload = Array.isArray(contributionsPayload?.publicTerms)
    ? contributionsPayload.publicTerms
    : null;
  const fromPoll = Array.isArray(pollResults?.terms) ? pollResults.terms : [];
  const source = fromPayload || fromPoll;
  return source.filter((term) => {
    const status = String(term?.status || "APPROVED").toUpperCase();
    return status === "APPROVED";
  });
}

/**
 * Première page organisateur déjà présente sur le GET événement (termPage).
 * @param {unknown} poll
 * @param {string} filter
 */
export function seedWordCloudTermsFromPoll(poll, filter) {
  const page = poll?.wordCloudResults?.termPage;
  if (!Array.isArray(page)) return null;
  if (!filter || filter === "ALL") return page;
  return page.filter((term) => String(term?.status || "") === filter);
}

/**
 * @param {{
 *   loadStatus: "idle" | "loading" | "ready" | "error";
 *   hasLoadedOnce: boolean;
 *   visibleCount: number;
 *   recordedCount: number;
 *   filter: string;
 *   wordCloud?: boolean;
 * }} input
 * @returns {string | null}
 */
export function contributionListStatusMessage(input) {
  const visibleCount = Math.max(0, Number(input?.visibleCount) || 0);
  if (visibleCount > 0) return null;
  const hasLoadedOnce = input?.hasLoadedOnce === true;
  const loadStatus = input?.loadStatus || "idle";
  if (loadStatus === "error" && !hasLoadedOnce) {
    return "Impossible de récupérer les contributions. Réessayez.";
  }
  if (!hasLoadedOnce && (loadStatus === "loading" || loadStatus === "idle")) {
    return "Chargement des contributions…";
  }
  const recordedCount = Math.max(0, Number(input?.recordedCount) || 0);
  if (recordedCount <= 0) return "Aucune contribution reçue.";
  const filter = String(input?.filter || "ALL");
  if (filter !== "ALL") {
    return input?.wordCloud
      ? "Aucun terme ne correspond au filtre sélectionné."
      : "Aucune contribution ne correspond au filtre sélectionné.";
  }
  return input?.wordCloud
    ? "Aucun terme à afficher pour le moment."
    : "Aucune contribution à afficher pour le moment.";
}
