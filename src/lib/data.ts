// ============================================================
// DATA-ACCESS LAYER
// Typed Prisma queries. Field names match schema.prisma exactly.
// ============================================================

import { PrismaClient, Prisma, RoleSlug as PrismaRoleSlug, type Prisma as PrismaNamespace } from "@prisma/client";
import { RoleSlug, PermissionSlug, UserPrimary } from "@/types";
import prisma from "./prisma";

const prismaClient = prisma as PrismaClient;

// ---- Core RFC 4122 UUID generator (used by create() calls that require @id without @default) ----
function uid(): string {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return require("crypto").randomUUID();
}
const uid$1 = uid;

// ---- Auth ----
export async function findUserByEmail(email: string) {
  return prismaClient.user.findUnique({
    where: { email },
    select: {
      id: true, email: true, fullName: true, roleId: true,
      isEmailVerified: true, isEmailConfirmed: true, isPhoneVerified: true,
      isTwoFactorEnabled: true, isActive: true, isSuspended: true,
      failedLoginCount: true, lockoutUntil: true, passwordHash: true,
    },
  });
}

export async function findUserById(id: string) {
  return prismaClient.user.findUnique({
    where: { id },
    select: {
      id: true, email: true, fullName: true, roleId: true,
      isEmailVerified: true, isEmailConfirmed: true, isPhoneVerified: true,
      isTwoFactorEnabled: true, isActive: true, isSuspended: true,
      failedLoginCount: true, lockoutUntil: true, passwordHash: true,
    },
  });
}

export async function createUser(input: {
  email: string; passwordHash: string; fullName: string; roleSlug: RoleSlug;
}) {
  return prismaClient.user.create({
    data: {
      id: uid(),
      email: input.email,
      passwordHash: input.passwordHash,
      fullName: input.fullName,
      roleId: input.roleSlug as PrismaRoleSlug,
      isEmailVerified: true,
      isEmailConfirmed: true,
      isPhoneVerified: false,
      isActive: true,
      isSuspended: false,
      failedLoginCount: 0,
      lockoutUntil: null,
    },
  });
}

export async function updateUser(id: string, data: Partial<{
  isActive: boolean; isSuspended: boolean; email: string; fullName: string;
}>) {
  return prismaClient.user.update({ where: { id }, data });
}

// ---- Roles & permissions (RBAC) ----
export async function findRoleBySlug(slug: PrismaRoleSlug) {
  return prismaClient.role.findUnique({ where: { slug } });
}

export async function findRoleById(id: string) {
  return prismaClient.role.findUnique({ where: { id } });
}

export async function findPermissionBySlug(slug: PermissionSlug) {
  return prismaClient.permission.findUnique({ where: { slug } });
}

export async function listRoles() {
  return prismaClient.role.findMany({ orderBy: { name: "asc" } });
}

export async function listPermissions() {
  return prismaClient.permission.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
}

// ---- Applications ----
export async function findApplication(id: string) {
  return prismaClient.application.findUnique({ where: { id } });
}

export async function findApplicationByUserId(userId: string, statusId?: string) {
  return prismaClient.application.findMany({
    where: { userId, ...(statusId ? { statusId } : {}) },
    orderBy: { createdAt: "desc" },
    include: { eligibilityAssessments: true },
  });
}

export async function countApplicationsByUser(userId: string) {
  return prismaClient.application.count({ where: { userId } });
}

export async function updateApplicationStatus(id: string, statusId: string) {
  return prismaClient.application.update({
    where: { id },
    data: { statusId, statusHistory: { create: { id: crypto.randomUUID(), statusId } } },
  });
}

// ---- Case management (CaseAssignment) ----
export async function findCaseAssignment(id: string) {
  return prismaClient.caseAssignment.findUnique({ where: { id } });
}

export async function findCaseAssignmentByApplicationId(applicationId: string) {
  return prismaClient.caseAssignment.findUnique({ where: { applicationId } });
}

export async function listCaseAssignments() {
  return prismaClient.caseAssignment.findMany({ orderBy: { createdAt: "desc" } });
}

export async function createCaseAssignment(input: { applicationId: string; staffId: string; status?: string }) {
  return prismaClient.caseAssignment.create({
    data: {
      id: crypto.randomUUID(),
      applicationId: input.applicationId,
      staffId: input.staffId,
      status: input.status ?? "active",
    },
  });

}

