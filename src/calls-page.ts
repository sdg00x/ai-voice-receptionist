import type { CallState, Practice } from "./types.ts";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const LABEL: Record<string, [string, string]> = {
  booked: ["Booked", "ok"], message: ["Message", "warn"], transferred: ["Put through", ""],
  emergency_advice: ["Urgent", "bad"], info: ["Enquiry", ""], hung_up: ["Hung up", ""],
};

export function renderCalls(calls: CallState[], practice: Practice): string {
  const list = [...calls].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const booked = list.filter((c) => c.outcome === "booked").length;
  const mins = (c: CallState) => c.endedAt ? Math.max(1, Math.round((Date.parse(c.endedAt) - Date.parse(c.startedAt)) / 60_000)) : 0;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Calls · ${esc(practice.name)}</title>
<style>
:root{--ink:#14161a;--muted:#6b7280;--line:#eceef1;--soft:#f6f7f9;--accent:#f26a1b}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 Inter,system-ui,-apple-system,sans-serif;color:var(--ink);background:#fff}
.wrap{max-width:1000px;margin:0 auto;padding:36px 24px}h1{font-size:24px;margin:0}.sub{color:var(--muted);margin:2px 0 24px}
.stats{display:flex;gap:12px;margin-bottom:24px}.stat{border:1px solid var(--line);border-radius:14px;padding:14px 18px;min-width:160px}
.stat b{display:block;font-size:24px}.stat span{color:var(--muted);font-size:13px}.stat.a b{color:var(--accent)}
.call{border:1px solid var(--line);border-radius:16px;margin-bottom:12px;overflow:hidden}
.head{display:flex;gap:12px;align-items:center;padding:14px 18px}.head .sum{flex:1}.head .meta{color:var(--muted);font-size:12px}
.pill{font-size:12px;padding:3px 10px;border-radius:99px;background:var(--soft);color:var(--muted);white-space:nowrap}
.pill.ok{background:#e9f8ef;color:#15803d}.pill.warn{background:#fff1e8;color:var(--accent)}.pill.bad{background:#fde8e8;color:#b91c1c}
details summary{cursor:pointer;color:var(--muted);font-size:13px;padding:0 18px 12px}
.t{padding:4px 18px 16px;display:grid;gap:6px}.line{font-size:13.5px;display:grid;grid-template-columns:92px 1fr}.line b{color:var(--muted);font-weight:500}
</style></head><body><div class="wrap">
<h1>Calls</h1><p class="sub">${esc(practice.name)} · answered by ${esc(practice.receptionistName)}, the AI receptionist</p>
<div class="stats">
<div class="stat"><b>${list.length}</b><span>calls answered</span></div>
<div class="stat a"><b>${booked}</b><span>appointments booked</span></div>
<div class="stat"><b>${list.filter((c) => c.outcome === "message" || c.outcome === "info").length}</b><span>to call back</span></div>
<div class="stat"><b>${list.length ? (list.reduce((n, c) => n + mins(c), 0) / list.length).toFixed(1) : 0} min</b><span>average call</span></div>
</div>
${list.map((c) => {
  const [label, cls] = LABEL[c.outcome ?? "hung_up"];
  return `<div class="call"><div class="head"><span class="pill ${cls}">${label}</span><div class="sum">${esc(c.summary ?? "In progress…")}</div><div class="meta">${c.startedAt.slice(5, 16).replace("T", " ")} · ${mins(c)} min</div></div>
<details${c.outcome === "emergency_advice" || list.indexOf(c) === 0 ? " open" : ""}><summary>Transcript</summary><div class="t">${c.transcript.map((l) => `<div class="line"><b>${l.who === "caller" ? "Caller" : practice.receptionistName}</b>${esc(l.text)}</div>`).join("")}</div></details></div>`;
}).join("")}
</div></body></html>`;
}
