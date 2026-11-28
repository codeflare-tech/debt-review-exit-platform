"use client";

import { useEffect, useState, useCallback } from "react";
import { useToast, Badge, Button, Card, CardContent, Input, Textarea, Alert } from "@/components/ui";

interface EditablePackage {
  id: string;
  code: string;
  slug: string;
  name: string;
  tier: string;
  description: string;
  priceCents: number;
  durationLabel: string;
  targetServiceWeeks: number;
  featuresText: string;
  featured: boolean;
  updatedAt: string;
}

function featuresToWeeks(label: string): number {
  const l = label.toLowerCase();
  if (l.includes("less than") || l.includes("day")) return 0;
  if (l.includes("week")) { const n = parseInt(l, 10); return Number.isFinite(n) ? n : 3; }
  if (l.includes("month")) { const n = parseInt(l, 10); return Number.isFinite(n) ? n * 4 : 12; }
  return 0;
}

export default function AdminPackagesPage() {
  const { pushToast } = useToast();
  const [draft, setDraft] = useState<EditablePackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/packages", { cache: "no-store" });
      const data = await res.json();
      if (!data.ok || !Array.isArray(data.packages)) throw new Error(data.error ?? "Load failed");
      setDraft(
        data.packages.map((p: Record<string, unknown>, i: number) => ({
          id: String(p.id),
          code: String.fromCharCode(65 + i),
          slug: String(p.slug),
          name: String(p.name),
          tier: String(p.tier ?? ""),
          description: String(p.description ?? ""),
          priceCents: Number(p.priceCents),
          durationLabel: String(p.durationLabel ?? ""),
          targetServiceWeeks: Number(p.targetServiceWeeks ?? 0),
          featuresText: (p.features as string[]).join("\n"),
          featured: Boolean(p.featured),
          updatedAt: String(p.updatedAt ?? ""),
        }))
      );
      setDirty(false);
      setLastSaved(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load packages");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const updateField = <K extends keyof EditablePackage>(slug: string, field: K, value: EditablePackage[K]) => {
    setDraft((prev) => prev.map((p) => (p.slug === slug ? { ...p, [field]: value } : p)));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/packages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packages: draft.map((p) => ({
            slug: p.slug,
            name: p.name,
            tier: p.tier,
            description: p.description,
            priceCents: p.priceCents,
            durationLabel: p.durationLabel,
            targetServiceWeeks: featuresToWeeks(p.durationLabel),
            featured: p.featured,
            features: p.featuresText.split("\n").map((f) => f.trim()).filter(Boolean),
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error ?? "Save failed");
      setDirty(false);
      setLastSaved(data.savedAt ?? new Date().toISOString());
      pushToast({ type: "success", title: "Packages saved", description: "Changes are now live on the public site." });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not save packages";
      setError(msg);
      pushToast({ type: "error", title: "Save failed", description: msg });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-text-secondary">Loading packages…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text">Packages</h1>
          <p className="text-sm text-text-secondary mt-1">
            Edit the three published packages. Saving writes to the database and updates the public site.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={saving}>Reload</Button>
          <Button size="sm" onClick={() => void handleSave()} disabled={saving || !dirty || draft.length === 0}>
            {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" title="Error">{error}</Alert>}

      {lastSaved && !dirty && (
        <p className="text-xs font-semibold text-success bg-green-50 border border-green-200 rounded-lg px-4 py-2.5">
          Saved to database at {new Date(lastSaved).toLocaleString("en-ZA")} — reflected on the public site.
        </p>
      )}
      {dirty && (
        <p className="text-xs font-semibold text-warning bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-2.5">
          You have unsaved changes. Click “Save changes” to publish them.
        </p>
      )}

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {draft.map((p) => (
          <Card key={p.slug} className={`overflow-hidden ${p.featured ? "border-royal shadow-md ring-2 ring-royal/10" : ""}`}>
            <div className="px-5 py-4 border-b border-divider flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal">Package {p.code}</p>
                <p className="text-sm font-semibold text-text mt-0.5">{p.tier}</p>
              </div>
              {p.featured ? <Badge variant="royal" size="sm">Most popular</Badge> : <Badge variant="default" size="sm">Standard</Badge>}
            </div>

            <CardContent className="space-y-4 p-5">
              <Input
                label="Package name"
                value={p.name}
                onChange={(e) => updateField(p.slug, "name", e.target.value)}
                aria-label={`Package ${p.code} name`}
              />
              <Input
                label="Tier label"
                value={p.tier}
                onChange={(e) => updateField(p.slug, "tier", e.target.value)}
                aria-label={`Package ${p.code} tier`}
              />

              <p className="text-xs text-text-secondary leading-relaxed">{p.description}</p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-1.5" htmlFor={`price-${p.slug}`}>
                    Price (ZAR)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-text-secondary">R</span>
                    <input
                      id={`price-${p.slug}`}
                      type="number"
                      min={0}
                      value={p.priceCents / 100}
                      onChange={(e) => updateField(p.slug, "priceCents", Math.round(Number(e.target.value) * 100))}
                      className="w-full bg-surface border border-divider rounded-lg pl-7 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-royal/20 focus:border-royal"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-1.5" htmlFor={`dur-${p.slug}`}>
                    Duration
                  </label>
                  <input
                    id={`dur-${p.slug}`}
                    type="text"
                    value={p.durationLabel}
                    onChange={(e) => updateField(p.slug, "durationLabel", e.target.value)}
                    className="w-full bg-surface border border-divider rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-royal/20 focus:border-royal"
                  />
                </div>
              </div>

              <Textarea
                label="Features (one per line)"
                value={p.featuresText}
                onChange={(e) => updateField(p.slug, "featuresText", e.target.value)}
                rows={7}
                aria-label={`Package ${p.code} features`}
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-text-secondary">
                  {p.featuresText.split("\n").filter((f) => f.trim()).length} features
                </span>
                <span className="text-sm font-heading font-bold text-primary">
                  R{(p.priceCents / 100).toLocaleString("en-ZA")} <span className="text-xs font-normal text-text-secondary">/ {p.durationLabel}</span>
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex justify-end">
        <Button onClick={() => void handleSave()} disabled={saving || !dirty || draft.length === 0}>
          {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </Button>
      </div>

      <p className="text-xs text-text-secondary text-center pb-2">
        Fees are disclosed and accepted in writing before any work begins. No upfront deposit, instalment plan or
        subscription is offered or collected in this preview.
      </p>
    </div>
  );
}
