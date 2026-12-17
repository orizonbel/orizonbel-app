"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { brusselsDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { notify } from "@/lib/notify";
import { messageFor, type Change } from "@/lib/notify-text";

export type SaveState = { error?: string };
export type Conflicts = Record<string, string>;

const TIME = /^\d{2}:\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function slot(date: string, start: string, end: string) {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return { starts_at: brusselsDate(date, sh, sm), ends_at: brusselsDate(date, eh, em) };
}

/** Travailleurs déjà pris sur ce créneau (hors intervention en cours de modification et annulées). */
export async function checkConflicts(date: string, start: string, end: string, excludeId?: string): Promise<Conflicts> {
  await requireAdmin();
  if (!DATE.test(date) || !TIME.test(start) || !TIME.test(end) || end <= start) return {};
  const { starts_at, ends_at } = slot(date, start, end);
  const supabase = await createClient();
  let q = supabase
    .from("assignments")
    .select("profile_id, intervention:interventions!inner(id, title, starts_at, ends_at, status)")
    .lt("intervention.starts_at", ends_at)
    .gt("intervention.ends_at", starts_at)
    .neq("intervention.status", "annule");
  if (excludeId) q = q.neq("intervention_id", excludeId);
  const { data } = await q;
  const fmt = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit" });
  const out: Conflicts = {};
  for (const a of (data ?? []) as unknown as { profile_id: string; intervention: { title: string; starts_at: string; ends_at: string } }[]) {
    out[a.profile_id] = `Déjà pris ${fmt.format(new Date(a.intervention.starts_at))}–${fmt.format(new Date(a.intervention.ends_at))} : ${a.intervention.title}`;
  }
  return out;
}

export async function saveIntervention(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const id = get("id") || null;
  const date = get("date"), start = get("start"), end = get("end");
  if (!get("title")) return { error: "Donne un titre à l'intervention." };
  if (!get("address")) return { error: "L'adresse est obligatoire." };
  if (!DATE.test(date) || !TIME.test(start) || !TIME.test(end)) return { error: "Indique la date et les heures." };
  if (end <= start) return { error: "L'heure de fin doit être après l'heure de début." };
  const team = formData.getAll("team").map(String);
  const lead = get("lead");

  const row = {
    planning_id: get("planning_id"),
    client_id: get("client_id") || null,
    site_id: get("site_id") || null,
    title: get("title"),
    work_type: get("work_type") || null,
    address: get("address"),
    access_info: get("access_info") || null,
    description: get("description") || null,
    instructions: get("instructions") || null,
    status: get("status") || "prevu",
    ...slot(date, start, end),
  };
  const supabase = await createClient();
  let interventionId = id;
  let before: { starts_at: string; ends_at: string; address: string; instructions: string | null; access_info: string | null; description: string | null; status: string } | null = null;
  if (id) {
    const { data: old } = await supabase.from("interventions")
      .select("starts_at, ends_at, address, instructions, access_info, description, status").eq("id", id).single();
    before = old;
    const { error } = await supabase.from("interventions").update(row).eq("id", id);
    if (error) return { error: "Enregistrement impossible : " + error.message };
  } else {
    const { data: auth } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("interventions").insert({ ...row, created_by: auth.user!.id }).select("id").single();
    if (error) return { error: "Enregistrement impossible : " + error.message };
    interventionId = data.id;
  }
  await supabase.from("intervention_private").upsert({
    intervention_id: interventionId,
    contact_phone: get("contact_phone") || null,
    contact_email: get("contact_email") || null,
    internal_notes: get("internal_notes") || null,
  });

  // Équipe : on retire ceux qui ne sont plus cochés, on ajoute les nouveaux, on met à jour le chef.
  const { data: current } = await supabase.from("assignments").select("profile_id").eq("intervention_id", interventionId);
  const currentIds = (current ?? []).map((c) => c.profile_id);
  const removed = currentIds.filter((p) => !team.includes(p));
  if (removed.length) await supabase.from("assignments").delete().eq("intervention_id", interventionId).in("profile_id", removed);
  const added = team.filter((p) => !currentIds.includes(p));
  if (added.length) await supabase.from("assignments").insert(added.map((p) => ({ intervention_id: interventionId, profile_id: p, is_lead: p === lead })));
  for (const p of team.filter((p) => currentIds.includes(p))) {
    await supabase.from("assignments").update({ is_lead: p === lead }).eq("intervention_id", interventionId).eq("profile_id", p);
  }

  // Notifications à l'équipe (texte sans téléphone, e-mail ni prix).
  const job = { title: row.title, address: row.address, starts_at: row.starts_at, ends_at: row.ends_at };
  const kept = team.filter((p) => currentIds.includes(p));
  const url = "/planning";
  if (row.status === "annule" && before?.status !== "annule") {
    await notify(team, { kind: "annulation", ...messageFor("annulation", job), url, interventionId });
  } else if (row.status !== "annule") {
    if (added.length) await notify(added, { kind: "affectation", ...messageFor("affectation", job), url, interventionId });
    if (before && kept.length) {
      const changes: Change[] = [];
      if (new Date(before.starts_at).getTime() !== new Date(row.starts_at).getTime() || new Date(before.ends_at).getTime() !== new Date(row.ends_at).getTime()) changes.push("date");
      if (before.address !== row.address) changes.push("adresse");
      if ((before.instructions ?? null) !== row.instructions) changes.push("consignes");
      if ((before.access_info ?? null) !== row.access_info) changes.push("accès");
      if ((before.description ?? null) !== row.description) changes.push("description");
      if (changes.length) {
        // Ils doivent reconfirmer « Vu » après un changement.
        await supabase.from("assignments").update({ seen_at: null }).eq("intervention_id", interventionId).in("profile_id", kept);
        await notify(kept, { kind: "modification", ...messageFor("modification", job, changes), url, interventionId });
      }
    }
  }
  if (removed.length && row.status !== "annule") {
    await notify(removed, { kind: "retrait", ...messageFor("retrait", job), url: null, interventionId: null });
  }

  revalidatePath("/planning");
  redirect(`/interventions/${interventionId}?ok=1`);
}

export async function uploadAttachment(interventionId: string, formData: FormData) {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return;
  if (file.size > 20_000_000) redirect(`/interventions/${interventionId}?erreur=${encodeURIComponent("Fichier trop lourd (20 Mo maximum)")}`);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const safe = file.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
  const path = `${interventionId}/${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from("attachments").upload(path, file, { contentType: file.type || undefined });
  if (error) redirect(`/interventions/${interventionId}?erreur=${encodeURIComponent(error.message)}`);
  await supabase.from("attachments").insert({
    intervention_id: interventionId, storage_path: path, filename: file.name, mime_type: file.type, visibility: "internal", uploaded_by: auth.user!.id,
  });
  revalidatePath(`/interventions/${interventionId}`);
}

export async function setAttachmentVisibility(attachmentId: string, interventionId: string, visibility: "internal" | "team") {
  await requireAdmin();
  const supabase = await createClient();
  await supabase.from("attachments").update({ visibility }).eq("id", attachmentId);
  revalidatePath(`/interventions/${interventionId}`);
}

export async function deleteAttachment(attachmentId: string, interventionId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("attachments").select("storage_path").eq("id", attachmentId).single();
  if (data) await supabase.storage.from("attachments").remove([data.storage_path]);
  await supabase.from("attachments").delete().eq("id", attachmentId);
  revalidatePath(`/interventions/${interventionId}`);
}
