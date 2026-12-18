// Checked on every turn, before any AI. Some things must never wait for a booking.
// These follow standard NHS advice for dental emergencies that need 999 or A&E.
const RED_FLAGS = [
  "can't breathe", "cant breathe", "difficulty breathing", "struggling to breathe",
  "can't swallow", "cant swallow", "difficulty swallowing",
  "swelling in my neck", "swelling to my eye", "swollen eye", "neck is swollen",
  "won't stop bleeding", "wont stop bleeding", "bleeding won't stop",
  "hit my head", "knocked out", "unconscious",
];

export function isRedFlag(text: string): boolean {
  const t = text.toLowerCase();
  return RED_FLAGS.some((f) => t.includes(f));
}

export const RED_FLAG_REPLY =
  "That sounds like it needs urgent help right now. Please hang up and call 999, or go straight to A and E. Don't wait for a dental appointment. I'm letting the practice know you called.";
