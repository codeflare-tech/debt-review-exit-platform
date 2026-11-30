-- ============================================================
-- Add verified payment state to direct-EFT purchase orders and a
-- deduplication table for provider notifications (idempotency).
-- ============================================================
-- This migration is SAFE TO RE-RUN and safe to apply on any database
-- state: the PaymentNotification table, the verified payment columns on
-- PurchaseOrder and all indexes are guarded with IF NOT EXISTS / ADD
-- COLUMN IF NOT EXISTS. PurchaseOrder is created when missing (the
-- original "init" migration is stale and does not create it, while
-- schema.prisma models it). Run: npx prisma migrate deploy

-- 1. Ensure PurchaseOrder exists before we try to alter it.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'PurchaseOrder'
  ) THEN
    CREATE TABLE "PurchaseOrder" (
      "id"            TEXT NOT NULL,
      "reference"     TEXT NOT NULL,
      "packageId"     TEXT NOT NULL,
      "packageSlug"   TEXT,
      "packageName"   TEXT,
      "amountCents"   INTEGER,
      "currency"      TEXT NOT NULL DEFAULT 'ZAR',
      "customerName"  TEXT NOT NULL,
      "customerEmail" TEXT NOT NULL,
      "customerPhone" TEXT,
      "bankKey"       TEXT,
      "status"        TEXT NOT NULL DEFAULT 'awaiting_payment',
      "proofName"     TEXT,
      "notes"         TEXT,
      "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt"     TIMESTAMP(3) NOT NULL,
      "confirmedAt"   TIMESTAMP(3),
      "confirmedBy"   TEXT,
      CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
    );
  END IF;
END
$$;

-- 2. Verified payment state columns (only adds what is missing).
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "paymentProvider" TEXT;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "paymentReference" TEXT;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "providerPaymentId" TEXT;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "paymentAmountCents" INTEGER;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "paymentUpdatedAt" TIMESTAMP(3);

-- 3. Indexes on the base purchase order table.
CREATE UNIQUE INDEX IF NOT EXISTS "PurchaseOrder_paymentReference_key"
  ON "PurchaseOrder"("paymentReference");
CREATE INDEX IF NOT EXISTS "PurchaseOrder_paymentStatus_idx"
  ON "PurchaseOrder"("paymentStatus");

-- 4. Provider notification deduplication table.
CREATE TABLE IF NOT EXISTS "PaymentNotification" (
  "id"           TEXT NOT NULL,
  "reference"    TEXT NOT NULL,
  "providerId"   TEXT NOT NULL,
  "status"       TEXT NOT NULL,
  "amountCents"  INTEGER,
  "rawHash"      TEXT,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaymentNotification_providerId_status_key"
  ON "PaymentNotification"("providerId", "status");
CREATE INDEX IF NOT EXISTS "PaymentNotification_reference_idx"
  ON "PaymentNotification"("reference");
