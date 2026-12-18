import { findService, spokenSlot } from "../calendar.ts";
import type { TurnResult } from "../types.ts";
import type { Brain, TurnContext } from "./index.ts";

// A scripted receptionist so the project runs with no API key.
// It shows the real call flow. The Claude brain handles free-flowing conversation.

const has = (t: string, words: string[]) => words.some((w) => t.includes(w));
const a = (word: string) => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);
const FIRST = ["first", "one", "1", "earlier", "sooner", "former"];
const SECOND = ["second", "two", "2", "later", "latter", "other one"];
const NEITHER = ["neither", "none", "something else", "another", "different"];
const BYE = ["no thanks", "no thank you", "that's all", "thats all", "that's it", "no that's", "nothing else", "bye", " no "];
const HUMAN = ["speak to", "talk to", "a person", "someone", "real person", "receptionist", "dentist directly"];
const MESSAGE = ["message", "call me back", "callback", "ring me back"];

export class MockBrain implements Brain {
  name = "mock";

  async turn({ practice: p, calendar, call, said, now }: TurnContext): Promise<TurnResult> {
    const t = ` ${said.toLowerCase().replace(/[.,!?]/g, "")} `;
    const listen = (say: string): TurnResult => ({ say, then: "listen" });

    switch (call.step ?? "intent") {
      case "pick": {
        const slots = call.offered ?? [];
        let i = has(t, SECOND) ? 1 : has(t, FIRST) ? 0 : -1;
        if (i === -1 && has(t, NEITHER)) {
          const more = calendar.available(call.serviceId!, new Date(new Date(`${slots.at(-1)}:00Z`).getTime() + 60_000), 2);
          call.offered = more;
          return listen(`No problem. I can also do ${spokenSlot(more[0], now)}, or ${spokenSlot(more[1], now)}. Would either of those work?`);
        }
        if (i === -1) return listen("Sorry, was that the first time or the second one?");
        call.chosen = slots[i];
        call.step = "name";
        return listen("Lovely. And can I take your full name, please?");
      }
      case "name": {
        call.name = said.replace(/^(it's|its|my name is|this is|i'm|im)\s+/i, "").replace(/[.]$/, "").trim();
        call.booking = calendar.book(call.serviceId!, call.chosen!, call.name, call.from);
        call.outcome = "booked";
        call.step = "done";
        const svc = p.services.find((s) => s.id === call.serviceId)!;
        return listen(`Perfect, ${call.name.split(" ")[0]}. You're booked in for ${a(svc.name)} ${spokenSlot(call.chosen!, now)}. We'll text a confirmation to this number. Is there anything else I can help with?`);
      }
      case "message": {
        call.message = said;
        call.outcome = "message";
        call.step = "done";
        return listen("Got it, I've passed that on and someone will call you back on this number today. Anything else?");
      }
      case "done": {
        if (has(t, BYE)) return { say: `Thanks for calling ${p.name}. Bye for now!`, then: "hangup" };
        call.step = "intent";
        return this.turn({ practice: p, calendar, call, said, now });
      }
    }

    // step: intent
    if (has(t, [" bye ", "not right now", "i'll think", "ill think", "that's all", "thats all"])) {
      return { say: `No problem at all. Thanks for calling ${p.name}, bye for now!`, then: "hangup" };
    }
    if (has(t, MESSAGE)) {
      call.step = "message";
      return listen("Of course. What would you like me to pass on?");
    }
    if (has(t, HUMAN)) {
      call.outcome = "transferred";
      return { say: "Of course, I'll put you through to the team now. One moment.", then: "transfer" };
    }
    const svc = findService(p, t) ?? (call.serviceId && has(t, [" yes ", " yeah ", " please ", " book ", " go on "]) ? p.services.find((s) => s.id === call.serviceId)! : null);
    if (svc && has(t, ["how much", "price", "cost", "charge"])) {
      call.serviceId = svc.id;
      call.outcome ??= "info";
      const price = svc.price === 0 ? "free" : `£${svc.price}`;
      return listen(`${a(svc.name).replace(/^a/, "A")} is ${price} and takes about ${svc.minutes} minutes. Would you like me to book you in?`);
    }
    if (svc) {
      call.serviceId = svc.id;
      const slots = calendar.available(svc.id, now, 2);
      if (slots.length < 2) {
        call.step = "message";
        return listen("We're fully booked for that in the next few weeks. Can I take a message so the team can squeeze you in?");
      }
      call.offered = slots;
      call.step = "pick";
      const lead = svc.id === "emergency" ? "I'm sorry you're in pain. The soonest I can see you is" : `For ${a(svc.name)} I can do`;
      return listen(`${lead} ${spokenSlot(slots[0], now)}, or ${spokenSlot(slots[1], now)}. Which would you prefer?`);
    }
    if (has(t, ["open", "hours", "close"])) {
      call.outcome ??= "info";
      return listen("We're open weekdays from nine, until half five most days, seven on Wednesdays and four on Fridays, and Saturday mornings until one. Can I book you in?");
    }
    if (has(t, ["where", "address", "park", "parking"])) {
      call.outcome ??= "info";
      return listen(`We're at ${p.address}, and there's free parking on Church Road behind us. Anything else?`);
    }
    if (has(t, ["nhs"])) {
      call.outcome ??= "info";
      return listen("We're a private practice, so we don't take NHS patients I'm afraid. A check-up with us is sixty pounds. Would you like to book?");
    }
    return listen("Sorry, I didn't quite catch that. Are you looking to book an appointment, or is it something else?");
  }
}
