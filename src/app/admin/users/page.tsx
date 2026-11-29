"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast, Badge, Button, Card, CardContent, Input, Select, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";

interface LiveUser {
  id: string;
  fullName: string;
  email: string;
  roleId: string;
  isActive: boolean;
  isSuspended: boolean;
  failedLoginCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

interface StaffRow {
  name: string;
  initials: string;
  email: string;
  role: string;
  roleTone: "royal" | "primary" | "teal" | "ghost";
  status: "Active" | "Suspended" | "Invited";
  lastActive: string;
}

const ROLE_TONE: Record<string, StaffRow["roleTone"]> = {
  super_admin: "royal",
  administrator: "royal",
  case_manager: "primary",
  document_reviewer: "teal",
  finance_officer: "ghost",
  "customer_support": "ghost",
};

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super admin",
  administrator: "Administrator",
  case_manager: "Case manager",
  document_reviewer: "Document reviewer",
  finance_officer: "Finance officer",
  customer_support: "Customer support",
  client: "Client",
};

const STATUS_VARIANT: Record<string, "success" | "error" | "warning"> = {
  Active: "success",
  Suspended: "error",
  Invited: "warning",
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

function toStaffRow(u: LiveUser): StaffRow {
  return {
    name: u.fullName,
    initials: initialsOf(u.fullName),
    email: u.email,
    role: ROLE_LABEL[u.roleId] ?? u.roleId,
    roleTone: ROLE_TONE[u.roleId] ?? "ghost",
    status: u.isActive ? (u.isSuspended ? "Suspended" : "Active") : "Invited",
    lastActive: u.lastLoginAt ? formatDate(u.lastLoginAt) : "Now",
  };
}

export default function AdminUsersPage() {
  const { pushToast } = useToast();
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.users)) {
        setRows(data.users.map(toStaffRow));
      } else {
        pushToast({ type: "error", title: "Load failed", description: "Could not load users." });
      }
    } catch {
      pushToast({ type: "error", title: "Load failed", description: "Could not fetch users." });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const filtered = rows.filter((u) => {
    const roleMatch = role === "all" || u.role === role;
    const textMatch = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    return roleMatch && textMatch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text">Users</h1>
          <p className="text-sm text-text-secondary mt-1">Staff accounts and role assignments.</p>
        </div>
        <Button size="sm" leftIcon={<span className="text-base leading-none">+</span>} onClick={() => pushToast({ type: "info", title: "Invitations are a demo preview", description: "No email was sent." })}>
          Invite user
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-3">
          Loading staff directory from the database… no static records are shown.
        </p>
      ) : (
        <p className="text-xs text-text-secondary bg-primary-50 border border-divider rounded-lg px-4 py-2.5">Live from the database — no demo records shown.</p>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-divider">
          <div className="flex-1">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or email…" aria-label="Search staff" />
          </div>
          <div className="w-full sm:w-52">
            <Select value={role} onChange={(e) => setRole(e.target.value)} options={[{ value: "all", label: "All roles" }, { value: "Super admin", label: "Super admin" }, { value: "Case manager", label: "Case manager" }, { value: "Document reviewer", label: "Document reviewer" }, { value: "Finance officer", label: "Finance officer" }, { value: "Customer support", label: "Customer support" }]} aria-label="Filter by role" />
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-text-secondary">Loading users…</p>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm font-semibold text-text">No staff match your filters</p>
              <p className="text-xs text-text-secondary mt-1">Try a different role or search term.</p>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => { setQuery(""); setRole("all"); }}>Clear filters</Button>
            </div>
          ) : (
            <Table>
              <TableHead>
                <TableHeader>Name</TableHeader>
                <TableHeader>Email</TableHeader>
                <TableHeader>Role</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Last active</TableHeader>
                <TableHeader><span className="block text-right">Actions</span></TableHeader>
              </TableHead>
              <tbody>
                {filtered.map((u) => (
                  <TableRow key={u.email}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center shrink-0">{u.initials}</span>
                        <span className="text-sm font-medium whitespace-nowrap">{u.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary">{u.email}</TableCell>
                    <TableCell><Badge variant={u.roleTone} size="sm">{u.role}</Badge></TableCell>
                    <TableCell><Badge variant={STATUS_VARIANT[u.status]} size="sm">{u.status}</Badge></TableCell>
                    <TableCell className="text-xs text-text-secondary whitespace-nowrap">{u.lastActive}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => pushToast({ type: "info", title: "Role editing is a demo preview" })}>Edit role</Button>
                        <Button variant="ghost" size="sm" onClick={() => pushToast({ type: "warning", title: u.status === "Suspended" ? "Reactivate is a demo preview" : "Suspend is a demo preview", description: u.name })}>
                          {u.status === "Suspended" ? "Reactivate" : "Suspend"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
        <div className="px-4 py-3 border-t border-divider text-xs text-text-secondary">
          Showing {filtered.length} of {rows.length} staff accounts
        </div>
      </Card>
    </div>
  );
}
