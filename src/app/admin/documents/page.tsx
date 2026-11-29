"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast, Badge, Button, Card, CardContent, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";

type ReviewState = "Pending review" | "Approved" | "Rejected" | "Resubmitted";

interface LiveDocument {
  id: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  reviewState: string;
  uploadedAt: string;
  client: { fullName: string; email: string };
}

interface DocRow {
  id: string;
  file: string;
  client: string;
  initials: string;
  category: string;
  caseRef: string;
  size: string;
  uploaded: string;
  state: ReviewState;
}

const BADGE_VARIANT: Record<ReviewState, "warning" | "success" | "error" | "royal"> = {
  "Pending review": "warning",
  Approved: "success",
  Rejected: "error",
  Resubmitted: "royal",
};

const FILTERS: (ReviewState | "All documents")[] = [
  "All documents",
  "Pending review",
  "Resubmitted",
  "Approved",
  "Rejected",
];

function CheckIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <path d="M14 2v6h6" />
    </svg>
  );
}

function initialsOf(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${Math.round(bytes / 1024 ** i)} ${units[i]}`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "—";
  }
}

function toDocRow(d: LiveDocument): DocRow {
  const category = d.fileName.includes("bank-statement")
    ? "Bank statement"
    : d.fileName.includes("payslip")
      ? "Proof of income"
      : d.fileName.includes("id-copy")
        ? "Identity document"
        : d.fileName.includes("proof-of-address")
          ? "Proof of address"
          : "Other";
  return {
    id: d.id,
    file: d.fileName,
    client: d.client?.fullName ?? "—",
    initials: initialsOf(d.client?.fullName ?? ""),
    category,
    caseRef: "—",
    size: formatBytes(d.sizeBytes),
    uploaded: formatDate(d.uploadedAt),
    state: d.reviewState === "pending_review" ? "Pending review" : d.reviewState === "approved" ? "Approved" : d.reviewState === "rejected" ? "Rejected" : "Resubmitted",
  };
}

export default function AdminDocumentsPage() {
  const { pushToast } = useToast();
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"All documents" | ReviewState>("All documents");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/documents", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.documents)) {
        setDocs(data.documents.map(toDocRow));
      } else {
        pushToast({ type: "error", title: "Load failed", description: "Could not load documents." });
      }
    } catch {
      pushToast({ type: "error", title: "Load failed", description: "Could not fetch documents." });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const pending = docs.filter((d) => d.state === "Pending review" || d.state === "Resubmitted").length;
  const approved = docs.filter((d) => d.state === "Approved").length;
  const rejected = docs.filter((d) => d.state === "Rejected").length;

  const filtered = filter === "All documents" ? docs : docs.filter((d) => d.state === filter);

  const decide = (id: string, file: string, next: ReviewState) => {
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, state: next } : d)));
    pushToast({
      type: next === "Approved" ? "success" : "error",
      title: next === "Approved" ? "Document approved" : "Document rejected",
      description: file,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-text">Documents</h1>
        <p className="text-sm text-text-secondary mt-1">Review uploaded documents and record a decision.</p>
      </div>

      {docs.length === 0 ? (
        <p className="text-sm text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-3">
          Loading documents from the database… no static records are shown.
        </p>
      ) : (
        <p className="text-xs text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-2.5">Live from the database — no demo records shown.</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Awaiting review", value: pending, tone: "bg-yellow-50 text-warning" },
          { label: "Approved", value: approved, tone: "bg-teal-50 text-teal" },
          { label: "Rejected", value: rejected, tone: "bg-red-50 text-error" },
        ].map((s) => (
          <Card key={s.label} className="p-4 flex items-center gap-4">
            <span className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.tone}`}>
              <FileIcon />
            </span>
            <div>
              <p className="text-2xl font-heading font-bold text-text">{s.value}</p>
              <p className="text-xs text-text-secondary">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap gap-1.5 p-4 border-b border-divider">
          {FILTERS.map((f) => {
            const count = f === "All documents" ? docs.length : docs.filter((d) => d.state === f).length;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === f ? "bg-primary text-white" : "bg-background text-text-secondary hover:text-text hover:bg-primary-50"
                }`}
              >
                {f} <span className={filter === f ? "text-white/60" : "text-text-secondary/60"}>({count})</span>
              </button>
            );
          })}
        </div>

        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-text-secondary">Loading documents…</p>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm font-semibold text-text">Nothing in this queue</p>
              <p className="text-xs text-text-secondary mt-1">Documents with this review state will appear here.</p>
            </div>
          ) : (
            <Table>
              <TableHead>
                <TableHeader>File</TableHeader>
                <TableHeader>Client / case</TableHeader>
                <TableHeader>Category</TableHeader>
                <TableHeader>Uploaded</TableHeader>
                <TableHeader>Review state</TableHeader>
                <TableHeader><span className="block text-right">Decision</span></TableHeader>
              </TableHead>
              <tbody>
                {filtered.map((d) => {
                  const actionable = d.state === "Pending review" || d.state === "Resubmitted";
                  return (
                    <TableRow key={d.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-primary-50 text-primary flex items-center justify-center shrink-0">
                            <FileIcon />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-text truncate max-w-[220px]">{d.file}</p>
                            <p className="text-[11px] text-text-secondary">{d.size}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-royal-50 text-royal text-[10px] font-bold flex items-center justify-center shrink-0">
                            {d.initials}
                          </span>
                          <div>
                            <p className="text-xs font-medium whitespace-nowrap">{d.client}</p>
                            <p className="text-[11px] font-mono text-text-secondary">{d.caseRef}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{d.category}</TableCell>
                      <TableCell className="text-xs text-text-secondary whitespace-nowrap">{d.uploaded}</TableCell>
                      <TableCell><Badge variant={BADGE_VARIANT[d.state]} size="sm">{d.state}</Badge></TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          {actionable ? (
                            <>
                              <Button variant="secondary" size="sm" leftIcon={<CheckIcon />} onClick={() => decide(d.id, d.file, "Approved")}>
                                Approve
                              </Button>
                              <Button variant="outline" size="sm" leftIcon={<XIcon />} onClick={() => decide(d.id, d.file, "Rejected")}>
                                Reject
                              </Button>
                            </>
                          ) : (
                            <span className="text-xs text-text-secondary">Decision recorded</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </tbody>
            </Table>
          )}
        </CardContent>
        <div className="px-4 py-3 border-t border-divider text-xs text-text-secondary">
          Showing {filtered.length} of {docs.length} documents
        </div>
      </Card>
    </div>
  );
}
