import { revalidatePath } from "next/cache";
import { ComingSoon, PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";
import { formatDay, formatTime, todayInBrussels, brusselsDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

async function markSeen(formData: FormData) {
  "use server";
  const id = String(formData.get("id"));
  const supabase = await createClient();
  await supabase.rpc("mark_seen", { p_intervention: id });
  revalidatePath("/planning");
}

const STATUS: Record<string, string> = { prevu: "Prévu", en_cours: "En cours", termine: "Terminé", annule: "Annulé" };

export default async function PlanningPage() {
  const profile = await getProfile();
  if (profile.role === "admin") {
    return (
      <>
        <PageHeader title="Planning" />
        <main className="mx-auto max-w-2xl p-4">
          <ComingSoon step={2} what="Plannings côte à côte, vues jour / semaine / mois et affectation en un clic" />
        </main>
      </>
    );
  }
  const supabase = await createClient();
  const { data: jobs } = await supabase
    .from("worker_job_sheets")
    .select("id, title, work_type, address, starts_at, ends_at, status, planning_name, planning_color, is_lead, seen_at")
    .gte("ends_at", brusselsDate(todayInBrussels(), 0))
    .neq("status", "termine")
    .order("starts_at");
  const today = todayInBrussels();
  return (
    <>
      <PageHeader title="Mes prochaines interventions" />
      <main className="mx-auto max-w-2xl space-y-3 p-4">
        {!jobs?.length && <p className="card text-center text-gray-600">Aucune intervention prévue pour l&apos;instant.</p>}
        {jobs?.map((j) => {
          const isToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(j.starts_at)) === today;
          return (
            <article key={j.id} className="card border-l-8" style={{ borderLeftColor: j.planning_color }}>
              <div className="flex items-start justify-between gap-2">
                <p className={`font-bold first-letter:uppercase ${isToday ? "text-brand-600" : ""}`}>
                  {isToday ? "Aujourd'hui" : formatDay(j.starts_at)} · {formatTime(j.starts_at)}–{formatTime(j.ends_at)}
                </p>
                {j.status === "annule" && <span className="rounded-lg bg-red-100 px-2 py-1 text-sm font-bold text-red-700">Annulé</span>}
              </div>
              <p className="mt-1 text-lg font-semibold">{j.title}</p>
              <p className="text-gray-700">📍 {j.address}</p>
              <p className="mt-1 text-sm text-gray-600">
                {j.planning_name} · {STATUS[j.status]}
                {j.is_lead && <span className="ml-2 rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-800">Chef de chantier</span>}
              </p>
              {!j.seen_at ? (
                <form action={markSeen} className="mt-3">
                  <input type="hidden" name="id" value={j.id} />
                  <button className="btn-primary w-full">👍 Vu</button>
                </form>
              ) : (
                <p className="mt-3 text-sm font-semibold text-brand-600">✓ Vu</p>
              )}
            </article>
          );
        })}
      </main>
    </>
  );
}
