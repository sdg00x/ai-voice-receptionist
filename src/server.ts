import express from "express";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ClaudeBrain } from "./brain/claude.ts";
import { MockBrain } from "./brain/mock.ts";
import { Calendar } from "./calendar.ts";
import { renderCalls } from "./calls-page.ts";
import { Receptionist } from "./receptionist.ts";
import { validTwilioSignature } from "./twilio.ts";
import { sayAndHangup, sayAndListen, sayAndTransfer } from "./twiml.ts";
import type { Practice } from "./types.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const practice: Practice = JSON.parse(readFileSync(process.env.PRACTICE_FILE || join(root, "practice.example.json"), "utf8"));
const receptionist = new Receptionist(practice, new Calendar(practice), process.env.ANTHROPIC_API_KEY ? new ClaudeBrain() : new MockBrain());
const PUBLIC_URL = (process.env.PUBLIC_URL || "").replace(/\/$/, "");

const app = express();
app.use(express.urlencoded({ extended: false }));

// Only Twilio may hit the voice routes
app.use("/voice", (req, res, next) => {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token) return next(); // local testing
  if (validTwilioSignature(token, req.header("X-Twilio-Signature"), `${PUBLIC_URL}${req.originalUrl}`, req.body ?? {})) return next();
  res.sendStatus(403);
});

app.post("/voice/incoming", (req, res) => {
  const hello = receptionist.greeting(req.body.CallSid, req.body.From);
  res.type("text/xml").send(sayAndListen(hello));
});

app.post("/voice/turn", async (req, res) => {
  const { CallSid, SpeechResult } = req.body;
  if (req.query.silent && !SpeechResult) {
    receptionist.end(CallSid);
    res.type("text/xml").send(sayAndHangup("I'll let you go. Call back any time."));
    return;
  }
  try {
    const r = await receptionist.hear(CallSid, SpeechResult ?? "");
    const xml = r.then === "listen" ? sayAndListen(r.say) : r.then === "transfer" ? sayAndTransfer(r.say, process.env.TRANSFER_NUMBER) : sayAndHangup(r.say);
    res.type("text/xml").send(xml);
  } catch (err) {
    console.error(err);
    res.type("text/xml").send(sayAndTransfer("Sorry, I'm having a bit of trouble. Let me put you through.", process.env.TRANSFER_NUMBER));
  }
});

// Set as the number's status callback so hang-ups get a summary too
app.post("/voice/status", (req, res) => {
  if (req.body.CallStatus === "completed") receptionist.end(req.body.CallSid);
  res.sendStatus(204);
});

app.get("/calls", (_req, res) => { res.send(renderCalls([...receptionist.calls.values()], practice)); });
app.get("/health", (_req, res) => { res.json({ ok: true, brain: receptionist.brainName }); });

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => console.log(`${practice.name} receptionist on :${PORT} (${receptionist.brainName} brain). Call log at /calls`));
