-- AV-287 — URL facture hébergée Stripe (preuve de paiement). Additif.

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "hostedInvoiceUrl" TEXT;
