// ============================================================
// SEED / SYNC CANONICAL PACKAGES
// Aligns the Package table with the canonical site-config values:
//   Standard     R4,500   / 3 months
//   Comprehensive R7,800  / 3 weeks
//   Premium      R12,500  / Less than 7 days
// Safe to re-run: upserts by slug.
// ============================================================
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

const CANONICAL = [
  {
    slug: "standard",
    name: "Standard",
    tier: "Essential support",
    priceCents: 450000,
    targetServiceWeeks: 12,
    durationLabel: "3 months",
    sortOrder: 1,
    isFeatured: false,
    description: "A structured, professionally guided exit process for straightforward cases.",
    features: [
      "Initial eligibility assessment", "Review of client documents", "Case file preparation",
      "Appropriate legal process guidance", "Case manager allocation", "Application progress tracking",
      "Standard customer support", "Progress notifications", "Completion documentation where applicable",
    ],
  },
  {
    slug: "comprehensive",
    name: "Comprehensive",
    tier: "Most popular",
    priceCents: 780000,
    targetServiceWeeks: 3,
    durationLabel: "3 weeks",
    sortOrder: 2,
    isFeatured: true,
    description: "End-to-end management with closer support and document handling.",
    features: [
      "Everything in Standard", "Priority case manager allocation", "Comprehensive document review & preparation",
      "Bureau discrepancy investigation support", "Dedicated communication channel", "Weekly progress updates",
      "Assisted completion verification", "Post-completion support period",
    ],
  },
  {
    slug: "premium",
    name: "Premium",
    tier: "White-glove",
    priceCents: 1250000,
    targetServiceWeeks: 0,
    durationLabel: "Less than 7 days",
    sortOrder: 3,
    isFeatured: false,
    description: "Personalised, high-touch assistance for complex or time-sensitive matters.",
    features: [
      "Everything in Comprehensive", "Senior case manager", "Same-day document turnaround where possible",
      "Direct legal-process liaison", "Tailored case strategy", "Dedicated support contact",
      "Completion & bureau-follow-up assistance", "Discretionary aftercare",
    ],
  },
];

async function main() {
  for (const p of CANONICAL) {
    const existing = await prisma.package.findUnique({ where: { slug: p.slug } });
    let id: string;
    if (existing) {
      id = existing.id;
      await prisma.package.update({
        where: { slug: p.slug },
        data: {
          name: p.name, tier: p.tier, priceCents: p.priceCents,
          targetServiceWeeks: p.targetServiceWeeks, durationLabel: p.durationLabel,
          sortOrder: p.sortOrder, isFeatured: p.isFeatured, description: p.description,
          currency: "ZAR", status: "active",
        },
      });
      // replace features
      await prisma.packageFeature.deleteMany({ where: { packageId: id } });
    } else {
      id = crypto.randomUUID();
      await prisma.package.create({
        data: {
          id, slug: p.slug, name: p.name, tier: p.tier, priceCents: p.priceCents,
          targetServiceWeeks: p.targetServiceWeeks, durationLabel: p.durationLabel,
          sortOrder: p.sortOrder, isFeatured: p.isFeatured, description: p.description,
          currency: "ZAR", status: "active",
        },
      });
    }
    for (let i = 0; i < p.features.length; i++) {
      await prisma.packageFeature.create({
        data: { id: crypto.randomUUID(), packageId: id, feature: p.features[i], sortOrder: i + 1 },
      });
    }
    console.log(`Upserted ${p.slug} (${id})`);
  }
  // Remove any legacy packages not in canonical set (standard/priority/express era)
  const removed = await prisma.package.deleteMany({ where: { slug: { notIn: CANONICAL.map((c) => c.slug) } } });
  console.log(`Removed ${removed.count} legacy package(s)`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