export async function updateCaseAssignment(id: string, data: Partial<{ status: string; notes: string }>) {
  return prismaClient.caseAssignment.update({ where: { id }, data });
}

// ---- Documents ----
export async function uploadDocument(input: {
  applicationId: string; clientId: string; categoryId: string; fileName: string; originalName: string; mimeType: string; sizeBytes: number; sha256: string;
}) {
  return prismaClient.document.create({
    data: {
      id: crypto.randomUUID(),
      applicationId: input.applicationId, clientId: input.clientId, categoryId: input.categoryId,
      fileName: input.fileName, originalName: input.originalName, mimeType: input.mimeType,
      sizeBytes: input.sizeBytes, sha256: input.sha256,
      storageKey: input.fileName.replace(/[^a-zA-Z0-9-]/g, "_"),
      reviewState: "pending_review", version: 1,
    },
  });

}

export async function listDocuments() {
  return prismaClient.document.findMany({
    orderBy: { uploadedAt: "desc" },
    include: { category: true },
  });
}

export async function findDocument(id: string) {
  return prismaClient.document.findUnique({ where: { id }, include: { category: true, reviews: true } });
}

export async function updateDocumentStatus(id: string, status: string) {
  return prismaClient.document.update({ where: { id }, data: { reviewState: status } });
}

// ---- Messages ----
export async function listMessages() {
  return prismaClient.message.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { sender: { select: { id: true, fullName: true, email: true } }, recipient: { select: { id: true, fullName: true, email: true } } },
  });
}

export async function createMessage(input: { applicationId: string; senderId: string; recipientId: string; body: string }) {
  return prismaClient.message.create({
    data: {
      id: crypto.randomUUID(),
      applicationId: input.applicationId, senderId: input.senderId, recipientId: input.recipientId, body: input.body,
    },
  });

}

// ---- Support tickets ----
export async function listSupportTickets() {
  return prismaClient.supportTicket.findMany({ orderBy: { createdAt: "desc" } });
}

export async function createSupportTicket(input: { userId: string; subject: string; body: string; priority: "low" | "medium" | "high" | "urgent" }) {
  return prismaClient.supportTicket.create({
    data: {
      id: crypto.randomUUID(),
      userId: input.userId, subject: input.subject, body: input.body, priority: input.priority,
    },
  });

}

