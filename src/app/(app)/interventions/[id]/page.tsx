import { notFound } from "next/navigation";
import { CheckCircle2, Circle, Star } from "lucide-react";
import { Notice, PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { dayOf } from "@/lib/planning";
import { createClient } from "@/lib/supabase/server";
import { loadFormData } from "../data";
import { InterventionForm } from "../InterventionForm";
import { Attachments, type Att } from "./Attachments";

const hhmm = (iso: string) => new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
const when = (iso: string) => new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export default async function InterventionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const msg = await searchParams;
  const supabase = await createClient();
  const [{ data: i }, { data: priv }, { data: team }, { data: atts }, form] = await Promise.all([
    supabase.from("interventions").select("*").eq("id", id).single(),
    supabase.from("intervention_private").select("*").eq("intervention_id", id).maybeSingle(),
    supabase.from("assignments").select("profile_id, is_lead, seen_at, sheet_opened_at, profile:profiles(full_name, code)").eq("intervention_id", id),
    supabase.from("attachments").select("id, filename, visibility, storage_path").eq("intervention_id", id).order("created_at"),
    loadFormData(supabase),
  ]);
  if (!i) notFound();
  const { data: signed } = atts?.length ? await supabase.storage.from("attachments").createSignedUrls(atts.map((a) => a.storage_path), 600) : { data: [] };
  const attachments: Att[] = (atts ?? []).map((a) => ({ id: a.id, filename: a.filename, visibility: a.visibility, url: signed?.find((s) => s.path === a.storage_path)?.signedUrl ?? null }));
  const members = (team ?? []) as unknown as { profile_id: string; is_lead: boolean; seen_at: string | null; sheet_opened_at: string | null; profile: { full_name: string; code: string } }[];

  return (
    <>
      <PageHeader title={i.title} subtitle={i.address} back={`/planning?date=${dayOf(i.starts_at)}`} />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        {msg.ok && <Notice>Intervention enregistrée.</Notice>}
        {msg.erreur && <Notice tone="error">{msg.erreur}</Notice>}

        {members.length > 0 && (
          <section className="card">
            <h2 className="mb-3 text-[16px] font-bold text-ink">Suivi de l&apos;équipe</h2>
            <ul className="divide-y divide-line">
              {members.map((m) => (
                <li key={m.profile_id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-semibold text-ink">
                      {m.profile.full_name}
                      {m.is_lead && <Star size={14} className="text-amber-500" fill="currentColor" strokeWidth={0} aria-label="Chef de chantier" />}
                    </span>
                    <span className="font-mono text-[12px] text-muted">{m.profile.code}</span>
                  </span>
                  <span className={`flex items-center gap-1 text-[13px] font-semibold ${m.seen_at ? "text-brand-600" : "text-muted"}`}>
                    {m.seen_at ? <CheckCircle2 size={16} /> : <Circle size={16} />} {m.seen_at ? `Vu ${when(m.seen_at)}` : "Pas encore vu"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <InterventionForm
          {...form}
          initial={{
            id: i.id, planning_id: i.planning_id, client_id: i.client_id, site_id: i.site_id, title: i.title, work_type: i.work_type,
            address: i.address, access_info: i.access_info, description: i.description, instructions: i.instructions, status: i.status,
            date: dayOf(i.starts_at), start: hhmm(i.starts_at), end: hhmm(i.ends_at),
            contact_phone: priv?.contact_phone, contact_email: priv?.contact_email, internal_notes: priv?.internal_notes,
            team: members.map((m) => m.profile_id), lead: members.find((m) => m.is_lead)?.profile_id ?? null,
          }}
        />

        <Attachments interventionId={i.id} items={attachments} />
      </main>
    </>
  );
}
