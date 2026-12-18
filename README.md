# AI Voice Receptionist

An AI receptionist that answers the phone for a clinic or local business. It books appointments, takes messages, puts callers through when they need a person, and gives the owner a one-line summary of every call.

The demo practice here is a made-up private dental clinic, but everything about the business lives in one JSON file.

![Call log](docs/calls.png)

## The problem

Small practices miss calls all day: the receptionist is with a patient, it's lunch, it's after hours. Every missed call is someone who rings the next clinic on Google. A full-time receptionist costs over £25k a year and still goes home at half five.

## What it does

- **Answers every call** in a natural British voice, any time of day
- **Books appointments** into real free slots, offers two times, confirms the caller's name, never double books
- **Emergencies first**: toothache gets the soonest emergency slot with only 30 minutes' notice
- **Safety check on every turn**: if a caller describes swelling with trouble breathing or swallowing, it skips the booking flow and tells them to call 999, then flags the call as urgent for the practice
- **Takes messages** and saves the callback number
- **Puts callers through** to a real person when they ask, or when the AI has trouble
- **Call log** for the owner with a plain summary, the outcome and the full transcript

## A real call (from `npm run simulate`)

```
Ella:   Hello, you're through to Brightside Dental, this is Ella. How can I help?
Caller: I've got really bad toothache, it's been keeping me up
Ella:   I'm sorry you're in pain. The soonest I can see you is today at quarter past 9
        in the morning, or today at half past 11 in the morning. Which would you prefer?
Caller: The first one
Ella:   Lovely. And can I take your full name, please?
Caller: Daniel Price
Ella:   Perfect, Daniel. You're booked in for an emergency appointment today at
        quarter past 9 in the morning. We'll text a confirmation to this number.
→ Daniel Price booked an emergency appointment for today at quarter past 9 in the morning.
```

## How it works

```mermaid
sequenceDiagram
  participant C as Caller
  participant T as Twilio
  participant S as Server
  participant B as Brain (Claude)
  C->>T: rings the practice number
  T->>S: POST /voice/incoming
  S-->>T: TwiML: greeting + listen
  C->>T: speaks
  T->>S: POST /voice/turn (speech to text)
  S->>S: red flag check
  S->>B: transcript + what they said
  B->>S: tools: check_availability, book_appointment, take_message, transfer
  S-->>T: TwiML: say reply + listen / dial / hang up
  S->>S: on hang up: summary into the call log
```

Choices worth calling out:

- **The safety check runs before the AI**, in plain code, so an emergency can never be talked into a booking
- **Times are spoken like a person says them** ("quarter to 5 in the afternoon", "tomorrow"), not read out as "16:45"
- **Every reply is written for the ear**: short sentences, two options max, no lists
- **Twilio signatures are checked** on every voice webhook
- **If anything breaks mid-call**, the caller is put through to a person instead of hearing an error
- **Mock brain**: a scripted receptionist runs the same flow with no API key, for demos and tests

## Run it

```bash
npm install
cp .env.example .env    # add ANTHROPIC_API_KEY for Claude, or leave it for mock mode
npm run simulate        # five fake calls, writes examples/calls.html
npm test
npm start               # server on :3000, call log at /calls
```

To take real calls, buy a Twilio number, set its Voice webhook to `https://your-server/voice/incoming` and its status callback to `/voice/status`.

## Stack

TypeScript, Node, Express, Claude with tool use, Twilio Voice (speech recognition + Amazon Polly British voices).

---

Built by **Samuel Ayo**. Want a receptionist that never misses a call? [aystoai.com](https://aystoai.com)
