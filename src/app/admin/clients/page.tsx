"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast, Badge, Button, Card, CardContent, Input, Select, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";

type ClientStatus = "Active" | "Pending" | "Inactive";

interface LiveClient {
  id: string;
  fullName: string;
  email: string;
  roleId: string;
  isActive: boolean;
  isSuspended: boolean;
  failedLoginCount: number;
  createdAt: string;
}

interface ClientRow {
  name: string;
  initials: string;
  email: string;
  phone: string;
  status: ClientStatus;
  cases: number;
  joined: string;
  location: string;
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

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "—";
  }
}

function toClientRow(c: LiveClient): ClientRow {
  return {
    name: c.fullName,
    initials: initialsOf(c.fullName),
    email: c.email,
    phone: "—",
    status: c.roleId === "client" ? "Active" : "Inactive",
    cases: 0,
    joined: formatDate(c.createdAt),
    location: "—",
  };
}

export default function AdminClientsPage() {
  const { pushToast } = useToast();
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/clients", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.clients)) {
        setRows(data.clients.map(toClientRow));
      } else {
        pushToast({ type: "error", title: "Load failed", description: "Could not load clients." });
      }
    } catch {
      pushToast({ type: "error", title: "Load failed", description: "Could not fetch clients." });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const filtered = rows.filter((c) => {
    const statusMatch = status === "all" || c.status === status;
    const textMatch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q);
    return statusMatch && textMatch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text">Clients</h1>
          <p className="text-sm text-text-secondary mt-1">Client directory and linked case counts.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => pushToast({ type: "info", title: "Export is a demo preview", description: "No file was generated." })}>
          Export list
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-3">
          Loading client directory from the database… no static records are shown.
        </p>
      ) : (
        <p className="text-xs text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-2.5">Live from the database — no demo records shown.</p>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col lg:flex-row gap-3 p-4 border-b border-divider">
          <div className="flex-1">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email…" aria-label="Search clients" />
          </div>
          <div className="w-full sm:w-44">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "all", label: "All statuses" }, { value: "Active", label: "Active" }, { value: "Pending", label: "Pending" }, { value: "Inactive", label: "Inactive" }]} aria-label="Filter clients by status" />
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-text-secondary">Loading clients…</p>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm font-semibold text-text">No clients match your filters</p>
              <p className="text-xs text-text-secondary mt-1">Adjust your search or status filter.</p>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => { setQuery(""); setStatus("all"); }}>Clear filters</Button>
            </div>
          ) : (
            <Table>
              <TableHead>
                <TableHeader>Client</TableHeader>
                <TableHeader>Contact</TableHeader>
                <TableHeader>Location</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Linked cases</TableHeader>
                <TableHeader>Joined</TableHeader>
              </TableHead>
              <tbody>
                {filtered.map((c) => (
                  <TableRow key={c.email}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-full bg-royal-50 text-royal text-[11px] font-bold flex items-center justify-center shrink-0">{c.initials}</span>
                        <span className="text-sm font-medium whitespace-nowrap">{c.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs text-text">{c.email}</p>
                      <p className="text-[11px] text-text-secondary mt-0.5">{c.phone}</p>
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary whitespace-nowrap">{c.location}</TableCell>
                    <TableCell><Badge variant={STATUS_VARIANT[c.status]} size="sm">{c.status}</Badge></TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text">
                        <span className="w-6 h-6 rounded-md bg-primary-50 text-primary flex items-center justify-center text-[11px]">{c.cases}</span>
                        {c.cases === 1 ? "case" : "cases"}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary whitespace-nowrap">{c.joined}</TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
        <div className="px-4 py-3 border-t border-divider text-xs text-text-secondary">
          Showing {filtered.length} of {rows.length} clients
        </div>
      </Card>
    </div>
  );
}

const STATUS_VARIANT: Record<ClientStatus, "success" | "warning" | "default"> = {
  Active: "success",
  Pending: "warning",
  Inactive: "default",
};
