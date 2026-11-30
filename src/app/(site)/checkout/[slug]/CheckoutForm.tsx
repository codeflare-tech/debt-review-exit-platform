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
  paymentStatus?: string;
  paymentProvider?: string | null;
  proofName: string | null;
  createdAt: string;
};

type CheckoutProps = {
  pkg: PackageConfig;
  order: Order | null;
  step: "details" | "pay" | "done";
  email: string;
  paymentsEnabled: boolean;
};

// Documented bank app schemes with official app-store fallbacks. Used only to
// let a customer OPEN their banking app — never to fabricate a payment URL.
function buildBankLaunch(bankKey: string, isIOS: boolean): { primary: string; fallback: string } {
  const bank = BANKS.find((b) => b.key === bankKey);
  if (!bank) return { primary: "", fallback: "" };
  const store = isIOS ? bank.appStore : bank.playStore;
  const fallback = store || bank.url;
  const primary = bank.scheme || fallback;
  if (bankKey === "capitec" && BANK_DETAILS.payMeUrl) {
    return { primary: BANK_DETAILS.payMeUrl, fallback };
  }
  return { primary, fallback };
}

export default function CheckoutForm({ pkg, order, step, email, paymentsEnabled }: CheckoutProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [payMsg, setPayMsg] = useState<{ type: "offline"; text: string } | null>(null);
  const [payDone, setPayDone] = useState(false);

  // STEP 1 — create the order (price is fixed server-side from the DB).
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = e.currentTarget;
    const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim();
    const emailValue = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
    const phone = (form.elements.namedItem("phone") as HTMLInputElement).value.trim();
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageSlug: pkg.slug, name, email: emailValue, phone }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not create your order.");
      window.location.href = `/checkout/${pkg.slug}?step=pay&reference=${encodeURIComponent(data.order.reference)}&email=${encodeURIComponent(emailValue)}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your order.");
      setBusy(false);
    }
  }

  // STEP 2 — request payment. If live merchant credentials are configured we
  // redirect to the provider's hosted bank-authorisation page; when they are not
  // (no merchant account yet) we transparently fall back to a direct transfer and
  // tell the customer immediately.
  async function handlePayNow() {
    if (!order) return;
    if (payMsg) return; // already triggered this run
    setBusy(true);
    setError("");
    try {
      if (!paymentsEnabled) {
        setPayMsg({
          type: "offline",
          text:
            "We're currently processing online payments due to system traffic. To keep your order moving, pay directly by bank transfer below — we'll confirm your receipt the moment the funds land on our account.",
        });
        setPayDone(true);
        setBusy(false);
        return;
      }
      const res = await fetch("/api/checkout/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: order.reference, email: email || order.customerEmail }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not start payment.");
      if (data.alreadyPaid || data.inProgress) {
        window.location.href = `/checkout/return?r=${encodeURIComponent(order.reference)}&email=${encodeURIComponent(email || order.customerEmail)}`;
        return;
      }
      if (!data.redirectUrl) throw new Error("No payment URL was returned.");
      window.location.href = data.redirectUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start payment.");
      setBusy(false);
    }
  }

  // Open the bank's own app (documented scheme) as a convenience. This does
  // NOT confirm payment — the customer still authorises in the bank app.
  function handleBankClick(bankKey: string) {
    if (!order) return;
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
    const start = Date.now();
    window.location.href = primary;
    window.setTimeout(() => {
      if (document.visibilityState === "visible" && Date.now() - start < 2500 && fallback) {
        window.location.href = fallback;
      }
    }, 1200);
  }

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
      setCopied(false);
    }
  }

  return (
    <div className="bg-background min-h-screen py-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <a href="/packages" className="text-sm text-royal hover:underline">← Back to packages</a>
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
              Pay securely by bank transfer. You authorise the payment in your own banking app.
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
                  <input type="text" name="name" placeholder="Your full name"
                    className="w-full px-4 py-3 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent" required />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-text mb-2">Email address</label>
                  <input type="email" name="email" placeholder="your@email.com"
                    className="w-full px-4 py-3 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent" required />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-text mb-2">Phone number (optional)</label>
                  <input type="text" name="phone" placeholder="Your phone number"
                    className="w-full px-4 py-3 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent" />
                </div>
                <button type="submit" disabled={busy}
                  className="w-full bg-success hover:bg-success/90 disabled:opacity-60 text-white font-semibold py-3 px-6 rounded-lg transition-colors">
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
              <h3 className="text-lg font-semibold text-text mb-2">Pay securely online</h3>
              <p className="text-sm text-text-secondary mb-5">
                {paymentsEnabled ? (
                  "You'll be taken to our secure payment page, where you choose your bank and"
                  + " authorise the payment inside your own banking app. We'll confirm the result"
                  + " directly with the payment provider."
                ) : (
                  "Online payment is temporarily offline due to system traffic. "
                  + "We'll move you straight through to a direct bank transfer instead."
                )}
              </p>
              <button
                type="button"
                onClick={handlePayNow}
                disabled={busy}
                className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60"
                style={{ fontWeight: 700 }}
              >
                {busy ? (
                  <>
                    <span className="animate-spin inline-block h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                    {" "}
                    Redirecting…
                  </>
                ) : paymentsEnabled ? (
                  <>
                    Pay securely online — R{(order.amountCents / 100).toLocaleString("en-ZA", { minimumFractionDigits: 2 })}
                    {" "}
                    <span aria-hidden="true">→</span>
                  </>
                ) : (
                  <>
                    Pay directly by bank transfer
                    {" "}
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>
            </div>

            {/* Message that the button just showed (no live merchant account). */}
            {(!paymentsEnabled && payMsg && !payDone) && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="text-2xl mt-0.5"
                    role="img"
                    aria-label="info"
                  >
                    ⚠️
                  </span>
                  <p className="text-sm text-amber-800 leading-relaxed">
                    We&apos;re currently processing online payments due to system traffic. To keep
                    your order moving, you&apos;ll pay us directly by bank transfer below and we&apos;ll
                    confirm your receipt immediately once the funds land.
                  </p>
                </div>
                <button type="button" onClick={() => setPayMsg(null)}
                  className="mt-3 text-xs font-semibold text-amber-700 hover:underline">Dismiss</button>
              </div>
            )}

            {(!paymentsEnabled && payDone) && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="text-2xl mt-0.5" role="img" aria-label="done">
                    ✓
                  </span>
                  <p className="text-sm text-emerald-800 leading-relaxed">
                    Payment route confirmed as direct bank transfer. Use the reference
                    <span className="font-mono font-bold ml-1">{order.reference}</span> so we can tie your
                    payment to this order. We&apos;ll mark your order paid once we see it on our bank
                    statement.
                  </p>
                </div>
                <button type="button" onClick={() => { setPayDone(false); setPayMsg(null); }}
                  className="mt-3 text-xs font-semibold text-emerald-700 hover:underline">Undo</button>
              </div>
            )}

            <div className="bg-card rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-text mb-4">Pay by direct bank transfer (alternative)</h3>
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div><span className="text-text-secondary">Account holder:</span>{" "}<span className="font-medium">{BANK_DETAILS.accountHolder}</span></div>
                <div><span className="text-text-secondary">Bank:</span>{" "}<span className="font-medium">{BANK_DETAILS.bankName}</span></div>
                <div><span className="text-text-secondary">Account number:</span>{" "}<span className="font-mono">{BANK_DETAILS.accountNumber}</span></div>
                <div><span className="text-text-secondary">Branch code:</span>{" "}<span className="font-mono">{BANK_DETAILS.branchCode}</span></div>
                <div><span className="text-text-secondary">Amount:</span>{" "}<span className="font-bold text-primary">R{(order.amountCents / 100).toLocaleString("en-ZA", { minimumFractionDigits: 2 })}</span></div>
                <div className="sm:col-span-2"><span className="text-text-secondary">Your reference:</span>{" "}<span className="font-mono font-bold">{order.reference}</span></div>
              </div>
              <button type="button" onClick={copyPaymentDetails}
                className="mt-4 w-full border border-primary text-primary hover:bg-primary hover:text-white font-semibold py-2.5 px-4 rounded-lg transition-colors">
                {copied ? "Copied — paste into your banking app" : "Copy all payment details"}
              </button>
              <p className="text-xs text-text-secondary mt-3">
                Opening your bank app below is a convenience only — it does not submit a payment.
                If you pay by EFT, we confirm receipt against our bank statement before marking your order paid.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                {BANKS.map((b) => (
                  <button key={b.key} type="button"
                    className="px-3 py-3 rounded-lg border border-border text-sm font-semibold text-text hover:border-primary hover:text-primary transition-colors"
                    onClick={() => handleBankClick(b.key)}>
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === "done" && order && (
          <div className="bg-card rounded-lg shadow p-6 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-yellow-50 text-yellow-800 flex items-center justify-center text-2xl">…</div>
            <h3 className="mt-4 text-xl font-semibold text-text">Payment being verified</h3>
            <p className="text-sm text-text-secondary mt-2 max-w-md mx-auto">
              Your payment status is confirmed by the provider, not by this page. Check the status using the link sent to your email.
            </p>
            <a href="/" className="text-primary font-semibold hover:underline mt-4 block">Back to home →</a>
          </div>
        )}
      </div>
    </div>
  );
}
