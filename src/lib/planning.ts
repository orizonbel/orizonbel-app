import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, brusselsDate } from "@/lib/dates";

export type PlanningRow = { id: string; name: string; color: string; archived: boolean };
export type TeamMember = { profile_id: string; is_lead: boolean; seen_at: string | null; full_name: string; code: string };
export type InterventionRow = {
  id: string;
  title: string;
  work_type: string | null;
  address: string;
  starts_at: string;
  ends_at: string;
  status: "prevu" | "en_cours" | "termine" | "annule";
  planning_id: string;
  team: TeamMember[];
};

export const STATUS_LABEL: Record<string, string> = { prevu: "Prévu", en_cours: "En cours", termine: "Terminé", annule: "Annulé" };

/** Interventions entre deux dates (AAAA-MM-JJ, fin exclue), avec l'équipe. Réservé aux pleins pouvoirs (RLS). */
export async function listInterventions(supabase: SupabaseClient, from: string, to: string): Promise<InterventionRow[]> {
  const { data } = await supabase
    .from("interventions")
    .select("id, title, work_type, address, starts_at, ends_at, status, planning_id, assignments(profile_id, is_lead, seen_at, profile:profiles(full_name, code))")
    .gte("starts_at", brusselsDate(from, 0))
    .lt("starts_at", brusselsDate(to, 0))
    .order("starts_at");
  return (data ?? []).map((i) => ({
    ...(i as unknown as InterventionRow),
    team: ((i.assignments ?? []) as unknown as { profile_id: string; is_lead: boolean; seen_at: string | null; profile: { full_name: string; code: string } }[])
      .map((a) => ({ profile_id: a.profile_id, is_lead: a.is_lead, seen_at: a.seen_at, full_name: a.profile.full_name, code: a.profile.code }))
      .sort((a, b) => Number(b.is_lead) - Number(a.is_lead)),
  }));
}

export function weekStart(date: string): string {
  const dow = (new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7;
  return addDays(date, -dow);
}

export function monthStart(date: string): string {
  return date.slice(0, 8) + "01";
}

export function addMonths(date: string, n: number): string {
  const d = new Date(date.slice(0, 8) + "01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

/** Date AAAA-MM-JJ d'un instant, à Bruxelles. */
export function dayOf(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(iso));
}
