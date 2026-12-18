import { randomUUID } from "node:crypto";
import type { Booking, Practice, Service } from "./types.ts";

// Practice-local times as "YYYY-MM-DDTHH:mm". UTC Date objects internally, no DST maths.
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const iso = (d: Date) => d.toISOString().slice(0, 16);
const parse = (s: string) => new Date(`${s}:00Z`);

export function findService(p: Practice, text: string): Service | null {
  const lower = text.toLowerCase();
  let best: { s: Service; len: number } | null = null;
  for (const s of p.services) for (const a of [s.name.toLowerCase(), ...s.aliases]) {
    if (lower.includes(a) && (!best || a.length > best.len)) best = { s, len: a.length };
  }
  return best?.s ?? null;
}

export class Calendar {
  bookings: Booking[] = [];
  constructor(private p: Practice) {}

  available(serviceId: string, now: Date, count = 2): string[] {
    const svc = this.p.services.find((s) => s.id === serviceId);
    if (!svc) return [];
    // emergencies get the soonest gap with 30 min notice, everything else needs 2 hours
    const earliest = new Date(now.getTime() + (serviceId === "emergency" ? 30 : 120) * 60_000);
    const out: string[] = [];
    for (let day = 0; day < 28 && out.length < count; day++) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + day));
      const hours = this.p.hours[DAYS[d.getUTCDay()]];
      if (!hours) continue;
      const [open, close] = hours.map(toMin);
      for (let t = open; t + svc.minutes <= close && out.length < count; t += 15) {
        const s = new Date(d.getTime() + t * 60_000);
        const e = new Date(s.getTime() + svc.minutes * 60_000);
        if (s < earliest || this.bookings.some((b) => parse(b.start) < e && parse(b.end) > s)) continue;
        out.push(iso(s));
        t += 120; // offer spread-out choices, not back to back
      }
    }
    return out;
  }

  book(serviceId: string, start: string, name: string, phone: string): Booking {
    const svc = this.p.services.find((s) => s.id === serviceId);
    if (!svc) throw new Error(`Unknown service ${serviceId}`);
    const s = parse(start), e = new Date(s.getTime() + svc.minutes * 60_000);
    if (this.bookings.some((b) => parse(b.start) < e && parse(b.end) > s)) throw new Error("That time has just gone");
    const b: Booking = { id: randomUUID().slice(0, 6).toUpperCase(), serviceId, start, end: iso(e), name, phone };
    this.bookings.push(b);
    return b;
  }
}

/** How a time sounds when spoken: "Wednesday the 23rd at half past two" */
export function spokenSlot(slot: string, now: Date): string {
  const d = parse(slot);
  const dayDiff = Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 86_400_000);
  const weekday = d.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  const n = d.getUTCDate();
  const suffix = n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
  const day = dayDiff === 0 ? "today" : dayDiff === 1 ? "tomorrow" : `${weekday} the ${n}${suffix}`;
  const h = d.getUTCHours(), m = d.getUTCMinutes(), h12 = h % 12 || 12;
  const time = m === 0 ? `${h12} o'clock` : m === 30 ? `half past ${h12}` : m === 15 ? `quarter past ${h12}` : m === 45 ? `quarter to ${(h12 % 12) + 1}` : `${h12}:${String(m).padStart(2, "0")}`;
  const part = h < 12 ? "in the morning" : h < 17 ? "in the afternoon" : "in the evening";
  return `${day} at ${time} ${part}`;
}
