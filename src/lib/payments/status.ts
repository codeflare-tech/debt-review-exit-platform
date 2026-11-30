// ============================================================
// Maps Ozow transaction statuses to our payment state machine.
// Unknown values are never guessed at — they stay PROCESSING.
// ============================================================
import type { PaymentStatus } from "./config";

export function mapOzowStatus(status: string): PaymentStatus {
  switch (status) {
    case "Complete": return "PAID";
    case "Cancelled": return "CANCELLED";
    case "Error":
    case "Abandoned": return "FAILED";
    case "Pending":
    case "PendingInvestigation": return "PROCESSING";
    default: return "PROCESSING";
  }
}

// Terminal states cannot be overwritten by a late/out-of-order notification.
export function isTerminal(status: PaymentStatus): boolean {
  return status === "PAID" || status === "FAILED" ||
         status === "CANCELLED" || status === "EXPIRED";
}
