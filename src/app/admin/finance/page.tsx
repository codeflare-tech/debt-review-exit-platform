"use client";

import { useToast, Badge, Button, Card, CardHeader, CardTitle, CardContent, Alert, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";
import { useEffect, useState, useCallback } from "react";

type InvoiceRow = {
  id: string;
  invoiceNumber: string;
  amountCents: number;
  currency: string;
  status: string;
  paymentStatus: string;
  issueDate: string;
  dueDate: string | null;
  user: { fullName: string; email: string } | null;
  packageItem: { name: true } | null;
};

type FinanceResponse = {
  ok: boolean;
  invoices: InvoiceRow[];
  totals: { totalCents: number; outstandingCents: number; overdueCents: number };
};

const STATUS_VARIANT: Record<string, "warning" | "royal" | "primary" | "default" | "success" | "error"> = {
  "Awaiting acceptance": "warning",
  "Disclosure accepted": "royal",
  "Admin approval required": "primary",
  "draft": "default",
  "paid": "success",
  "overdue": "error",
  "unpaid": "error",
};

function fmtCents(cents: number): string {
  return "R" + Math.round(cents / 100).toLocaleString("en-ZA");
}

export default function AdminFinancePage() {
  const { pushToast } = useToast();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [totals, setTotals] = useState({ totalCents: 0, outstandingCents: 0, overdueCents: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/finance", { cache: "no-store" });
      const data = (await res.json()) as FinanceResponse;
      if (res.ok) {
        setInvoices(data.invoices);
        setTotals(data.totals);
      }
    } catch {
      pushToast({ type: "error", title: "Load failed", description: "Could not fetch finance data." });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const disclosed = totals.totalCents;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-text">Finance</h1>
        <p className="text-sm text-text-secondary mt-1">Fee disclosure, invoices and payment compliance — live from the database.</p>
      </div>

      <Alert variant="info" title="Live data">
        <p className="mb-2">Figures below are read directly from the database. No backend change has been performed by the page you are viewing.</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>No upfront deposits, instalments or subscriptions are offered or accepted.</li>
          <li>A full fee disclosure must be provided in writing before any work begins.</li>
        </ul>
      </Alert>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card key="total" className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Disclosed fees (live)</p>
          <p className="text-2xl font-heading font-bold mt-3 text-primary">{fmtCents(disclosed)}</p>
        </Card>
        <Card key="outstanding" className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Outstanding</p>
          <p className={`text-2xl font-heading font-bold mt-3 ${totals.outstandingCents > 0 ? "text-warning" : "text-text"}`}>{fmtCents(totals.outstandingCents)}</p>
        </Card>
        <Card key="overdue" className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Overdue</p>
          <p className={`text-2xl font-heading font-bold mt-3 ${totals.overdueCents > 0 ? "text-error" : "text-text"}`}>{fmtCents(totals.overdueCents)}</p>
        </Card>
        <Card key="released" className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">Released</p>
          <p className="text-2xl font-heading font-bold mt-3 text-teal">R0</p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-divider">
          <h2 className="text-base font-semibold text-text">Invoices &amp; payments</h2>
          <p className="text-xs text-text-secondary mt-1">Every row is live. Release is intentionally disabled.</p>
        </div>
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
                <TableHeader><span className="block text-right">Action</span></TableHeader>
              </TableHead>
              <tbody>
                {invoices.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>
                      <p className="text-sm font-medium font-mono text-royal">{i.invoiceNumber}</p>
                      <p className="text-[11px] text-text-secondary">{i.issueDate} {i.dueDate ? `due ${i.dueDate}` : ""}</p>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-medium whitespace-nowrap">{i.user?.fullName ?? "—"}</p>
                      <p className="text-[11px] font-mono text-text-secondary">{i.user?.email ?? ""}</p>
                    </TableCell>
                    <TableCell>{i.packageItem?.name ?? "—"}</TableCell>
                    <TableCell className="text-sm font-semibold whitespace-nowrap">{fmtCents(i.amountCents)}</TableCell>
                    <TableCell><Badge variant={STATUS_VARIANT[i.paymentStatus] ?? "default"} size="sm">{i.paymentStatus}</Badge></TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <span title="Release is disabled until legal approval and live data gates complete." className="inline-block cursor-not-allowed">
                          <Button variant="outline" size="sm" disabled>Release payment</Button>
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-text-secondary text-center pb-2">
        Independent company · Not affiliated with the NCR, any credit bureau, court or financial institution.
        No outcome is guaranteed.
      </p>
    </div>
  );
}
