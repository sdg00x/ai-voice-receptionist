import type { Calendar } from "../calendar.ts";
import type { CallState, Practice, TurnResult } from "../types.ts";

export interface TurnContext {
  practice: Practice;
  calendar: Calendar;
  call: CallState;
  said: string;
  now: Date;
}

export interface Brain {
  name: string;
  turn(ctx: TurnContext): Promise<TurnResult>;
}
