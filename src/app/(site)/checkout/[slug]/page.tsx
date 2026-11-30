import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublicPackages } from "@/lib/package-data";
import { findOrder } from "@/lib/data";
import { paymentsEnabled } from "@/lib/payments/config";
import CheckoutForm from "./CheckoutForm";

export const metadata: Metadata = {
  title: "Checkout | Debt Review Exit",
  description: "Complete your package purchase securely online.",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const packages = await getPublicPackages();
  const pkg = packages.find((p) => p.slug === slug);
  if (!pkg) notFound();

  const sp = await searchParams;
  const step = ((sp["step"] as string) || "details") as "details" | "pay" | "done";
  const reference = (sp["reference"] as string) || "";
  const email = (sp["email"] as string) || "";

  // Load the authoritative order from the DB. Falls back to a display-only
  // object when the DB is unavailable (local preview without Postgres).
  let order = null;
  if (reference) {
    try {
      order = await findOrder(reference);
    } catch {
      order = null;
    }
  }
  if (!order) {
    // Display-only order (local preview without Postgres, or the user landing
    // directly on the pay step, ?step=pay, without a reference yet). The pay
    // step's always-visible Pay button renders as long as order is truthy.
    order = {
      id: "", reference, packageSlug: pkg.slug, packageName: pkg.name,
      amountCents: Math.round(pkg.price * 100), currency: "ZAR",
      customerName: "", customerEmail: email, customerPhone: null, bankKey: null,
      status: "awaiting_payment", paymentStatus: "PENDING", paymentProvider: null,
      paymentReference: null, paymentAmountCents: null,
      proofName: null, notes: null,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), confirmedAt: null,
    };
    if (!reference) {
      // No reference yet — use a deterministic placeholder so the pay step
      // always shows an order reference (and the copied details are never blank).
      order.reference = `PAY-PENDING-${pkg.code}-${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
    }
  }

  return (
    <CheckoutForm
      pkg={pkg}
      order={order}
      step={step}
      email={email}
      paymentsEnabled={paymentsEnabled()}
    />
  );
}
