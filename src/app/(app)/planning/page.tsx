import { SubmitButton } from "@/components/SubmitButton";
import { revalidatePath } from "next/cache";
import { CheckCircle2, MapPin, Star, ThumbsUp } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { AdminPlanning } from "@/components/planning/AdminPlanning";
import { StatusBadge } from "@/components/planning/InterventionCard";
import { getProfile } from "@/lib/auth";
import { brusselsDate, formatDay, formatTime, todayInBrussels } from "@/lib/dates";
import { dayOf } from "@/lib/planning";
import { createClient } from "@/lib/supabase/server";

async function markSeen(formData: FormData) {
  "use server";
  const supabase = await createClient();
  await supabase.rpc("mark_seen", { p_intervention: String(formData.get("id")) });
  revalidatePath("/planning");
}

export default async function PlanningPage({ searchParams }: { searchParams: Promise<{ vue?: string; date?: string; p?: string }> }) {
  const supabase = await createClient();
  const today = todayInBrussels();
  // Profil et interventions sont lus en même temps (pas d'attente en cascade).
  const jobsQuery = supabase
    .from("worker_job_sheets")
    .select("id, title, address, starts_at, ends_at, status, planning_name, planning_color, is_lead, seen_at")
    .gte("ends_at", brusselsDate(today, 0))
    .neq("status", "termine")
    .order("starts_at")
    .then((r) => r); // .then() lance la requête tout de suite
  const [profile, sp] = await Promise.all([getProfile(), searchParams]);
  if (profile.role === "admin") {
    const view = sp.vue === "semaine" || sp.vue === "mois" ? sp.vue : "jour";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : todayInBrussels();
    return (
      <>
        <PageHeader title="Planning" subtitle="Tous les plannings" />
        <AdminPlanning view={view} date={date} filter={sp.p} />
      </>
    );
  }

  const { data: jobs } = await jobsQuery;
  const first = profile.full_name.split(" ")[0];
  return (
    <>
      <PageHeader title={`Bonjour ${first}`} subtitle="Mes prochaines interventions" />
      <main className="mx-auto max-w-2xl space-y-3 p-4">
        <h2 className="sr-only">Mes prochaines interventions</h2>
        {!jobs?.length && <p className="card text-center text-muted">Aucune intervention prévue pour l&apos;instant.</p>}
        {jobs?.map((j) => {
          const isToday = dayOf(j.starts_at) === today;
          return (
            <article key={j.id} className={`card overflow-hidden p-0 ${isToday ? "ring-2 ring-brand-500" : ""}`}>
              <div className="flex">
                <span className="w-1.5 shrink-0" style={{ background: j.planning_color }} aria-hidden />
                <div className="flex-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-[13px] font-bold uppercase tracking-wide ${isToday ? "text-brand-600" : "text-muted"}`}>
                      {isToday ? "Aujourd'hui" : formatDay(j.starts_at)}
                    </p>
                    <StatusBadge status={j.status} />
                  </div>
                  <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-ink">
                    {formatTime(j.starts_at)} <span className="text-muted">–</span> {formatTime(j.ends_at)}
                  </p>
                  <p className="mt-1 text-[17px] font-semibold text-ink">{j.title}</p>
                  <p className="mt-1 flex items-start gap-1.5 text-muted"><MapPin size={18} className="mt-0.5 shrink-0" />{j.address}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[13px]">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{j.planning_name}</span>
                    {j.is_lead && <span className="flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-800"><Star size={13} fill="currentColor" strokeWidth={0} /> Chef de chantier</span>}
                  </div>
                  {!j.seen_at ? (
                    <form action={markSeen} className="mt-4">
                      <input type="hidden" name="id" value={j.id} />
                      <SubmitButton className="btn-primary w-full"><ThumbsUp size={19} /> Vu</SubmitButton>
                    </form>
                  ) : (
                    <p className="mt-4 flex items-center gap-1.5 text-[14px] font-semibold text-brand-600"><CheckCircle2 size={18} /> Vu</p>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </main>
    </>
  );
}
