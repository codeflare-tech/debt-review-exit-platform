"use client";

import { useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Alert, FileUploader, type FileItem } from "@/components/ui";
import { getSessionUser } from "@/lib/session";

type DocState = "approved" | "pending_review" | "needs_attention";
type DocItem = {
  id: string;
  name: string;
  description: string;
  required: boolean;
  state: DocState | null;
};

const CHECKLIST: DocItem[] = [
  { id: "id", name: "Identity document", description: "Certified copy of your ID or passport", required: true, state: null },
  { id: "address", name: "Proof of address", description: "Utility bill or bank statement (last 3 months)", required: true, state: null },
  { id: "payslip", name: "Proof of income", description: "Latest payslip or bank statements", required: true, state: null },
  { id: "statement", name: "Debt reviewer statement", description: "Current statement from your debt counsellor", required: true, state: null },
  { id: "court", name: "Court order (if applicable)", description: "Any relevant court documentation", required: false, state: null },
  { id: "clearance", name: "Clearance letter (if applicable)", description: "Any clearance correspondence", required: false, state: null },
];

function DocBadge({ state }: { state: DocState | null }) {
  if (!state) return <Badge variant="ghost" size="sm">Not uploaded</Badge>;
  if (state === "approved") return <Badge variant="success" size="sm">Approved</Badge>;
  if (state === "needs_attention") return <Badge variant="error" size="sm">Needs attention</Badge>;
  return <Badge variant="warning" size="sm">Pending review</Badge>;
}

// Live document data comes from /api/documents (PostgreSQL). The checklist
// is a template; its state is derived from the documents this client has uploaded.
async function fetchDocuments() {
  const res = await fetch("/api/documents", { credentials: "include" });
  if (!res.ok) return [];
  const data = await res.json();
  return data.documents ?? [];
}

export default function DocumentsPage() {
  const [tab, setTab] = useState<"all" | DocState | "missing">("all");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [uploadTarget, setUploadTarget] = useState<string | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDocuments().then(setDocuments).finally(() => setLoading(false));
  }, []);

  // Derive checklist states from the live document list.
  const docIds = new Set(documents.map((d:any) => d.id));
  const docByCategory = new Map<string, any>();
  for (const d of documents) {
    if (d.categoryId) docByCategory.set(d.categoryId, d);
  }
  const visible = CHECKLIST.filter((d) => {
    if (tab === "all") return true;
    if (tab === "missing") return !docIds.has(d.id);
    if (docByCategory.has(d.id)) {
      const s = docByCategory.get(d.id)!.reviewState as DocState;
      return s === tab;
    }
    return false;
  });

  const hasAnyDoc = documents.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Documents</h1>
        <p className="text-sm mt-1">
          {hasAnyDoc
            ? `Your case file contains ${documents.length} document${documents.length === 1 ? "" : "s"}.`
            : "Upload the documents required to prepare your case file."}
        </p>
      </div>

      {!hasAnyDoc && (
        <Alert variant="info" title="Complete your document upload">
          Upload your identity document, proof of address and proof of income so your case file
          can be prepared. These uploads are stored on the live server as you add them.
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        {(["all", "approved", "pending_review", "needs_attention", "missing"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`text-sm font-semibold px-4 py-2 rounded-lg border transition-colors ${
              tab === t ? "bg-primary text-white border-primary" : "bg-surface text-text-secondary border-divider hover:border-royal"
            }`}
          >
            {t === "all" ? "All documents" : t === "pending_review" ? "Pending review" : t === "needs_attention" ? "Needs attention" : t === "missing" ? "Not uploaded" : "Approved"}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Document checklist</CardTitle></CardHeader>
        <CardContent>
          <div className="divide-y divide-divider">
            {visible.map((d) => (
              <div key={d.id} className="py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{d.name}</p>
                    {d.required && <span className="text-xs text-error">Required</span>}
                  </div>
                  <p className="text-sm text-text-secondary">{d.description}</p>
                </div>
                <DocBadge state={d.state} />
                <button
                  onClick={() => setUploadTarget(uploadTarget === d.id ? null : d.id)}
                  className="text-sm font-semibold text-royal hover:underline px-2"
                >
                  {docIds.has(d.id) ? "Replace" : "Upload"}
                </button>
              </div>
            ))}
            {visible.length === 0 && <p className="py-8 text-center text-sm text-text-secondary">No documents in this category.</p>}
          </div>
        </CardContent>
      </Card>

      {uploadTarget && (
        <Card>
          <CardHeader><CardTitle>Upload — {CHECKLIST.find((d) => d.id === uploadTarget)?.name}</CardTitle></CardHeader>
          <CardContent>
            <FileUploader
              files={files}
              onFilesSelected={(newFiles) => {
                setFiles((prev) => [...prev, ...newFiles.map((f) => ({
                  id: `${Date.now()}-${f.name}`,
                  name: f.name,
                  size: f.size,
                  category: CHECKLIST.find((d) => d.id === uploadTarget)?.name ?? "Other",
                  status: "done" as const,
                  progress: 100,
                }))]);
              }}
            />
            <p className="mt-3 text-xs text-text-secondary">Accepted: PDF, JPG, PNG, DOC, DOCX · Max 25 MB per file.</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Recent uploads</CardTitle></CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <p className="text-sm text-text-secondary">No documents uploaded yet. Upload from the checklist above.</p>
          ) : (
            <div className="space-y-3">
              {documents.slice(0, 6).map((d:any) => (
                <div key={d.id} className="flex items-center gap-3 p-3 rounded-lg border border-divider">
                  <span className="w-9 h-9 rounded-lg bg-primary-50 text-primary flex items-center justify-center shrink-0">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text truncate">{d.originalName ?? d.fileName ?? d.id}</p>
                    <p className="text-xs text-text-secondary">{new Date(d.uploadedAt).toLocaleDateString("en-ZA", { day: "2-digit", month: "short", year: "numeric" })}</p>
                  </div>
                  <Badge variant={d.reviewState === "approved" ? "success" : d.reviewState === "pending_review" ? "warning" : "error"} size="sm">
                    {d.reviewState === "approved" ? "Approved" : d.reviewState === "pending_review" ? "Pending" : "Need attention"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
