"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function openNotification(id: string) {
  const supabase = await createClient();
  await supabase.rpc("mark_notification_read", { p_id: id });
  const { data } = await supabase.from("notifications").select("url").eq("id", id).maybeSingle();
  revalidatePath("/", "layout");
  // Seulement des adresses internes à l'application.
  const url = data?.url && data.url.startsWith("/") && !data.url.startsWith("//") ? data.url : "/notifications";
  redirect(url);
}

export async function markAllRead() {
  const supabase = await createClient();
  await supabase.rpc("mark_all_notifications_read");
  revalidatePath("/", "layout");
}

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false };
  if (!/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  // Un même téléphone peut changer de compte : on réattribue l'abonnement.
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    profile_id: auth.user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth,
  });
  return { ok: !error };
}

export async function deletePushSubscription(endpoint: string) {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: true };
}
