"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast, Badge, Button, Card, CardContent, Input, Select, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";

type CaseStatus = "In progress" | "Document review" | "Awaiting approval" | "Completed" | "On hold";

interface LiveCase {
  id: string;
  status: string;
  createdAt: string;
  application: {
    referenceNumber: string;
    user: { fullName: string; email: string };
    package: { name: string; tier: string; priceCents: number };
  };
  staff: {
    userId: string;
    user: { fullName: string };
  };
}

interface CaseRow {
  ref: string;
  client: string;
  initials: string;
  email: string;
  phone: string;
  pkg: string;
  status: string;
  manager: string;
  opened: string;
  updated: string;
  progress: number;
  note: string;
}

const STATUSES: (CaseStatus | "All cases")[] = [
  "All cases",
  "In progress",
  "Document review",
  "Awaiting approval",
  "Completed",
  "On hold",
];

const BADGE_VARIANT: Record<string, "primary" | "warning" | "royal" | "success" | "error"> = {
  "In progress": "primary",
  "Document review": "warning",
  "Awaiting approval": "royal",
  "Completed": "success",
  "On hold": "error",
};

function initialsOf(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "—";
  }
}

function toCaseRow(c: LiveCase): CaseRow {
  return {
    ref: c.application?.referenceNumber ?? "—",
    client: c.application?.user?.fullName ?? "—",
    initials: initialsOf(c.application?.user?.fullName ?? ""),
    email: c.application?.user?.email ?? "—",
    phone: "—",
    pkg: c.application?.package?.name ?? "—",
    status: c.status ?? "—",
    manager: c.staff?.user?.fullName ?? "—",
    opened: formatDate(c.createdAt),
    updated: formatDate(c.createdAt),
    progress: 0,
    note: "—",
  };
}

