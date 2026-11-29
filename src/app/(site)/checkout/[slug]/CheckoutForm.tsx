"use client";

import { useState } from "react";
import { BANKS, BANK_DETAILS, type PackageConfig } from "@/lib/site-config";

export type Order = {
  reference: string;
  packageName: string;
  amountCents: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  bankKey: string | null;
  status: string;
  proofName: string | null;
  createdAt: string;
};

type CheckoutProps = {
  pkg: PackageConfig;
  order: Order | null;
  step: "details" | "pay" | "done";
};

// Build a real "open the banking app" target. We do NOT fabricate payment URLs
// (banks reject those). On mobile we try the bank's app scheme; if the app is
// not installed we fall back to its official app-store listing. On desktop we
// open the bank's website. The customer pays using the EFT details shown.
function buildBankLaunch(bankKey: string, isIOS: boolean): { primary: string; fallback: string } {
  const bank = BANKS.find((b) => b.key === bankKey);
  if (!bank) return { primary: "", fallback: "" };
  const store = isIOS ? bank.appStore : bank.playStore;
  const fallback = store || bank.url;
  const primary = bank.scheme || fallback;
  // A real Capitec PayMe link, when configured, is the one genuine pre-filled
  // payment hand-off. It is generated inside the Capitec app by the merchant.
  if (bankKey === "capitec" && BANK_DETAILS.payMeUrl) {
    return { primary: BANK_DETAILS.payMeUrl, fallback };
  }
  return { primary, fallback };
}

