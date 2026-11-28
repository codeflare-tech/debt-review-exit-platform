"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type FooterPackage = { code: string; name: string; priceLabel: string };

// Static fallback matches the canonical config so the footer is never blank.
const FALLBACK: FooterPackage[] = [
  { code: "A", name: "Standard", priceLabel: "R4,500" },
  { code: "B", name: "Comprehensive", priceLabel: "R7,800" },
  { code: "C", name: "Premium", priceLabel: "R12,500" },
];

export function FooterPackages() {
  const [packages, setPackages] = useState<FooterPackage[]>(FALLBACK);

  useEffect(() => {
    let active = true;
    fetch("/api/packages", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d?.ok || !Array.isArray(d.packages)) return;
        const mapped = d.packages.map((p: Record<string, unknown>, i: number) => ({
          code: String.fromCharCode(65 + i),
          name: String(p.name),
          priceLabel: `R${Number(p.price).toLocaleString("en-ZA")}`,
        }));
        setPackages(mapped);
      })
      .catch(() => { /* keep fallback */ });
    return () => { active = false; };
  }, []);

  return (
    <>
      {packages.map((p) => (
        <li key={p.code}>
          <Link href={`/packages#package-${p.code}`} className="hover:text-white transition-colors">
            Package {p.code} — {p.name} ({p.priceLabel})
          </Link>
        </li>
      ))}
    </>
  );
}
