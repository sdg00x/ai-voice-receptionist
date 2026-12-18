import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MockBrain } from "../src/brain/mock.ts";
import { isRedFlag } from "../src/brain/safety.ts";
import { Calendar, spokenSlot } from "../src/calendar.ts";
import { Receptionist } from "../src/receptionist.ts";
import { sayAndListen, sayAndTransfer } from "../src/twiml.ts";
import type { Practice } from "../src/types.ts";

const practice: Practice = JSON.parse(readFileSync(new URL("../practice.example.json", import.meta.url), "utf8"));
const now = new Date("2026-12-14T08:00:00Z"); // Monday
const make = () => new Receptionist(practice, new Calendar(practice), new MockBrain());

async function call(r: Receptionist, sid: string, lines: string[]) {
  r.greeting(sid, "+447700900001", now);
  let last;
  for (const l of lines) { last = await r.hear(sid, l, now); if (last.then !== "listen") break; }
  return { last: last!, state: r.calls.get(sid)! };
}

test("books an appointment end to end", async () => {
  const r = make();
  const { last, state } = await call(r, "a", ["I'd like a check up", "the first one", "My name is Grace Okafor", "no thanks"]);
  assert.equal(last.then, "hangup");
  assert.equal(state.outcome, "booked");
  assert.equal(state.name, "Grace Okafor");
  assert.equal(r.calendar.bookings.length, 1);
  assert.match(state.summary!, /Grace Okafor booked a check-up/);
});

test("emergency gets the soonest slot, routine needs 2 hours notice", () => {
  const cal = new Calendar(practice);
  const [e] = cal.available("emergency", now, 1);
  const [c] = cal.available("checkup", now, 1);
  assert.equal(e, "2026-12-14T09:00");
  assert.ok(c >= "2026-12-14T10:00");
});

test("red flags skip the AI and send the caller to 999", async () => {
  assert.ok(isRedFlag("my neck is swollen and I can't swallow"));
  assert.ok(!isRedFlag("I have toothache"));
  const r = make();
  const { last, state } = await call(r, "b", ["I'm struggling to breathe, my face is swollen"]);
  assert.match(last.say, /999/);
  assert.equal(last.then, "hangup");
  assert.equal(state.outcome, "emergency_advice");
  assert.match(state.summary!, /^URGENT/);
});

test("takes a message", async () => {
  const r = make();
  const { state } = await call(r, "c", ["Can I leave a message", "Please call me about my invoice", "no that's it"]);
  assert.equal(state.outcome, "message");
  assert.match(state.message!, /invoice/);
});

test("asks again when the caller's choice isn't clear, offers more if neither works", async () => {
  const r = make();
  r.greeting("d", "+447700900002", now);
  await r.hear("d", "I need a hygienist clean", now);
  const first = r.calls.get("d")!.offered!;
  assert.match((await r.hear("d", "hmm", now)).say, /first time or the second/);
  await r.hear("d", "neither of those", now);
  const more = r.calls.get("d")!.offered!;
  assert.ok(more[0] > first[1]);
});

test("times sound natural when spoken", () => {
  assert.equal(spokenSlot("2026-12-14T14:30", now), "today at half past 2 in the afternoon");
  assert.equal(spokenSlot("2026-12-15T09:00", now), "tomorrow at 9 o'clock in the morning");
  assert.equal(spokenSlot("2026-12-23T16:45", now), "Wednesday the 23rd at quarter to 5 in the afternoon");
});

test("TwiML escapes text and falls back when there's no one to transfer to", () => {
  assert.ok(sayAndListen("Fish & chips <now>").includes("Fish &amp; chips &lt;now&gt;"));
  assert.ok(sayAndTransfer("Putting you through.", undefined).includes("<Hangup/>"));
  assert.ok(sayAndTransfer("Putting you through.", "+447700900000").includes("<Dial>+447700900000</Dial>"));
});
