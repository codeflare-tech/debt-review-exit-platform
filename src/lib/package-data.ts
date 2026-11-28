// ============================================================
// DB-BACKED PACKAGE VIEW
// Maps Package rows to the public PackageConfig display shape.
// Used by the public packages page so admin edits go live.
// ============================================================

import { listPackagesWithFeatures } from "./data";
import { PACKAGES, type PackageConfig } from "./site-config";

type DbPackage = Awaited<ReturnType<typeof listPackagesWithFeatures>>[number];

function codeFor(index: number): "A" | "B" | "C" {
  return (["A", "B", "C"] as const)[index] ?? "C";
}

export async function getPublicPackages(): Promise<PackageConfig[]> {
  try {
    const rows = await listPackagesWithFeatures();
    if (rows.length === 0) return PACKAGES;
    return rows.map((p: DbPackage, i: number) => {
      const price = p.priceCents / 100;
      return {
        code: codeFor(i),
        slug: p.slug,
        name: p.name,
        tier: p.tier ?? (i === 1 ? "Most popular" : "Standard support"),
        price,
        priceLabel: `R${price.toLocaleString("en-ZA")}`,
        durationWeeks: p.targetServiceWeeks ?? 0,
        durationLabel: p.durationLabel ?? "",
        description: p.description ?? "",
        features: p.packageFeatures.map((f) => f.feature),
        featured: p.isFeatured,
      };
    });
  } catch {
    // If the DB is unavailable (e.g. static build without DB), fall back to
    // the checked-in canonical config so the site still renders.
    return PACKAGES;
  }
}