// ---- Packages ----
export async function listPackages() {
  return prismaClient.package.findMany({ where: { status: "active" }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}

// Full package records including features — used by public + admin views.
export async function listPackagesWithFeatures() {
  return prismaClient.package.findMany({
    where: { status: "active" },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { packageFeatures: { orderBy: { sortOrder: "asc" } } },
  });
}

export type PackageUpdateInput = {
  name: string;
  tier: string;
  priceCents: number;
  targetServiceWeeks: number;
  durationLabel: string;
  description: string;
  isFeatured: boolean;
  features: string[];
};

// Upsert a package by slug and replace its feature list atomically.
export async function savePackage(slug: string, input: PackageUpdateInput) {
  const existing = await prismaClient.package.findUnique({ where: { slug } });
  const id = existing?.id ?? uid();
  await prismaClient.$transaction(async (tx) => {
    await tx.package.upsert({
      where: { slug },
      create: {
        id, slug,
        name: input.name,
        tier: input.tier,
        priceCents: input.priceCents,
        targetServiceWeeks: input.targetServiceWeeks,
        durationLabel: input.durationLabel,
        description: input.description,
        isFeatured: input.isFeatured,
        currency: "ZAR",
        status: "active",
        sortOrder: existing?.sortOrder ?? 99,
      },
      update: {
        name: input.name,
        tier: input.tier,
        priceCents: input.priceCents,
        targetServiceWeeks: input.targetServiceWeeks,
        durationLabel: input.durationLabel,
        description: input.description,
        isFeatured: input.isFeatured,
      },
    });
    await tx.packageFeature.deleteMany({ where: { packageId: id } });
    for (let i = 0; i < input.features.length; i++) {
      const feature = input.features[i].trim();
      if (!feature) continue;
      await tx.packageFeature.create({
        data: { id: uid(), packageId: id, feature, sortOrder: i + 1 },
      });
    }
  });
  return prismaClient.package.findUnique({
    where: { slug },
    include: { packageFeatures: { orderBy: { sortOrder: "asc" } } },
  });
}

export async function findPackageById(id: string) {
  return prismaClient.package.findUnique({ where: { id }, include: { packageFeatures: true } });
}

export async function findPackageBySlug(slug: string) {
  return prismaClient.package.findUnique({ where: { slug } });
}

// ---- Case notes ----
export async function findCaseNotes() {
  return prismaClient.caseNote.findMany({ orderBy: { createdAt: "desc" }, include: { staff: true } });
}

export async function createCaseNote(input: { applicationId: string; staffId: string; note: string; clientVisible?: boolean }) {
  return prismaClient.caseNote.create({
    data: {
      id: crypto.randomUUID(),
      applicationId: input.applicationId, staffId: input.staffId, note: input.note, clientVisible: input.clientVisible ?? false,
    },
  });

}

// ---- Payment / financial ----
export async function listPayments() {
  return prismaClient.payment.findMany({ orderBy: { createdAt: "desc" } });
}

export async function createPayment(input: {
  applicationId: string; amountCents: number; currency: string; status: string; method?: string;
}) {
  return prismaClient.payment.create({
    data: {
      id: crypto.randomUUID(),
      applicationId: input.applicationId, amountCents: input.amountCents, currency: input.currency, status: input.status, method: input.method ?? null,
    },
  });

}

export async function listPaymentsByApplication(applicationId: string) {
  return prismaClient.payment.findMany({ where: { applicationId }, orderBy: { createdAt: "desc" } });
}

// ---- Audit ----
export async function createAuditLog(input: {
  actorId: string | null; actorName: string | null; action: string; targetTable: string | null; targetId: string | null; applicationId: string | null; ipAddress: string | null; userAgent: string | null; metadata?: Record<string, unknown>;
}) {
  return prismaClient.auditLog.create({
    data: {
      id: uid(),
      actorId: input.actorId, action: input.action,
      targetTable: input.targetTable, targetId: input.targetId, applicationId: input.applicationId,
      ipAddress: input.ipAddress, userAgent: input.userAgent,
    },
  });
}

// ---- Website content ----
export async function findWebsiteContent(key: string) {
  return prismaClient.websiteContent.findUnique({ where: { page_section_key: { page: "home", section: "hero", key } } });
}

export async function listWebsiteContent() {
  return prismaClient.websiteContent.findMany({ orderBy: { updatedAt: "desc" } });
}

// ---- Direct EFT purchase orders ----
export type OrderView = {
  id: string;
  reference: string;
  packageSlug: string;
  packageName: string;
  amountCents: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  bankKey: string | null;
  status: string;
  paymentStatus: string;
  paymentProvider: string | null;
  paymentReference: string | null;
  paymentAmountCents: number | null;
  proofName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
};

function toOrderView(o: {
  id: string; reference: string; packageSlug: string; packageName: string;
  amountCents: number; currency: string; customerName: string; customerEmail: string;
  customerPhone: string | null; bankKey: string | null; status: string;
  paymentStatus: string; paymentProvider: string | null; paymentReference: string | null; paymentAmountCents: number | null;
  proofName: string | null; notes: string | null; createdAt: Date; updatedAt: Date;
  confirmedAt: Date | null;
}): OrderView {
  return {
    id: o.id, reference: o.reference, packageSlug: o.packageSlug, packageName: o.packageName,
    amountCents: o.amountCents, currency: o.currency, customerName: o.customerName,
    customerEmail: o.customerEmail, customerPhone: o.customerPhone, bankKey: o.bankKey,
    status: o.status, paymentStatus: o.paymentStatus, paymentProvider: o.paymentProvider,
    paymentReference: o.paymentReference, paymentAmountCents: o.paymentAmountCents,
    proofName: o.proofName, notes: o.notes,
    createdAt: o.createdAt.toISOString(), updatedAt: o.updatedAt.toISOString(),
    confirmedAt: o.confirmedAt ? o.confirmedAt.toISOString() : null,
  };
}

export async function createOrder(input: {
  reference: string; packageId: string; packageSlug: string; packageName: string;
  amountCents: number; customerName: string; customerEmail: string; customerPhone: string | null;
}) {
  const o = await prismaClient.purchaseOrder.create({
    data: { id: uid(), ...input, currency: "ZAR", status: "awaiting_payment" },
  });
  return toOrderView(o);
}

export async function findOrder(reference: string) {
  const o = await prismaClient.purchaseOrder.findUnique({ where: { reference } });
  return o ? toOrderView(o) : null;
}

export async function listOrders() {
  const rows = await prismaClient.purchaseOrder.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return rows.map(toOrderView);
}

export async function setOrderBank(reference: string, bankKey: string) {
  const o = await prismaClient.purchaseOrder.update({ where: { reference }, data: { bankKey } });
  return toOrderView(o);
}

export async function submitPaymentProof(reference: string, proofName: string) {
  const o = await prismaClient.purchaseOrder.update({
    where: { reference },
    data: { proofName, status: "awaiting_confirmation" },
  });
  return toOrderView(o);
}

export async function confirmOrder(reference: string, confirmedBy: string) {
  const o = await prismaClient.purchaseOrder.update({
    where: { reference },
    data: { status: "confirmed", confirmedAt: new Date(), confirmedBy },
  });
  return toOrderView(o);
}

export async function cancelOrder(reference: string) {
  const o = await prismaClient.purchaseOrder.update({
    where: { reference }, data: { status: "cancelled" },
  });
  return toOrderView(o);
}

// ---- Verified payments ---------------------------------------------------
// All writes here are CONDITIONAL: a late or duplicate notification can never
// move a terminal state backwards (PAID must stay PAID).

export async function markPaymentInitiated(input: {
  reference: string;
  paymentReference: string;
  amountCents: number;
}) {
  // Re-read the price inside the write; never trust a passed amount without
  // checking it against the stored order total.
  const current = await prismaClient.purchaseOrder.findUnique({
    where: { reference: input.reference },
    select: { amountCents: true, paymentStatus: true },
  });
  if (!current) throw new Error("order not found");
  if (current.paymentStatus === "PAID") return { alreadyPaid: true as const };
  if (current.amountCents !== input.amountCents) throw new Error("amount mismatch");

  await prismaClient.purchaseOrder.update({
    where: { reference: input.reference },
    data: {
      paymentStatus: "INITIATED",
      paymentProvider: "ozow",
      paymentReference: input.paymentReference,
      paymentAmountCents: input.amountCents,
      paymentUpdatedAt: new Date(),
    },
  });
  return { alreadyPaid: false as const };
}

export async function findOrderByPaymentReference(paymentReference: string) {
  const o = await prismaClient.purchaseOrder.findUnique({ where: { paymentReference } });
  return o ? toOrderView(o) : null;
}

/**
 * Record a provider notification exactly once. Returns false if this exact
 * (providerId, status) was already processed — the idempotency guard against
 * Ozow replaying a notification.
 */
export async function claimPaymentNotification(input: {
  providerId: string;
  reference: string;
  status: string;
  amountCents: number | null;
  rawHash: string | null;
}): Promise<boolean> {
  try {
    await prismaClient.paymentNotification.create({
      data: {
        id: crypto.randomUUID(),
        providerId: input.providerId,
        reference: input.reference,
        status: input.status,
        amountCents: input.amountCents,
        rawHash: input.rawHash,
      },
    });
    return true;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return false; // duplicate delivery
    }
    throw err;
  }
}

/** Apply a verified provider outcome without ever downgrading a terminal state. */
export async function applyVerifiedPayment(input: {
  reference: string;
  status: "PAID" | "FAILED" | "CANCELLED" | "PROCESSING";
  providerPaymentId: string;
  amountCents: number | null;
}) {
  const TERMINAL = ["PAID", "FAILED", "CANCELLED", "EXPIRED"];
  const result = await prismaClient.purchaseOrder.updateMany({
    where: {
      reference: input.reference,
      paymentStatus: { notIn: TERMINAL },
      ...(input.amountCents !== null ? { amountCents: input.amountCents } : {}),
    },
    data: {
      paymentStatus: input.status,
      providerPaymentId: input.providerPaymentId,
      paymentUpdatedAt: new Date(),
      ...(input.status === "PAID" ? { paidAt: new Date(), status: "confirmed" } : {}),
    },
  });
  return result.count > 0;
}

// ---- Sessions (prisma-native) ----
export async function findSession(id: string) {
  return prismaClient.session.findUnique({ where: { id } });
}

export async function findSessionByToken(token: string) {
  return prismaClient.session.findUnique({ where: { token } });
}

export async function createSession(input: { userId: string; token: string; expiresAt: Date }) {
  return prismaClient.session.create({ data: { id: crypto.randomUUID(), userId: input.userId, token: input.token, expiresAt: input.expiresAt } });
}

export async function deleteSession(id: string) {
  return prismaClient.session.delete({ where: { id } });
}
