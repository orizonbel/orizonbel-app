import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { avatarUrls } from "@/lib/photos";
import type { ClientOption, Option, Worker } from "./InterventionForm";

export async function loadFormData(supabase: SupabaseClient) {
  const [{ data: plannings }, { data: clients }, { data: workers }] = await Promise.all([
    supabase.from("plannings").select("id, name, color").eq("archived", false).order("sort"),
    supabase.from("clients").select("id, name, client_contacts(phone, email), client_sites(id, address, access_info)").order("name"),
    supabase.from("profiles").select("id, full_name, code, photo_path").eq("role", "worker").eq("active", true).order("full_name"),
  ]);
  const urls = await avatarUrls(supabase, (workers ?? []).map((w) => w.photo_path));
  return {
    plannings: (plannings ?? []) as Option[],
    clients: (clients ?? []).map((c) => {
      const contact = (c.client_contacts as unknown as { phone: string | null; email: string | null } | null) ?? null;
      return { id: c.id, name: c.name, phone: contact?.phone ?? null, email: contact?.email ?? null, sites: (c.client_sites ?? []) as ClientOption["sites"] };
    }) as ClientOption[],
    workers: (workers ?? []).map((w) => ({ id: w.id, full_name: w.full_name, code: w.code, photo: w.photo_path ? urls[w.photo_path] ?? null : null })) as Worker[],
  };
}