export default function CheckoutForm({ pkg, order, step }: CheckoutProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Step 1 — create the order, then move to the payment step.
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = e.currentTarget;
    const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim();
    const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
    const phone = (form.elements.namedItem("phone") as HTMLInputElement).value.trim();
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageSlug: pkg.slug, name, email, phone }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not create your order.");
      window.location.href = `/checkout/${pkg.slug}?step=pay&reference=${data.order.reference}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your order.");
      setBusy(false);
    }
  }

  // Step 2 — hand off into the banking app. On mobile we try the app scheme and
  // fall back to the app store if it does not open; on desktop we open the
  // bank's website. The EFT details are shown for the customer to complete.
  function handleBankClick(bankKey: string) {
    if (!order) return;

    // Record the chosen bank (best effort — never blocks the redirect).
    fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: order.reference, bankKey }),
    }).catch(() => {});

    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/i.test(ua);
    const isMobile = isIOS || /Android|Mobi/i.test(ua);
    const { primary, fallback } = buildBankLaunch(bankKey, isIOS);
    if (!primary) return;

    if (!isMobile) {
      window.open(fallback === primary ? primary : fallback, "_blank", "noopener,noreferrer");
      return;
    }

    // Try the app first. If the app is not installed the page stays visible,
    // so send the customer to the official app listing instead.
    const start = Date.now();
    window.location.href = primary;
    window.setTimeout(() => {
      const elapsed = Date.now() - start;
      if (document.visibilityState === "visible" && elapsed < 2500 && fallback) {
        window.location.href = fallback;
      }
    }, 1200);
  }

  // Copy the EFT details to the clipboard for pasting into the banking app.
  async function copyPaymentDetails() {
    if (!order) return;
    const amount = (order.amountCents / 100).toFixed(2);
    const text = [
      `Bank: ${BANK_DETAILS.bankName}`,
      `Account holder: ${BANK_DETAILS.accountHolder}`,
      `Account number: ${BANK_DETAILS.accountNumber}`,
      `Branch code: ${BANK_DETAILS.branchCode}`,
      `Amount: R${amount}`,
      `Reference: ${order.reference}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be blocked; the details remain visible on screen.
      setCopied(false);
    }
  }

  // Step 3 — tell the server the transfer was made.
  async function confirmPaid() {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      await fetch(`/api/orders/${encodeURIComponent(order.reference)}/proof`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proofName: "payment confirmed by client" }),
      });
    } catch {
      // Server may be unavailable locally; still let the client finish.
    }
    window.location.href = `/checkout/${pkg.slug}?step=done&reference=${order.reference}`;
  }

  return (
    <div className="bg-background min-h-screen py-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <a href="/packages" className="text-sm text-royal hover:underline">
          ← Back to packages
        </a>
        <h1 className="mt-6 text-3xl font-heading font-bold text-primary">Complete your purchase</h1>

        <div className="mt-6">
          <div className="bg-card rounded-lg shadow p-6">
            <div className="border-b border-border/60 pb-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-primary text-white">
                Package {pkg.code}
              </span>
              <h2 className="mt-2 text-xl font-semibold text-text">{pkg.name}</h2>
              <p className="text-sm text-text-secondary mt-1">{pkg.description}</p>
            </div>
            <div className="flex items-baseline justify-between py-3">
              <span className="text-sm text-text-secondary">Total to pay</span>
              <span className="text-3xl font-heading font-bold text-primary">
                R{pkg.price.toLocaleString("en-ZA")}
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-2">
              Payable by direct bank transfer or your banking app. Confirmation will be emailed to
              the address you provide below.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
            {error}
          </div>
        )}

        {step === "details" && (
          <div className="mt-6">
            <div className="bg-card rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-text mb-4">Your Details</h3>
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-text mb-2">Full name</label>
                  <input
                    type="text"
                    name="name"
                    placeholder="Your full name"
                    className="w-full px-4 py-3 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                    required
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-text mb-2">Email address</label>
                  <input
                    type="email"
                    name="email"
                    placeholder="your@email.com"
                    className="w-full px-4 py-3 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                    required
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-text mb-2">Phone number (optional)</label>
                  <input
                    type="text"
                    name="phone"
                    placeholder="Your phone number"
                    className="w-full px-4 py-3 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-success hover:bg-success/90 disabled:opacity-60 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  {busy ? "Creating your order…" : "Continue to payment →"}
                </button>
              </form>
            </div>
          </div>
        )}

        {step === "pay" && order && (
          <div className="mt-6 space-y-6">
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <p className="text-sm text-yellow-800">
                <strong className="font-semibold">Order Reference:</strong>{" "}
                <span className="font-mono">{order.reference}</span>
              </p>
            </div>

            <div className="bg-card rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-text mb-4">1. Pay by Bank Transfer (EFT)</h3>
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-text-secondary">Account holder:</span>{" "}
                  <span className="font-medium">{BANK_DETAILS.accountHolder}</span>
                </div>
                <div>
                  <span className="text-text-secondary">Bank:</span>{" "}
                  <span className="font-medium">{BANK_DETAILS.bankName}</span>
                </div>
                <div>
                  <span className="text-text-secondary">Account number:</span>{" "}
                  <span className="font-mono">{BANK_DETAILS.accountNumber}</span>
                </div>
                <div>
                  <span className="text-text-secondary">Branch code:</span>{" "}
                  <span className="font-mono">{BANK_DETAILS.branchCode}</span>
                </div>
                <div>
                  <span className="text-text-secondary">Amount:</span>{" "}
                  <span className="font-bold text-primary">
                    R{(order.amountCents / 100).toLocaleString("en-ZA", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-text-secondary">Your reference:</span>{" "}
                  <span className="font-mono font-bold">{order.reference}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={copyPaymentDetails}
                className="mt-4 w-full border border-primary text-primary hover:bg-primary hover:text-white font-semibold py-2.5 px-4 rounded-lg transition-colors"
              >
                {copied ? "Copied — paste into your banking app" : "Copy all payment details"}
              </button>
            </div>

            <div className="bg-card rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-text mb-4">2. Open your Banking App</h3>
              <p className="text-sm text-text-secondary mb-4">
                Tap your bank to open its app on your phone. On a desktop it opens the bank&apos;s
                website. Your payment details are not pre-filled — use the{" "}
                <strong className="font-semibold">Copy all payment details</strong> button above,
                then paste them into the app and authorise the transfer.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {BANKS.map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    className={`px-3 py-3 rounded-lg border text-sm font-semibold transition-colors ${
                      order.bankKey === b.key
                        ? "border-primary bg-primary text-white"
                        : "border-border hover:border-primary hover:text-primary"
                    }`}
                    onClick={() => handleBankClick(b.key)}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-card rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-text mb-4">3. Done the Transfer?</h3>
              <p className="text-sm text-text-secondary mb-4">
                Let us know so we can match and confirm your payment.
              </p>
              <button
                type="button"
                disabled={busy}
                className="bg-success hover:bg-success/90 disabled:opacity-60 text-white font-semibold py-3 px-6 rounded-lg"
                onClick={confirmPaid}
              >
                I&apos;ve paid — notify Debt Review Exit
              </button>
            </div>
          </div>
        )}

        {step === "done" && order && (
          <div className="bg-card rounded-lg shadow p-6 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-teal-50 text-teal flex items-center justify-center text-2xl">
              ✓
            </div>
            <h3 className="mt-4 text-xl font-semibold text-text">Payment submitted</h3>
            <p className="text-sm text-text-secondary mt-2 max-w-md mx-auto">
              Thank you. Your payment is awaiting confirmation.
            </p>
            <a href="/" className="text-primary font-semibold hover:underline mt-4 block">
              Back to home →
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