export default function AdminCasesPage() {
  const { pushToast } = useToast();
  const [cases, setCases] = useState<LiveCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<CaseStatus | "All cases">("All cases");
  const [query, setQuery] = useState("");
  const [pkg, setPkg] = useState("all");
  const [selected, setSelected] = useState<CaseRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/cases", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.cases)) {
        setCases(data.cases);
      }
    } catch {
      pushToast({ type: "error", title: "Load failed", description: "Could not load cases." });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = cases.map(toCaseRow);

  const filtered = rows.filter((c) => {
    const statusMatch = tab === "All cases" || c.status === tab;
    const pkgMatch = pkg === "all" || c.pkg === pkg;
    const q = query.trim().toLowerCase();
    const textMatch = !q || c.ref.toLowerCase().includes(q) || c.client.toLowerCase().includes(q) || c.manager.toLowerCase().includes(q);
    return statusMatch && pkgMatch && textMatch;
  });

  const counts = (tab: string) => (tab === "All cases" ? rows.length : rows.filter((c) => c.status === tab).length);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text">Cases</h1>
          <p className="text-sm text-text-secondary mt-1">Track case files, managers and stage progress.</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-3">
          No live cases in the database yet. Use the site to submit an application and an administrator can add cases.
        </p>
      ) : (
        <p className="text-xs text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-2.5">
          Live from the database — no demo records shown.
        </p>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 border-b border-divider">
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTab(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  tab === s ? "bg-primary text-white" : "bg-background text-text-secondary hover:text-text hover:bg-primary-50"
                }`}
              >
                {s} <span className={tab === s ? "text-white/60" : "text-text-secondary/60"}>({counts(s)})</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
            <div className="w-full sm:w-64">
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search reference, client or manager…" aria-label="Search cases" />
            </div>
            <div className="w-full sm:w-44">
              <Select value={pkg} onChange={(e) => setPkg(e.target.value)} options={[{ value: "all", label: "All packages" }, { value: "Standard", label: "Standard" }, { value: "Comprehensive", label: "Comprehensive" }, { value: "Premium", label: "Premium" }]} aria-label="Filter by package" />
            </div>
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-text-secondary">Loading cases…</p>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm font-semibold text-text">No cases match your filters</p>
              <p className="text-xs text-text-secondary mt-1">Try a different status, package or search term.</p>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => { setTab("All cases"); setQuery(""); setPkg("all"); }}>Clear filters</Button>
            </div>
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableHeader>Case</TableHeader>
                  <TableHeader>Client</TableHeader>
                  <TableHeader>Package</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Case manager</TableHeader>
                  <TableHeader>Opened</TableHeader>
                  <TableHeader><span className="block text-right">Action</span></TableHeader>
                </TableHead>
                <tbody>
                  {filtered.map((c) => (
                    <TableRow key={c.ref}>
                      <TableCell className="font-mono text-xs font-semibold text-royal whitespace-nowrap">{c.ref}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-primary-50 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">{c.initials}</span>
                          <span className="text-sm font-medium whitespace-nowrap">{c.client}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{c.pkg}</TableCell>
                      <TableCell><Badge variant={BADGE_VARIANT[c.status] ?? "default"} size="sm">{c.status}</Badge></TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{c.manager}</TableCell>
                      <TableCell className="text-xs text-text-secondary whitespace-nowrap">{c.opened}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" leftIcon={<span className="w-3 h-3" />} onClick={() => setSelected(c)}>View</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </Table>
              {filtered.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-sm font-semibold text-text">No cases match your filters</p>
                  <p className="text-xs text-text-secondary mt-1">Try a different status, package or search term.</p>
                  <Button variant="ghost" size="sm" className="mt-3" onClick={() => { setTab("All cases"); setQuery(""); setPkg("all"); }}>Clear filters</Button>
                </div>
              )}
            </>
          )}
        </CardContent>
        <div className="px-4 py-3 border-t border-divider text-xs text-text-secondary">
          Showing {filtered.length} of {cases.length} cases
        </div>
      </Card>

      {selected && (
        <div className="fixed inset-0 z-[1200] flex justify-end bg-black/40 animate-fade-in" onClick={() => setSelected(null)}>
          <div
            className="h-full w-full max-w-lg bg-surface shadow-xl overflow-y-auto animate-slide-up"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Case ${selected.ref} details`}
          >
            <div className="flex items-start justify-between p-6 border-b border-divider">
              <div>
                <p className="text-xs font-mono font-semibold text-royal">{selected.ref}</p>
                <h2 className="text-xl font-heading font-bold text-text mt-1">{selected.client}</h2>
                <div className="mt-2"><Badge variant={BADGE_VARIANT[selected.status] ?? "default"} size="sm">{selected.status}</Badge></div>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-text-secondary hover:text-text p-1.5 rounded-lg hover:bg-primary-50" aria-label="Close case details"><svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                {[
                  { l: "Package", v: selected.pkg },
                  { l: "Case manager", v: selected.manager },
                  { l: "Opened", v: selected.opened },
                  { l: "Last updated", v: selected.updated },
                  { l: "Email", v: selected.email },
                  { l: "Phone", v: selected.phone },
                ].map((f) => (
                  <div key={f.l}>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">{f.l}</p>
                    <p className="text-sm text-text mt-1 break-words">{f.v}</p>
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-text">Progress</p>
                  <span className="text-sm font-bold text-royal">{selected.progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-primary-50 overflow-hidden"><div className="h-full rounded-full bg-teal transition-all" style={{ width: `${selected.progress}%` }} /></div>
              </div>

              <div className="rounded-lg bg-background border border-divider p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Internal note</p>
                <p className="text-sm text-text mt-1.5 leading-relaxed">{selected.note}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button size="sm" onClick={() => pushToast({ type: "info", title: "Status update unavailable" })}>Update status</Button>
                <Button variant="outline" size="sm" onClick={() => pushToast({ type: "info", title: "Messaging is a demo preview" })}>Message client</Button>
                <Button variant="ghost" size="sm" onClick={() => pushToast({ type: "info", title: "Case notes are a demo preview" })}>Add note</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
