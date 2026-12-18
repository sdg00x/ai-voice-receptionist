import Anthropic from "@anthropic-ai/sdk";
import { spokenSlot } from "../calendar.ts";
import type { TurnResult } from "../types.ts";
import type { Brain, TurnContext } from "./index.ts";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

const TOOLS: Anthropic.Tool[] = [
  { name: "check_availability", description: "Next free start times for a service. Call before offering any time.",
    input_schema: { type: "object", properties: { service_id: { type: "string" } }, required: ["service_id"] } },
  { name: "book_appointment", description: "Book once the caller has picked a time AND given their name.",
    input_schema: { type: "object", properties: { service_id: { type: "string" }, start: { type: "string" }, name: { type: "string" } }, required: ["service_id", "start", "name"] } },
  { name: "take_message", description: "Save a message for the team to call back.",
    input_schema: { type: "object", properties: { message: { type: "string" } }, required: ["message"] } },
  { name: "transfer_to_human", description: "Put the caller through to a person. Use when they ask for one, or are upset, or it's clinical advice.",
    input_schema: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] } },
  { name: "end_call", description: "Use after saying goodbye, when the caller has nothing else.",
    input_schema: { type: "object", properties: {} } },
];

export class ClaudeBrain implements Brain {
  name = "claude";
  private client = new Anthropic();

  async turn(ctx: TurnContext): Promise<TurnResult> {
    const { practice: p, call, now } = ctx;
    const system = `You are ${p.receptionistName}, the receptionist at ${p.name}, a ${p.type} at ${p.address}. You are on a PHONE CALL.
Today is ${now.toISOString().slice(0, 10)}. Hours: ${JSON.stringify(p.hours)}.
Services (id | name | price £ | minutes): ${p.services.map((s) => `${s.id} | ${s.name} | ${s.price} | ${s.minutes}`).join("; ")}.
Facts: ${p.faqs.join(" / ")}.

Speak like a warm, efficient British receptionist. Everything you write is read aloud, so:
- one or two short sentences per turn, no lists, no symbols, no emoji
- say times naturally using the "spoken" label from check_availability
- offer two times at most
- confirm the caller's name before booking
You can't give clinical advice. For pain, offer the soonest emergency appointment. Never invent prices or times.`;

    const messages: Anthropic.MessageParam[] = call.transcript.map((t) => ({ role: t.who === "caller" ? "user" : "assistant", content: t.text }));
    messages.push({ role: "user", content: ctx.said || "(silence)" });
    let then: TurnResult["then"] = "listen";

    for (let step = 0; step < 5; step++) {
      const res = await this.client.messages.create({ model: MODEL, max_tokens: 300, system, tools: TOOLS, messages });
      messages.push({ role: "assistant", content: res.content });
      const calls = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join(" ").trim();
      if (!calls.length) return { say: text || "Sorry, could you say that again?", then };

      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const c of calls) {
        const input = c.input as Record<string, string>;
        let content = "ok";
        try {
          if (c.name === "check_availability") {
            const slots = ctx.calendar.available(input.service_id, now, 2);
            call.serviceId = input.service_id;
            call.offered = slots;
            content = JSON.stringify(slots.map((s) => ({ start: s, spoken: spokenSlot(s, now) })));
          } else if (c.name === "book_appointment") {
            call.booking = ctx.calendar.book(input.service_id, input.start, input.name, call.from);
            call.name = input.name; call.serviceId = input.service_id; call.outcome = "booked";
            content = `Booked, reference ${call.booking.id}. A text confirmation will go to the caller.`;
          } else if (c.name === "take_message") {
            call.message = input.message; call.outcome ??= "message";
          } else if (c.name === "transfer_to_human") {
            call.outcome = "transferred"; then = "transfer";
            content = "Say you're putting them through now.";
          } else if (c.name === "end_call") {
            then = "hangup";
          }
        } catch (err) { content = `Error: ${(err as Error).message}`; }
        results.push({ type: "tool_result", tool_use_id: c.id, content });
      }
      messages.push({ role: "user", content: results });
      if (then === "hangup" && text) return { say: text, then };
    }
    return { say: "Let me get someone from the team to call you back.", then: "hangup" };
  }
}
