-- Add verified payment state to direct-EFT purchase orders and a
-- deduplication table for provider notifications (idempotency).

ALTER TABLE "PurchaseOrder"
  ADD COLUMN "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "paymentProvider" TEXT,
  ADD COLUMN "paymentReference" TEXT,
  ADD COLUMN "providerPaymentId" TEXT,
  ADD COLUMN "paymentAmountCents" INTEGER,
  ADD COLUMN "paidAt" TIMESTAMP(3),
  ADD COLUMN "paymentUpdatedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "PurchaseOrder_paymentReference_key" ON "PurchaseOrder"("paymentReference");
CREATE INDEX "PurchaseOrder_paymentStatus_idx" ON "PurchaseOrder"("paymentStatus");

CREATE TABLE "PaymentNotification" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "amountCents" INTEGER,
  "rawHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "PaymentNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaymentNotification_providerId_status_key" ON "PaymentNotification"("providerId", "status");
CREATE INDEX "PaymentNotification_reference_idx" ON "PaymentNotification"("reference");
