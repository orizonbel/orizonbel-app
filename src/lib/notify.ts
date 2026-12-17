import "server-only";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

export type NewNotification = {
  kind: string;
  title: string;
  body: string;
  url?: string | null;
  interventionId?: string | null;
};

let vapidReady: boolean | null = null;
function setupVapid() {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  vapidReady = Boolean(pub && priv);
  if (vapidReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:info@orizonbel.eu", pub!, priv!);
  return vapidReady;
}

/**
 * Enregistre une notification pour chaque personne et l'envoie sur ses
 * téléphones (si elle a activé les notifications). Côté serveur uniquement.
 * Renvoie les personnes réellement notifiées (un rappel déjà envoyé est ignoré).
 */
export async function notify(profileIds: string[], n: NewNotification): Promise<string[]> {
  let ids = [...new Set(profileIds)];
  const admin = createAdminClient();
  if (n.kind === "rappel" && n.interventionId) {
    // Un seul rappel par personne et par intervention (garanti aussi par la base).
    const { data: done } = await admin.from("notifications").select("profile_id")
      .eq("kind", "rappel").eq("intervention_id", n.interventionId).in("profile_id", ids);
    const already = new Set((done ?? []).map((d) => d.profile_id));
    ids = ids.filter((id) => !already.has(id));
  }
  if (!ids.length) return [];
  const rows = ids.map((profile_id) => ({
    profile_id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    url: n.url ?? null,
    intervention_id: n.interventionId ?? null,
  }));
  const { data, error } = await admin.from("notifications").insert(rows).select("profile_id");
  if (error) {
    console.error("notify:", error.message);
    return [];
  }
  const notified = (data ?? []).map((r) => r.profile_id as string);
  await sendPush(notified, n);
  return notified;
}

async function sendPush(profileIds: string[], n: NewNotification) {
  if (!profileIds.length || !setupVapid()) return;
  const admin = createAdminClient();
  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("profile_id", profileIds);
  const payload = JSON.stringify({ title: n.title, body: n.body, url: n.url ?? "/" });
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        // Téléphone désinscrit ou abonnement expiré : on l'oublie.
        if (status === 404 || status === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
        else console.error("push:", status, (e as Error).message);
      }
    }),
  );
}
