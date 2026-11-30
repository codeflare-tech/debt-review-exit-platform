// ============================================================
// Payment provider configuration (server-only).
// Ozow = South African instant-EFT with a hosted bank-authorisation
// page (Pay by Bank). No bank credentials are ever handled here.
// ============================================================

export type PaymentStatus =
  | "PENDING"
  | "INITIATED"
  | "PROCESSING"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED";

export const PAYMENT_STATUSES: PaymentStatus[] = [
  "PENDING", "INITIATED", "PROCESSING", "PAID", "FAILED", "CANCELLED", "EXPIRED",
];

export type OzowConfig = {
  apiKey: string;
  privateKey: string;
  siteCode: string;
  isTest: boolean;
  apiBase: string;
  origin: string;
};

/**
 * Returns null when Ozow is not configured. The checkout then stays on the
 * manual EFT path so we never present a broken payment button.
 */
export function getOzowConfig(): OzowConfig | null {
  const apiKey = process.env.OZOW_API_KEY?.trim() ?? "";
  const privateKey = process.env.OZOW_PRIVATE_KEY?.trim() ?? "";
  const siteCode = process.env.OZOW_SITE_CODE?.trim() ?? "";
  if (!apiKey || !privateKey || !siteCode) return null;
  const isTest = (process.env.OZOW_IS_TEST ?? "false").toLowerCase() === "true";
  const apiBase = (process.env.OZOW_API_BASE ?? (isTest
    ? "https://stagingapi.ozow.com"
    : "https://api.ozow.com")).replace(/\/$/, "");
  const origin = (process.env.APP_ORIGIN ?? "http://localhost:3000").replace(/\/$/, "");
  return { apiKey, privateKey, siteCode, isTest, apiBase, origin };
}

export function paymentsEnabled(): boolean {
  return getOzowConfig() !== null;
}
