import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, generateReference } from "@/lib/auth";
import prisma from "@/lib/prisma";
import crypto from "crypto";
import { uploadDocument } from "@/lib/data";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];

async function ensureDir(dir: string) {
  try {
    await mkdir(dir, { recursive: true });
  } catch {
    // ignore
  }
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    const token = req.cookies.get("dre_session")?.value;
    let userId: string | null = null;

    if (token) {
      const payload = verifySessionToken(token);
      if (payload) userId = payload.userId;
    }

    let data: Record<string, unknown> = {};
    let uploadedFiles: { file: File; name: string }[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const dataField = formData.get("applicationData");
      if (typeof dataField === "string") {
        data = JSON.parse(dataField);
      }
      // Extract files
      for (const entry of formData.getAll("files")) {
        if (entry instanceof File) {
          uploadedFiles.push({ file: entry, name: entry.name });
        }
      }
    } else {
      data = await req.json();
    }

    const personal = (data.personalInfo || {}) as Record<string, unknown>;
    const email = (personal.email as string) || `applicant_${crypto.randomBytes(4).toString("hex")}@debtreview.local`;
    const fullName = [personal.firstName, personal.surname].filter(Boolean).join(" ") || "Valued Client";

    if (!userId) {
      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await prisma.user.create({
          data: {
            id: crypto.randomUUID(),
            email,
            fullName,
            passwordHash: crypto.randomBytes(32).toString("hex"),
            roleId: "client",
            isEmailVerified: false,
            isActive: true,
          },
        });
      }
      userId = user.id;
    }

    let pkg = await prisma.package.findFirst();
    if (!pkg) {
      pkg = await prisma.package.create({
        data: {
          id: crypto.randomUUID(),
          name: "Standard Debt Review",
          slug: "standard-debt-review",
          priceCents: 0,
          currency: "ZAR",
          status: "active",
        },
      });
    }

    let status = await prisma.applicationStatus.findUnique({ where: { slug: "submitted" } });
    if (!status) {
      status = await prisma.applicationStatus.findFirst();
      if (!status) {
        status = await prisma.applicationStatus.create({
          data: {
            id: crypto.randomUUID(),
            slug: "submitted",
            label: "Application Submitted",
            sortOrder: 1,
          },
        });
      }
    }

    const referenceNumber = generateReference("DR");
    const applicationId = crypto.randomUUID();

    const application = await prisma.application.create({
      data: {
        id: applicationId,
        referenceNumber,
        userId,
        packageId: pkg.id,
        statusId: status.id,
        submittedAt: new Date(),
        personalInfo: (data.personalInfo as object) || {},
        employmentInfo: (data.employmentInfo as object) || {},
        expensesInfo: (data.expensesInfo as object) || {},
        debtInfo: (data.debtInfo as object) || {},
        consent: (data.consent as object) || {},
      },
    });

    await prisma.applicationStatusHistory.create({
      data: {
        id: crypto.randomUUID(),
        applicationId,
        statusId: status.id,
        actorType: "client",
        description: "Application submitted via online form",
      },
    });

    // Upload any attached files
    const uploadDir = path.join(process.cwd(), "public", "uploads", applicationId);
    await ensureDir(uploadDir);
    const uploaded: string[] = [];
    for (const { file, name } of uploadedFiles) {
      if (file.size === 0) {
        return NextResponse.json(
          { ok: false, error: `Empty file: ${name}` },
          { status: 400 }
        );
      }
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { ok: false, error: `File too large: ${name} (max 25 MB)` },
          { status: 400 }
        );
      }
      const mime = file.type || "application/octet-stream";
      if (!ALLOWED_TYPES.includes(mime)) {
        return NextResponse.json(
          { ok: false, error: `Unsupported file type: ${mime}` },
          { status: 400 }
        );
      }
      const safeName = name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storageKey = `${crypto.randomUUID()}-${safeName}`;
      const filePath = path.join(uploadDir, storageKey);
      const buf = Buffer.from(await file.arrayBuffer());
      await writeFile(filePath, buf);

      // Resolve the target document category from the submitted form data,
      // falling back to the first available category.
      const categorySlug =
        typeof (data as Record<string, unknown>).documentCategorySlug === "string"
          ? ((data as Record<string, unknown>).documentCategorySlug as string)
          : null;
      let category = categorySlug
        ? await prisma.documentCategory.findUnique({ where: { slug: categorySlug } })
        : null;
      if (!category) {
        category = await prisma.documentCategory.findFirst({ where: { isActive: true } });
      }
      if (!category) {
        // Self-heal: production databases that predate the category seed (or
        // hit a stale prisma migration ledger that falls back to `db push`)
        // can have zero DocumentCategory rows. Create the defaults on demand.
        const defaults = [
          { slug: "identity", name: "Identity Document", description: "Smart ID or passport" },
          { slug: "income", name: "Income Documents", description: "Payslips, bank statements, tax returns" },
          { slug: "financial", name: "Financial Documents", description: "Statements and loan agreements" },
          { slug: "other", name: "Other Documents", description: "Supporting documents" },
        ];
        for (const d of defaults) {
          category = await prisma.documentCategory.upsert({
            where: { slug: d.slug },
            update: {},
            create: { id: `cat-${d.slug}`, slug: d.slug, name: d.name, description: d.description, maxSizeMB: 25, allowedMimeTypes: "application/pdf,image/jpeg,image/png,image/webp", isActive: true },
          });
          if (category) break;
        }
        if (!category) {
          console.error("No active document category found for upload");
          return NextResponse.json(
            { ok: false, error: "No document category configured. Please contact support." },
            { status: 500 }
          );
        }
      }

      try {
        await uploadDocument({
          applicationId,
          clientId: userId,
          categoryId: category.id,
          fileName: storageKey,
          originalName: name,
          mimeType: mime,
          sizeBytes: file.size,
          sha256: crypto.createHash("sha256").update(buf).digest("hex"),
        });
        uploaded.push(storageKey);
      } catch (err) {
        console.error("Document metadata save error:", err);
      }
    }

    return NextResponse.json({
      ok: true,
      referenceNumber: application.referenceNumber,
      documentsUploaded: uploaded.length,
      message: "Application submitted successfully.",
    }, { status: 201 });
  } catch (err) {
    console.error("Application submission error:", err);
    return NextResponse.json({ ok: false, error: "Failed to submit application. Please try again." }, { status: 500 });
  }
}
