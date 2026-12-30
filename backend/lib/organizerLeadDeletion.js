/**
 * JUR.4.2 — suppression unitaire d’un contact par l’organisateur.
 * N’efface pas les votes ni les résultats. Isolation par event.userId.
 */

const CONFIRM_PHRASE = "supprimer ce contact";

function normalizePhrase(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/**
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {{ leadId: string; userId: string; confirmPhrase?: string; eventId?: string | null }} input
 */
async function deleteOrganizerLead(prisma, input) {
  const leadId = String(input.leadId || "").trim();
  const userId = String(input.userId || "").trim();
  const eventId = input.eventId ? String(input.eventId).trim() : "";
  if (!leadId || !userId) {
    return { ok: false, status: 400, error: "Contact introuvable." };
  }
  const expected = normalizePhrase(CONFIRM_PHRASE);
  if (normalizePhrase(input.confirmPhrase) !== expected) {
    return {
      ok: false,
      status: 400,
      error: `Confirmation incorrecte. Saisissez exactement : « ${CONFIRM_PHRASE} ».`,
      code: "CONFIRM_REQUIRED",
    };
  }

  const lead = await prisma.leadCapture.findFirst({
    where: {
      id: leadId,
      ...(eventId ? { eventId } : {}),
      event: { userId },
    },
    select: { id: true, eventId: true, pollId: true },
  });
  if (!lead) {
    return { ok: false, status: 404, error: "Contact introuvable." };
  }

  await prisma.leadCapture.delete({ where: { id: lead.id } });
  return { ok: true, deletedId: lead.id, eventId: lead.eventId, pollId: lead.pollId };
}

module.exports = {
  CONFIRM_PHRASE,
  deleteOrganizerLead,
};
