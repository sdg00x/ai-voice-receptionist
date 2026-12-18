export interface Service { id: string; name: string; price: number; minutes: number; aliases: string[] }

export interface Practice {
  name: string;
  type: string;
  address: string;
  receptionistName: string;
  hours: Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", [string, string] | null>;
  services: Service[];
  faqs: string[];
}

export type Outcome = "booked" | "message" | "transferred" | "info" | "emergency_advice" | "hung_up";

export interface Booking { id: string; serviceId: string; start: string; end: string; name: string; phone: string }

export interface CallState {
  callSid: string;
  from: string;
  startedAt: string;
  endedAt?: string;
  transcript: { who: "caller" | "receptionist"; text: string }[];
  // working memory for the conversation
  serviceId?: string;
  offered?: string[];
  chosen?: string;
  name?: string;
  message?: string;
  step?: "intent" | "pick" | "name" | "message" | "done";
  outcome?: Outcome;
  booking?: Booking;
  summary?: string;
}

/** What to do after a caller speaks. */
export interface TurnResult {
  say: string;
  then: "listen" | "hangup" | "transfer";
}
