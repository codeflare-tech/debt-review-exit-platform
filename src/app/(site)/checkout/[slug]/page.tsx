import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublicPackages } from "@/lib/package-data";
import CheckoutForm, { type Order } from "./CheckoutForm";

export const metadata: Metadata = {
  title: "Checkout | Debt Review Exit",
  description: "Complete your package purchase by direct bank transfer.",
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

  // pkg.price is in rand; store cents for consistent display.
  let order: Order | null = null;
  if (reference) {
    order = {
      reference,
      packageName: pkg.name,
      amountCents: Math.round(pkg.price * 100),
      currency: "ZAR",
      customerName: "",
      customerEmail: "",
      customerPhone: null,
      bankKey: null,
      status: "pending",
      proofName: null,
      createdAt: new Date().toISOString(),
    };
  }

  return <CheckoutForm pkg={pkg} order={order} step={step} />;
}
