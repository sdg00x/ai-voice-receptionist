const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const voice = () => process.env.TWILIO_VOICE || "Polly.Amy-Neural";

/** Say something, then listen for the caller's answer and post it to /voice/turn. */
export function sayAndListen(text: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Gather input="speech" action="/voice/turn" method="POST" speechTimeout="auto" language="en-GB" speechModel="phone_call">
    <Say voice="${voice()}" language="en-GB">${esc(text)}</Say>
  </Gather>
  <Say voice="${voice()}" language="en-GB">Sorry, I didn't hear anything. Are you still there?</Say>
  <Redirect method="POST">/voice/turn?silent=1</Redirect>
</Response>`;
}

export function sayAndHangup(text: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="${voice()}" language="en-GB">${esc(text)}</Say><Hangup/></Response>`;
}

export function sayAndTransfer(text: string, number: string | undefined): string {
  if (!number) return sayAndHangup(`${text} Actually, the team are all with patients right now, so I've asked them to call you back as soon as they're free.`);
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="${voice()}" language="en-GB">${esc(text)}</Say><Dial>${esc(number)}</Dial></Response>`;
}
