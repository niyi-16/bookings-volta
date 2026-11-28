import type { Machine } from "@/lib/data";
import { formatRange } from "@/lib/time";

export type BookingRule = { id: string; icon: "clock" | "alert" | "ban"; lead?: string; text: string };

/**
 * The rules a member must tick before booking. The confirm page shows them as checkboxes
 * and createBooking refuses the booking unless every id came back ticked.
 */
export function bookingRules(machine: Pick<Machine, "name" | "safety_note" | "not_alone_from">, start: number, hours: number): BookingRule[] {
  const rules: BookingRule[] = [
    { id: "on-time", icon: "clock", text: "I'll come on time. If I'm 15 minutes late, the slot opens up for someone else." },
    { id: "attended", icon: "alert", text: "I'll never leave a running machine unattended." },
  ];
  if (machine.safety_note) rules.push({ id: "safety", icon: "ban", text: machine.safety_note });
  if (machine.not_alone_from !== null && start + hours > machine.not_alone_from) {
    rules.push({
      id: "not-alone",
      icon: "alert",
      lead: `My time runs past ${formatRange(machine.not_alone_from)}.`,
      text: `From then, a second person signed off on the ${machine.name.toLowerCase()}, or Theo, will be at the machine with me.`,
    });
  }
  return rules;
}

/** True when every rule for this booking was ticked on the form. */
export function allRulesTicked(rules: BookingRule[], form: FormData) {
  const ticked = new Set(form.getAll("rule").map(String));
  return rules.every((r) => ticked.has(r.id));
}
