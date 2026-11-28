"use client";

import { useEffect, useState, useCallback } from "react";
import { useToast, Badge, Button, Card, CardContent, Alert, Table, TableHead, TableRow, TableHeader, TableCell } from "@/components/ui";

type Order = {
  id: string; reference: string; packageName: string; amountCents: number;
  customerName: string; customerEmail: string; customerPhone: string | null;
  bankKey: string | null; status: string; proofName: string | null;
  createdAt: string; confirmedAt: string | null;
};

const STATUS: Record<string, "warning" | "primary" | "success" | "error" | "default"> = {
  awaiting_payment: "warning",
  awaiting_confirmation: "primary",
  confirmed: "success",
  cancelled: "error",
};

export default function AdminOrdersPage() {
  const { pushToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Could not load orders.");
      setOrders(data.orders);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load orders.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function act(reference: string, action: "confirm" | "cancel") {
    setBusy(reference);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, action }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Could not update order.");
      setOrders((prev) => prev.map((o) => (o.reference === reference ? data.order : o)));
      pushToast({ type: "success", title: action === "confirm" ? "Payment confirmed" : "Order cancelled" });
    } catch (e) {
      pushToast({ type: "error", title: "Update failed", description: e instanceof Error ? e.message : undefined });
    } finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text">Orders</h1>
          <p className="text-sm text-text-secondary mt-1">Direct EFT purchases. Confirm deposits after matching them to the reference.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>Refresh</Button>
      </div>

      <Alert variant="info" title="Direct payment flow">
        Clients pay by bank transfer and submit a proof notification. Their order stays <strong>awaiting confirmation</strong> until you verify the deposit and click Confirm. Bank details shown to clients are placeholders in <span className="font-mono">site-config.ts</span>.
      </Alert>

      {error && <Alert variant="error" title="Error">{error}</Alert>}

      {loading ? (
        <p className="text-text-secondary p-6">Loading orders…</p>
      ) : orders.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-text-secondary">No orders yet.</CardContent></Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHead>
                <TableHeader>Reference</TableHeader>
                <TableHeader>Client</TableHeader>
                <TableHeader>Package</TableHeader>
                <TableHeader>Amount</TableHeader>
                <TableHeader>Bank</TableHeader>
                <TableHeader>Proof</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Action</TableHeader>
              </TableHead>
              <tbody>
                {orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs">{o.reference}</TableCell>
                    <TableCell><span className="font-medium">{o.customerName}</span><br /><span className="text-xs text-text-secondary">{o.customerEmail}</span></TableCell>
                    <TableCell>{o.packageName}</TableCell>
                    <TableCell className="font-bold">R{(o.amountCents / 100).toLocaleString("en-ZA")}</TableCell>
                    <TableCell className="text-xs">{o.bankKey ?? "—"}</TableCell>
                    <TableCell className="text-xs">{o.proofName ? "Submitted" : "—"}</TableCell>
                    <TableCell><Badge variant={STATUS[o.status] ?? "default"} size="sm">{o.status.replaceAll("_", " ")}</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {o.status !== "confirmed" && (
                          <Button size="sm" onClick={() => void act(o.reference, "confirm")} disabled={busy === o.reference}>Confirm</Button>
                        )}
                        {(o.status === "awaiting_payment" || o.status === "awaiting_confirmation") && (
                          <Button size="sm" variant="outline" onClick={() => void act(o.reference, "cancel")} disabled={busy === o.reference}>Cancel</Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
