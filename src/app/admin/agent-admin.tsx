"use client";

import { useCallback, useEffect, useState } from "react";

interface AdminAgent {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  requiresApproval: boolean;
}

interface AgentDraft {
  name: string;
  description: string;
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? `Request failed with status ${response.status}`);
  return data as T;
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** UC5 (v0.4): Admin maintains the catalogue of reservable AI Agents. */
export default function AgentAdmin() {
  const [agents, setAgents] = useState<AdminAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [draft, setDraft] = useState<AgentDraft & { requiresApproval: boolean }>({ name: "", description: "", requiresApproval: false });
  const [editing, setEditing] = useState<(AgentDraft & { id: string }) | null>(null);

  const load = useCallback(async () => {
    setAgents(await requestJson<AdminAgent[]>("/api/admin/agents"));
  }, []);

  useEffect(() => {
    let ignore = false;
    async function loadInitialData() {
      try {
        await load();
      } catch (caught) {
        if (!ignore) setFeedback({ type: "error", text: caught instanceof Error ? caught.message : "Agenty se nepodařilo načíst" });
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    void loadInitialData();
    return () => {
      ignore = true;
    };
  }, [load]);

  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    setFeedback(null);
    try {
      await work();
      setFeedback({ type: "success", text: success });
      await load();
      return true;
    } catch (caught) {
      setFeedback({ type: "error", text: caught instanceof Error ? caught.message : "Operace se nezdařila" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const created = await run(
      () => requestJson("/api/admin/agents", jsonInit("POST", draft)),
      `Agent ${draft.name.trim()} byl přidán.`,
    );
    if (created) setDraft({ name: "", description: "", requiresApproval: false });
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const saved = await run(
      () => requestJson(`/api/admin/agents/${editing.id}`, jsonInit("PATCH", { name: editing.name, description: editing.description })),
      "Agent byl upraven.",
    );
    if (saved) setEditing(null);
  }

  function patch(agent: AdminAgent, change: Partial<Pick<AdminAgent, "isActive" | "requiresApproval">>, success: string) {
    void run(() => requestJson(`/api/admin/agents/${agent.id}`, jsonInit("PATCH", change)), success);
  }

  return (
    <section className="mt-14">
      <div className="mb-4">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">Správa agentů</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Neaktivní agent nepřijímá nové rezervace; jeho dosavadní rezervace zůstávají. Změna schvalování platí pro nově vytvořené rezervace.
        </p>
      </div>

      {feedback && (
        <p role="status" className={`notice mb-6 ${feedback.type === "error" ? "notice-error" : "notice-success"}`}>
          {feedback.text}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <form onSubmit={create} className="panel grid gap-4 p-6">
          <h3 className="text-lg font-semibold tracking-tight">Nový agent</h3>
          <label className="field-label">Název<input required minLength={2} maxLength={100} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="field" /></label>
          <label className="field-label">Popis (volitelné)<textarea maxLength={500} rows={2} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className="field resize-none" /></label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={draft.requiresApproval} onChange={(event) => setDraft({ ...draft, requiresApproval: event.target.checked })} />
            Rezervace vyžadují schválení
          </label>
          <button type="submit" disabled={busy} className="button-primary">Přidat agenta</button>
        </form>

        {loading ? (
          <div className="skeleton h-64" />
        ) : (
          <ul className="panel divide-y divide-line">
            {agents.map((agent) => (
              <li key={agent.id} className="p-5">
                {editing?.id === agent.id ? (
                  <form onSubmit={saveEdit} className="grid gap-3">
                    <label className="field-label">Název<input required minLength={2} maxLength={100} value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} className="field" /></label>
                    <label className="field-label">Popis<textarea maxLength={500} rows={2} value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} className="field resize-none" /></label>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" disabled={busy} className="button-primary h-9 px-3">Uložit</button>
                      <button type="button" onClick={() => setEditing(null)} disabled={busy} className="button-secondary h-9 px-3">Zpět</button>
                    </div>
                  </form>
                ) : (
                  <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium text-ink">{agent.name}</h3>
                        <span className={`status font-sans text-xs tracking-normal ${agent.isActive ? "status-CONFIRMED" : "status-CANCELLED"}`}>
                          {agent.isActive ? "Aktivní" : "Neaktivní"}
                        </span>
                        <span className={`status font-sans text-xs tracking-normal ${agent.requiresApproval ? "status-PENDING_APPROVAL" : "status-CONFIRMED"}`}>
                          {agent.requiresApproval ? "Vyžaduje schválení" : "Okamžité potvrzení"}
                        </span>
                      </div>
                      {agent.description && <p className="mt-1 text-sm text-ink-muted">{agent.description}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setEditing({ id: agent.id, name: agent.name, description: agent.description ?? "" })} disabled={busy} className="button-secondary h-9 px-3">Upravit</button>
                      <button type="button" onClick={() => patch(agent, { requiresApproval: !agent.requiresApproval }, agent.requiresApproval ? "Agent už nevyžaduje schválení." : "Agent nyní vyžaduje schválení.")} disabled={busy} className="button-secondary h-9 px-3">
                        {agent.requiresApproval ? "Zrušit schvalování" : "Vyžadovat schválení"}
                      </button>
                      <button type="button" onClick={() => patch(agent, { isActive: !agent.isActive }, agent.isActive ? "Agent byl deaktivován." : "Agent byl aktivován.")} disabled={busy} className={agent.isActive ? "button-danger h-9 px-3" : "button-primary h-9 px-3"}>
                        {agent.isActive ? "Deaktivovat" : "Aktivovat"}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
