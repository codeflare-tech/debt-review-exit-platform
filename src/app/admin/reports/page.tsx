"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast, Badge, Button, Card, CardContent, Alert, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";

interface ReportData {
  ok: boolean;
  monthly: { label: string; value: number }[];
  revenue: { label: string; value: number }[];
  donut: { label: string; value: number; key: string; color?: string; pct?: number; dash?: string; offset?: number }[];
  statusCounts: Record<string, number>;
  totals: { clients: number; cases: number; payments: number };
  turnover: { category: string; reviewedCount: string; avgDays: string; sla: string }[];
}

const STATUS_VARIANT: Record<string, "primary" | "warning" | "royal" | "success" | "error" | "default"> = {
  awaiting_payment: "warning",
  awaiting_confirmation: "royal",
  confirmed: "royal",
  cancelled: "default",
  active: "primary",
  in_progress: "primary",
  "in progress": "primary",
  "document review": "warning",
  "awaiting approval": "royal",
  completed: "success",
  "on hold": "error",
};

function formatCents(cents: number): string {
  try {
    return new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(cents / 100);
  } catch {
    return `R${cents}`;
  }
}

export default function AdminReportsPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/reports", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.ok && Array.isArray(json.monthly)) {
        setData(json);
      } else {
        setError("Could not load reports.");
        pushToast({ type: "error", title: "Load failed", description: "Could not fetch reports." });
      }
    } catch {
      setError("Could not load reports from the database.");
      pushToast({ type: "error", title: "Load failed", description: "Could not fetch reports." });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-heading font-bold text-text">Reports</h1>
          <p className="text-sm text-text-secondary">Loading live data…</p>
        </div>
        <Card><CardContent className="p-6 text-text-secondary">Loading reports…</CardContent></Card>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-heading font-bold text-text">Reports</h1>
          <p className="text-sm text-text-secondary">{error ?? "Failed to load reports."}</p>
        </div>
        <Card><CardContent className="p-6 text-text-secondary">Could not load live reports. Check the network and server.</CardContent></Card>
      </div>
    );
  }

  const statusCounts = data.statusCounts as Record<string, number>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text">Reports</h1>
          <p className="text-sm text-text-secondary mt-1">Case, fee and document-turnaround reporting from the live database.</p>
        </div>
        <Button size="sm" onClick={() => pushToast({ type: "info", title: "Reports are live from the database", description: "All figures reflect the current database state." })}>Refresh</Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-text">Case intake by month</h2>
              <p className="text-xs text-text-secondary mt-1">New cases opened, rolling six months.</p>
            </div>
            <Badge variant="primary" size="sm">Live</Badge>
          </div>
          <div className="flex items-end gap-2 sm:gap-3 h-48 border-b border-divider pb-0">
            {data.monthly.map((m) => (
              <div key={m.label} className="flex-1 flex flex-col items-center justify-end gap-2 group">
                <span className="text-[10px] font-semibold text-text-secondary opacity-0 group-hover:opacity-100 transition-opacity">{m.value}</span>
                <div
                  className="w-full rounded-t-md bg-royal hover:bg-primary transition-colors"
                  style={{ height: `${data.monthly.length > 0 ? (m.value / Math.max(...data.monthly.map((x) => x.value))) * 100 : 0}%` }}
                  title={`${m.label}: ${m.value} cases`}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-2 sm:gap-3 mt-2">
            {data.monthly.map((m) => (
              <span key={m.label} className="flex-1 text-center text-[10px] text-text-secondary">{m.label}</span>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-text">Cases by package</h2>
          <p className="text-xs text-text-secondary mt-1 mb-4">Case distribution across tiers.</p>
          <div className="flex items-center gap-5">
            <svg viewBox="0 0 160 160" className="w-32 h-32 shrink-0" role="img" aria-label="Donut chart of cases by package">
              <circle cx="80" cy="80" r="60" fill="none" stroke="var(--color-primary-50)" strokeWidth={18} />
              {data.donut.map((s) => (
                <circle
                  key={s.label}
                  cx="80"
                  cy="80"
                  r="60"
                  fill="none"
                  stroke={s.color ?? "#315FEA"}
                  strokeWidth={18}
                  strokeDasharray={s.dash}
                  strokeDashoffset={s.offset}
                  transform="rotate(-90 80 80)"
                />
              ))}
              <text x="80" y="76" textAnchor="middle" className="fill-text" fontSize="22" fontWeight="700">{data.totals.cases}</text>
              <text x="80" y="94" textAnchor="middle" className="fill-text-secondary" fontSize="10">cases</text>
            </svg>
            <ul className="space-y-3 flex-1">
              {data.donut.map((d) => (
                <li key={d.key} className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color ?? "#315FEA" }} />
                  <span className="text-text-secondary flex-1">{d.label.replace(/_/g, " ")}</span>
                  <span className="font-semibold text-text">{d.pct ?? Math.round((d.value / Math.max(data.totals.cases, 1)) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-divider">
          <h2 className="text-base font-semibold text-text">Case volumes by status</h2>
          <p className="text-xs text-text-secondary mt-1">Current distribution across the live pipeline.</p>
        </div>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-primary-50/50">
                <tr className="border-b border-divider">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Cases</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Share</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Distribution</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(statusCounts).length > 0 ? Object.entries(statusCounts) : [["—", 0]] as [string, number][]).map(([status, rawCount]) => {
                  const count = Number(rawCount);
                  return (
                  <tr key={status} className="border-b border-divider/60 hover:bg-primary-50/30">
                    <td className="px-4 py-3"><Badge variant={STATUS_VARIANT[status] ?? "default"} size="sm">{status}</Badge></td>
                    <td className="px-4 py-3 text-sm font-semibold text-text">{count}</td>
                    <td className="px-4 py-3 text-xs text-text-secondary">{data.totals.cases > 0 ? `${((count / data.totals.cases) * 100).toFixed(1)}%` : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="w-full max-w-xs h-2 rounded-full bg-primary-50 overflow-hidden">
                        <div className="h-full rounded-full bg-teal" style={{ width: `${data.totals.cases > 0 ? (count / data.totals.cases) * 100 : 0}%` }} />
                      </div>
                    </td>
                  </tr>
                ); })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-divider">
            <h2 className="text-base font-semibold text-text">Revenue by month</h2>
            <p className="text-xs text-text-secondary mt-1">Cumulative disclosed fees to date.</p>
          </div>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead className="bg-primary-50/50">
                  <tr className="border-b border-divider">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Month</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Cumulative</th>
                  </tr>
                </thead>
                <tbody>
                  {data.revenue.map((r) => (
                    <tr key={r.label} className="border-b border-divider/60 hover:bg-primary-50/30">
                      <td className="px-4 py-3 text-sm font-medium text-text">{r.label}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-text">{formatCents(r.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-divider">
            <h2 className="text-base font-semibold text-text">Document turnaround</h2>
            <p className="text-xs text-text-secondary mt-1">Average review time by category.</p>
          </div>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead className="bg-primary-50/50">
                  <tr className="border-b border-divider">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Category</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Avg. time</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Reviewed</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {data.turnover?.map((r) => (
                    <tr key={r.category} className="border-b border-divider/60 hover:bg-primary-50/30">
                      <td className="px-4 py-3 text-sm font-medium text-text">{r.category}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-text">{r.avgDays} days</td>
                      <td className="px-4 py-3 text-xs text-text-secondary">{r.reviewedCount}</td>
                      <td className="px-4 py-3 text-xs text-teal">{r.sla}</td>
                    </tr>
                  )) || (
                    <tr><td colSpan={4} className="px-4 py-3 text-sm text-text-secondary">No turnaround data</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
