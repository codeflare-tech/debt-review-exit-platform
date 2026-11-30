"use client";

import { useEffect, useState } from "react";

type StatusResponse = {
  ok: boolean;
  status?: string;
  packageSlug?: string;
  amountCents?: number;
  error?: string;
};

const LABELS: Record<string, { title: string; body: string; tone: string }> = {
  PENDING: { title: "Waiting for payment", body: "Your payment has not been started yet.", tone: "amber" },
  INITIATED: { title: "Payment started", body: "Complete authorisation in your banking app. We are waiting for confirmation.", tone: "amber" },
  PROCESSING: { title: "Processing your payment", body: "The bank is confirming your payment. This can take a few moments.", tone: "amber" },
  PAID: { title: "Payment received", body: "Thank you. Your payment has been verified and your order is confirmed.", tone: "green" },
  FAILED: { title: "Payment failed", body: "Your bank could not complete the payment. No money was taken. Please try again.", tone: "red" },
  CANCELLED: { title: "Payment cancelled", body: "You cancelled the payment at the bank. No money was taken.", tone: "red" },
  EXPIRED: { title: "Payment expired", body: "The payment request expired. Please start a new payment.", tone: "red" },
};

const TERMINAL = new Set(["PAID", "FAILED", "CANCELLED", "EXPIRED"]);

export default function CheckoutReturn() {
  const [state, setState] = useState<{ status: string; slug: string; error?: string } | null>(null);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      const p = new URLSearchParams(window.location.search);
      const reference = p.get("r") ?? "";
      const email = p.get("email") ?? "";
      try {
        const res = await fetch(`/api/checkout/status?r=${encodeURIComponent(reference)}&email=${encodeURIComponent(email)}`, { cache: "no-store" });
        const data = (await res.json()) as StatusResponse;
        if (!active) return;
        if (!data.ok) {
          setState({ status: "ERROR", slug: "", error: data.error ?? "Could not check payment." });
          return;
        }
        const status = data.status ?? "PENDING";
        setState({ status, slug: data.packageSlug ?? "" });
        if (!TERMINAL.has(status)) timer = setTimeout(load, 3000);
      } catch {
        if (active) setState({ status: "PROCESSING", slug: "" });
        if (active) timer = setTimeout(load, 4000);
      }
    }
    load();
    return () => { active = false; clearTimeout(timer); };
  }, []);

  const info = state ? (LABELS[state.status] ?? LABELS.PROCESSING) : LABELS.PROCESSING;
  const busy = !state || !TERMINAL.has(state.status);

  return (
    <div className="bg-background min-h-screen py-12">
      <div className="max-w-xl mx-auto px-4 sm:px-6 text-center">
        <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center text-2xl ${
          info.tone === "green" ? "bg-teal-50 text-teal" :
          info.tone === "red" ? "bg-red-50 text-red-700" : "bg-yellow-50 text-yellow-800"
        }`}>
          {busy ? <span className="animate-spin inline-block h-6 w-6 border-2 border-current border-t-transparent rounded-full" /> :
           info.tone === "green" ? "✓" : "!"}
        </div>
        <h1 className="mt-6 text-2xl font-heading font-bold text-primary">{info.title}</h1>
        <p className="mt-2 text-sm text-text-secondary">{state?.error ?? info.body}</p>
        {state?.status === "PAID" && (
          <a href="/" className="mt-6 inline-block text-primary font-semibold hover:underline">Back to home →</a>
        )}
        {(state?.status === "FAILED" || state?.status === "CANCELLED" || state?.status === "EXPIRED") && state.slug && (
          <a href={`/checkout/${state.slug}`} className="mt-6 inline-block bg-primary text-white font-semibold py-3 px-6 rounded-lg hover:bg-primary/90">
            Try again
          </a>
        )}
        <p className="mt-8 text-xs text-text-secondary">
          Status is confirmed by the payment provider, not by this page.
        </p>
      </div>
    </div>
  );
}
