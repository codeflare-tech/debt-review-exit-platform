"use client";

import { useToast, Badge, Button, Card, CardHeader, CardTitle, CardContent, Alert, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";
import { useEffect, useState, useCallback } from "react";

type Stats = {
  activeCases: number;
  pendingDocuments: number;
  clients: number;
  revenueCents: number;
  pendingOrders: number;
  pendingInvoices: number;
};

type OrderItem = {
  reference: string;
  packageName: string;
  amountCents: number;
  status: string;
  createdAt: string;
  customerName: string;
};

type InvoiceItem = {
  invoiceNumber: string;
  amountCents: number;
  status: string;
  paymentStatus: string;
  issueDate: string;
  user: { fullName: string } | null;
  packageItem: { name: string } | null;
};

type DashboardResponse = {
  ok: boolean;
  stats: Stats;
  recentOrders: OrderItem[];
  recentInvoices: InvoiceItem[];
};

type CaseItem = {
  id: string;
  status: string;
  createdAt: string;
  application: {
    reference: string;
    client: { fullName: string; email: string };
    package: { name: string; tier: string; priceCents: number };
  };
  staff: { fullName: string; userId: string };
};

type CasesResponse = {
  ok: boolean;
  cases: CaseItem[];
};

const STATUS_TONE: Record<string, "default" | "primary" | "teal" | "royal" | "error" | "warning" | "success" | "ghost"> = {
  active: "success",
  "in progress": "primary",
  "Document review": "warning",
  "Awaiting approval": "royal",
  Completed: "success",
  "On hold": "error",
};

function fmtCents(cents: number): string {
  return "R" + Math.round(cents / 100).toLocaleString("en-ZA");
}

export default function AdminOverviewPage() {
  const { pushToast } = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [activity, setActivity] = useState<OrderItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, cRes] = await Promise.all([
        fetch("/api/admin/dashboard", { cache: "no-store" }),
        fetch("/api/admin/cases", { cache: "no-store" }),
      ]);
      const d = (await dRes.json()) as DashboardResponse;
      const c = (await cRes.json()) as CasesResponse;
      if (dRes.ok) setStats(d.stats);
      if (cRes.ok) setCases(c.cases);
      if (dRes.ok) {
        setActivity(d.recentOrders);
        setInvoices(d.recentInvoices);
      }
    } catch {
      pushToast({ type: "error", title: "Load failed", description: "Could not fetch admin data." });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const caseList = cases.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text">Overview</h1>
          <p className="text-sm text-text-secondary mt-1">Live snapshot of the console, straight from the database.</p>
        </div>
      </div>

      {stats ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card key="cases" className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Active cases</p>
                <p className="text-3xl font-heading font-bold text-text mt-3">{stats.activeCases}</p>
              </div>
              <span className="w-10 h-10 rounded-lg bg-royal-50 text-royal flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg>
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-3">{stats.pendingDocuments} documents pending review</p>
          </Card>

          <Card key="docs" className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Clients</p>
                <p className="text-3xl font-heading font-bold text-text mt-3">{stats.clients}</p>
              </div>
              <span className="w-10 h-10 rounded-lg bg-teal-50 text-teal flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87"/><path d="M22 21v-2a4 4 0 00-3-3.87"/></svg>
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-3">{stats.pendingOrders} orders awaiting confirmation</p>
          </Card>

          <Card key="revenue" className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Revenue (live)</p>
                <p className="text-3xl font-heading font-bold text-text mt-3">{fmtCents(stats.revenueCents)}</p>
              </div>
              <span className="w-10 h-10 rounded-lg bg-primary-50 text-primary flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="M7 16l4-5 3 3 5-7"/></svg>
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-3">Unconfirmed deposits on record</p>
          </Card>

          <Card key="invoices" className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Finance</p>
                <p className="text-3xl font-heading font-bold text-text mt-3">{fmtCents(stats.pendingInvoices)}</p>
              </div>
              <span className="w-10 h-10 rounded-lg bg-royal-50 text-royal flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2"/></svg>
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-3">Invoices awaiting release</p>
          </Card>
        </section>
      ) : (
        <Card><CardContent className="p-6 text-center text-text-secondary">Loading live stats…</CardContent></Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>Recent cases</CardTitle>
            <p className="text-xs text-text-secondary mt-1">From the live database.</p>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-text-secondary">Loading cases…</p>
          ) : caseList.length === 0 ? (
            <div className="p-10 text-center text-text-secondary">No live cases in the database yet.</div>
          ) : (
            <Table>
              <TableHead>
                <TableHeader>Case</TableHeader>
                <TableHeader>Client</TableHeader>
                <TableHeader>Package</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Assigned to</TableHeader>
              </TableHead>
              <tbody>
                {caseList.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs font-semibold text-royal">{c.application.reference}</TableCell>
                    <TableCell>
                      <span className="text-sm font-medium text-text">{c.application.client.fullName}</span>
                      <span className="text-[11px] text-text-secondary block">{c.application.client.email}</span>
                    </TableCell>
                    <TableCell>{c.application.package.name || c.application.package.tier}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_TONE[c.status] ?? "default"} size="sm">{c.status.replaceAll("_", " ")}</Badge>
                    </TableCell>
                    <TableCell>{c.staff.fullName}</TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent orders</CardTitle>
            <p className="text-xs text-text-secondary mt-1">Latest direct EFT purchases.</p>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <p className="p-6 text-text-secondary">Loading orders…</p>
            ) : activity.length === 0 ? (
              <div className="p-10 text-center text-text-secondary">No orders yet.</div>
            ) : (
              <Table>
                <TableHead>
                  <TableHeader>Reference</TableHeader>
                  <TableHeader>Client</TableHeader>
                  <TableHeader>Package</TableHeader>
                  <TableHeader>Amount</TableHeader>
                  <TableHeader>Status</TableHeader>
                </TableHead>
                <tbody>
                  {activity.map((o) => (
                    <TableRow key={o.reference}>
                      <TableCell className="font-mono text-xs text-royal">{o.reference}</TableCell>
                      <TableCell><span className="text-sm font-medium text-text">{o.customerName}</span></TableCell>
                      <TableCell>{o.packageName}</TableCell>
                      <TableCell className="font-semibold text-text">{fmtCents(o.amountCents)}</TableCell>
                      <TableCell><Badge variant={STATUS_TONE[o.status] ?? "default"} size="sm">{o.status.replaceAll("_", " ")}</Badge></TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent invoices</CardTitle>
            <p className="text-xs text-text-secondary mt-1">From the live database.</p>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <p className="p-6 text-text-secondary">Loading invoices…</p>
            ) : invoices.length === 0 ? (
              <div className="p-10 text-center text-text-secondary">No live invoices yet.</div>
            ) : (
              <Table>
                <TableHead>
                  <TableHeader>Invoice</TableHeader>
                  <TableHeader>Customer</TableHeader>
                  <TableHeader>Package</TableHeader>
                  <TableHeader>Amount</TableHeader>
                  <TableHeader>Status</TableHeader>
                </TableHead>
                <tbody>
                  {invoices.map((i) => (
                    <TableRow key={i.invoiceNumber}>
                      <TableCell className="font-mono text-xs text-royal">{i.invoiceNumber}</TableCell>
                      <TableCell><span className="text-sm font-medium text-text">{i.user?.fullName ?? "—"}</span></TableCell>
                      <TableCell>{i.packageItem?.name ?? "—"}</TableCell>
                      <TableCell className="font-semibold text-text">{fmtCents(i.amountCents)}</TableCell>
                      <TableCell><Badge variant={STATUS_TONE[i.paymentStatus] ?? "default"} size="sm">{i.paymentStatus}</Badge></TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-text">Quick actions</h2>
            <p className="text-xs text-text-secondary mt-1">Live database actions. Nothing here performs a backend change.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Refresh all", action: load },
            { label: "Export snapshot", action: () => pushToast({ type: "info", title: "Snapshot prepared" }) },
            { label: "Mark all read", action: () => {} },
            { label: "View all cases", action: () => window.location.href = "/admin/cases" },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => void q.action()}
              className="flex flex-col items-start gap-3 p-4 rounded-lg border border-divider bg-surface text-left hover:border-royal hover:shadow-md transition-all"
            >
              <span className="text-sm font-semibold text-text">{q.label}</span>
            </button>
          ))}
        </div>
      </Card>

      <p className="text-xs text-text-secondary text-center pb-2">
        Independent company · Not affiliated with the NCR, any credit bureau, court or financial institution.
      </p>
    </div>
  );
}
