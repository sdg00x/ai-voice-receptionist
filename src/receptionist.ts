import type { Brain } from "./brain/index.ts";
import { isRedFlag, RED_FLAG_REPLY } from "./brain/safety.ts";
import { spokenSlot, type Calendar } from "./calendar.ts";
import type { CallState, Practice, TurnResult } from "./types.ts";

export class Receptionist {
  readonly calls = new Map<string, CallState>();

  constructor(readonly practice: Practice, readonly calendar: Calendar, private brain: Brain) {}

  get brainName() { return this.brain.name; }

  greeting(callSid: string, from: string, now = new Date()): string {
    const call: CallState = { callSid, from, startedAt: now.toISOString(), transcript: [] };
    const hello = `Hello, you're through to ${this.practice.name}, this is ${this.practice.receptionistName}. How can I help?`;
    call.transcript.push({ who: "receptionist", text: hello });
    this.calls.set(callSid, call);
    return hello;
  }

  async hear(callSid: string, said: string, now = new Date()): Promise<TurnResult> {
    const call = this.calls.get(callSid);
    if (!call) return { say: "Sorry, something went wrong. Please call back.", then: "hangup" };

    let result: TurnResult;
    if (isRedFlag(said)) {
      call.outcome = "emergency_advice";
      result = { say: RED_FLAG_REPLY, then: "hangup" };
    } else {
      result = await this.brain.turn({ practice: this.practice, calendar: this.calendar, call, said, now });
    }
    call.transcript.push({ who: "caller", text: said }, { who: "receptionist", text: result.say });
    if (result.then !== "listen") this.end(callSid, now);
    return result;
  }

  end(callSid: string, now = new Date()): CallState | undefined {
    const call = this.calls.get(callSid);
    if (!call || call.endedAt) return call;
    call.endedAt = now.toISOString();
    call.outcome ??= "hung_up";
    call.summary = summarise(call, this.practice);
    return call;
  }
}

/** One line the owner can read in two seconds. */
export function summarise(call: CallState, p: Practice): string {
  const svc = p.services.find((s) => s.id === call.serviceId)?.name;
  const who = call.name ?? call.from;
  switch (call.outcome) {
    case "booked": return `${who} booked ${svc && /^[aeiou]/i.test(svc) ? "an" : "a"} ${svc} for ${spokenSlot(call.booking!.start, new Date(call.startedAt))}. Ref ${call.booking!.id}.`;
    case "message": return `${who} left a message: "${call.message}". Call back on ${call.from}.`;
    case "transferred": return `${who} asked for a person and was put through.`;
    case "emergency_advice": return `URGENT: ${call.from} described an emergency and was told to call 999. Check on them.`;
    case "info": return `${call.from} asked about ${svc ?? "the practice"} but didn't book. Worth a follow-up.`;
    default: return `${call.from} hung up before saying what they needed.`;
  }
}
