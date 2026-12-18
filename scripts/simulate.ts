// Plays five fake phone calls through the receptionist (no Twilio, no API key needed)
// and writes the owner's call log to examples/calls.html.
import { readFileSync, writeFileSync } from "node:fs";
import { MockBrain } from "../src/brain/mock.ts";
import { Calendar } from "../src/calendar.ts";
import { renderCalls } from "../src/calls-page.ts";
import { Receptionist } from "../src/receptionist.ts";
import type { Practice } from "../src/types.ts";

const practice: Practice = JSON.parse(readFileSync(new URL("../practice.example.json", import.meta.url), "utf8"));
const r = new Receptionist(practice, new Calendar(practice), new MockBrain());

// Ofcom drama numbers, not real people
const calls: { from: string; at: string; lines: string[] }[] = [
  { from: "+447700900211", at: "2026-12-14T08:02", lines: ["Hi, I need to book a check up", "The second one please", "It's Grace Okafor", "No that's all, thank you"] },
  { from: "+447700900342", at: "2026-12-14T08:40", lines: ["I've got really bad toothache, it's been keeping me up", "The first one", "Daniel Price", "No thanks"] },
  { from: "+447700900477", at: "2026-12-14T10:15", lines: ["How much is teeth whitening?", "Not right now, I'll think about it. Bye"] },
  { from: "+447700900518", at: "2026-12-14T12:31", lines: ["Can I leave a message for the practice manager?", "It's about an invoice for my last visit, can she call me back", "No, that's it"] },
  { from: "+447700900693", at: "2026-12-14T19:48", lines: ["My face is really swollen and I'm struggling to breathe"] },
];

for (const [i, c] of calls.entries()) {
  const sid = `CA_demo_${i}`;
  let t = new Date(`${c.at}:00Z`);
  console.log(`\n📞 ${c.from}\nElla: ${r.greeting(sid, c.from, t)}`);
  for (const line of c.lines) {
    t = new Date(t.getTime() + 25_000);
    const res = await r.hear(sid, line, t);
    console.log(`Caller: ${line}\nElla: ${res.say}${res.then !== "listen" ? `  [${res.then}]` : ""}`);
    if (res.then !== "listen") break;
  }
  const done = r.end(sid, new Date(t.getTime() + 15_000));
  console.log(`→ ${done?.summary}`);
}

writeFileSync(new URL("../examples/calls.html", import.meta.url), renderCalls([...r.calls.values()], practice));
console.log("\nWrote examples/calls.html");
