import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { addDays, todayInBrussels } from "@/lib/dates";
import { addMonths, dayOf, listInterventions, monthStart, weekStart, type PlanningRow } from "@/lib/planning";
import { createClient } from "@/lib/supabase/server";
import { InterventionCard } from "./InterventionCard";

type View = "jour" | "semaine" | "mois";
const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-BE", { timeZone: "UTC", ...opts });
const dayLabel = (d: string) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(new Date(d + "T12:00:00Z"));
const shortDay = (d: string) => fmt({ weekday: "short", day: "numeric" }).format(new Date(d + "T12:00:00Z"));
const monthLabel = (d: string) => fmt({ month: "long", year: "numeric" }).format(new Date(d + "T12:00:00Z"));

function href(view: View, date: string, p?: string) {
  const q = new URLSearchParams({ vue: view, date });
  if (p) q.set("p", p);
  return `/planning?${q}`;
}

export async function AdminPlanning({ view, date, filter }: { view: View; date: string; filter?: string }) {
  const supabase = await createClient();
  const today = todayInBrussels();

  let from = date, to = addDays(date, 1), prev = addDays(date, -1), next = addDays(date, 1), title = dayLabel(date);
  if (view === "semaine") {
    from = weekStart(date); to = addDays(from, 7); prev = addDays(from, -7); next = to;
    title = `Semaine du ${fmt({ day: "numeric", month: "long" }).format(new Date(from + "T12:00:00Z"))}`;
  }
  if (view === "mois") {
    from = monthStart(date); to = addMonths(from, 1); prev = addMonths(from, -1); next = to; title = monthLabel(from);
  }
  // Les deux lectures partent en même temps (un seul aller-retour vers la base).
  const [{ data: plannings }, list] = await Promise.all([
    supabase.from("plannings").select("id, name, color, archived").eq("archived", false).order("sort"),
    listInterventions(supabase, view === "mois" ? weekStart(from) : from, view === "mois" ? addDays(weekStart(to), 7) : to),
  ]);
  const all = (plannings ?? []) as PlanningRow[];
  const shown = filter ? all.filter((p) => filter.split(",").includes(p.id)) : all;
  const color = Object.fromEntries(all.map((p) => [p.id, p.color]));
  const items = list.filter((i) => shown.some((p) => p.id === i.planning_id));

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 pb-8 pt-4">
      {/* Choix de la vue */}
      <div className="flex rounded-xl border border-line bg-white p-1" role="tablist">
        {(["jour", "semaine", "mois"] as View[]).map((v) => (
          <Link key={v} href={href(v, date, filter)} role="tab" aria-selected={v === view}
            className={`flex min-h-10 flex-1 items-center justify-center rounded-lg text-[15px] font-semibold capitalize ${v === view ? "bg-brand-500 text-white shadow-sm" : "text-muted"}`}>
            {v}
          </Link>
        ))}
      </div>

      {/* Navigation dans le temps */}
      <div className="flex items-center gap-2">
        <Link href={href(view, prev, filter)} className="btn-secondary h-11 w-11 min-h-11 px-0" aria-label="Précédent"><ChevronLeft size={22} /></Link>
        <p className="flex-1 text-center text-[17px] font-bold capitalize text-ink">{title}</p>
        <Link href={href(view, next, filter)} className="btn-secondary h-11 w-11 min-h-11 px-0" aria-label="Suivant"><ChevronRight size={22} /></Link>
      </div>
      {date !== today && (
        <Link href={href(view, today, filter)} className="mx-auto block w-fit text-[14px] font-semibold text-brand-600">Revenir à aujourd&apos;hui</Link>
      )}

      {/* Filtre par planning */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link href={href(view, date)} className={!filter ? "chip-on" : "chip"}>Tous</Link>
        {all.map((p) => (
          <Link key={p.id} href={href(view, date, p.id)} className={filter === p.id ? "chip-on" : "chip"}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} /> {p.name}
          </Link>
        ))}
      </div>

      {view === "jour" && (
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
          {shown.map((p) => {
            const list = items.filter((i) => i.planning_id === p.id);
            return (
              <section key={p.id} className="w-[82%] shrink-0 snap-start sm:w-80 lg:w-auto" aria-label={p.name}>
                <h2 className="mb-2 flex items-center gap-2 text-[14px] font-bold uppercase tracking-wide text-muted">
                  <span className="h-3 w-3 rounded-full" style={{ background: p.color }} /> {p.name}
                  <span className="ml-auto rounded-full bg-white px-2 text-[12px] ring-1 ring-line">{list.length}</span>
                </h2>
                <div className="space-y-2.5">
                  {list.length === 0 && <p className="rounded-2xl border border-dashed border-line p-5 text-center text-[14px] text-muted">Rien de prévu</p>}
                  {list.map((i) => <InterventionCard key={i.id} i={i} color={p.color} />)}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {view === "semaine" && (
        <div className="space-y-5 lg:grid lg:grid-cols-7 lg:gap-3 lg:space-y-0">
          {Array.from({ length: 7 }, (_, k) => addDays(from, k)).map((d) => {
            const list = items.filter((i) => dayOf(i.starts_at) === d);
            return (
              <section key={d}>
                <Link href={href("jour", d, filter)} className={`mb-2 flex items-baseline gap-2 text-[15px] font-bold capitalize ${d === today ? "text-brand-600" : "text-ink"}`}>
                  {d === today ? "Aujourd'hui" : shortDay(d)}
                  <span className="text-[13px] font-medium text-muted">{list.length || ""}</span>
                </Link>
                <div className="space-y-2">
                  {list.length === 0 && <p className="text-[14px] text-muted">—</p>}
                  {list.map((i) => <InterventionCard key={i.id} i={i} color={color[i.planning_id]} compact />)}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {view === "mois" && (
        <div className="card p-2">
          <div className="grid grid-cols-7 text-center text-[12px] font-bold uppercase text-muted">
            {["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 42 }, (_, k) => addDays(weekStart(from), k))
              .filter((d, k) => k < 35 || d < to)
              .map((d) => {
                const list = items.filter((i) => dayOf(i.starts_at) === d);
                const out = d < from || d >= to;
                return (
                  <Link key={d} href={href("jour", d, filter)}
                    className={`flex min-h-16 flex-col items-center gap-1 rounded-xl p-1 hover:bg-brand-50 ${out ? "opacity-35" : ""} ${d === today ? "bg-brand-50 ring-2 ring-brand-500" : ""}`}>
                    <span className="text-[14px] font-semibold tabular-nums">{Number(d.slice(8))}</span>
                    <span className="flex flex-wrap justify-center gap-0.5">
                      {list.slice(0, 6).map((i) => <span key={i.id} className="h-2 w-2 rounded-full" style={{ background: color[i.planning_id] }} />)}
                    </span>
                    {list.length > 6 && <span className="text-[10px] text-muted">+{list.length - 6}</span>}
                  </Link>
                );
              })}
          </div>
        </div>
      )}

      <Link href={`/interventions/nouvelle?date=${date}`}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-14 items-center gap-2 rounded-full bg-brand-500 px-5 font-semibold text-white shadow-lg shadow-brand-900/20 hover:bg-brand-600">
        <Plus size={22} /> Intervention
      </Link>
    </main>
  );
}
