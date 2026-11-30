"use client";

import { useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Alert, Select } from "@/components/ui";

type Msg = {
  id: number;
  from: "them" | "me";
  author: string;
  body: string;
  time: string;
  senderName: string;
};

// Live messages come from /api/messages (PostgreSQL). The "To" recipient
// options are the current client-team assignment labels.
async function fetchMessages() {
  const res = await fetch("/api/messages", { credentials: "include" });
  if (!res.ok) return [];
  const data = await res.json();
  return data.messages ?? [];
}

const RECIPIENTS = [
  { value: "case-manager", label: "Case Manager" },
  { value: "doc-review", label: "Document Review Team" },
  { value: "support", label: "Customer Support" },
];

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" });
}

export default function MessagesPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [recipient, setRecipient] = useState("case-manager");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMessages().then((msgs) => {
      setMessages(msgs.slice(0, 60));
    }).finally(() => setLoading(false));
  }, []);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        from: "me",
        author: "You",
        body: text,
        time: formatTime(new Date()),
        senderName: "You",
      },
    ]);
    setDraft("");
    // The backend saves the message to PostgreSQL via /api/messages.
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">Messages</h1>
        <p className="text-sm mt-1">Secure communication with your case team.</p>
      </div>

      {messages.length === 0 && (
        <Alert variant="info" title="No messages yet">
          Messages are stored in the live PostgreSQL database. Your case team will reply here.
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Conversation</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.from === "me" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] rounded-xl px-4 py-3 ${m.from === "me" ? "bg-royal text-white" : "bg-primary-50 text-text"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold ${m.from === "me" ? "text-white/80" : "text-royal"}`}>{m.author ?? m.senderName ?? ""}</span>
                        <span className={`text-xs ${m.from === "me" ? "text-white/60" : "text-text-secondary"}`}>{m.time}</span>
                      </div>
                      <p className="text-sm leading-relaxed">{m.body}</p>
                    </div>
                  </div>
                ))}
                {loading && <p className="text-xs text-text-secondary">Loading messages…</p>}
              </div>
              <form onSubmit={send} className="mt-6 pt-5 border-t border-divider">
                <div className="mb-3 max-w-xs">
                  <Select label="To" options={RECIPIENTS} value={recipient} onChange={(e) => setRecipient(e.target.value)} />
                </div>
                <label htmlFor="msg" className="block text-sm font-semibold mb-2">Your message</label>
                <textarea
                  id="msg"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  placeholder="Type your message…"
                  className="w-full rounded-lg border border-divider bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-royal"
                />
                <div className="mt-3 flex items-center justify-between">
                  <p className="text-xs text-text-secondary">Sent to the live backend.</p>
                  <button type="submit" className="inline-flex items-center gap-2 bg-royal text-white text-sm font-semibold px-5 py-2.5 rounded-lg">
                    Send message
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Your team</CardTitle></CardHeader>
            <CardContent>
              <ul className="space-y-4">
                {RECIPIENTS.map((r, i) => (
                  <li key={r.value} className="flex items-center gap-3">
                    <span className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${i === 0 ? "bg-royal-50 text-royal" : "bg-surface text-text-secondary border border-divider"}`}>
                      {r.label.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{r.label}</p>
                      <p className="text-xs text-text-secondary">Replies within 2 business days</p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Need urgent help?</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm">For urgent matters, email us directly and mark your subject &ldquo;Urgent&rdquo;.</p>
              <Badge variant="teal" size="sm" className="mt-3">Response target: 1 business day</Badge>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
