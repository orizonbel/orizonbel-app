import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { addDays, brusselsDate, todayInBrussels, TZ } from "@/lib/dates";
import { notify } from "@/lib/notify";
import { messageFor } from "@/lib/notify-text";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const have = Buffer.from(got);
  return have.length === want.length && timingSafeEqual(have, want);
}

/**
 * Rappel de la veille. Vercel appelle cette adresse à 16 h et 17 h (heure
 * universelle) : on n'envoie qu'à l'heure réglée (18 h par défaut, heure de
 * Bruxelles), ce qui gère l'heure d'été et d'hiver. Chaque personne ne reçoit
 * qu'un seul rappel par intervention.
 * Ajoute ?maintenant=1 pour forcer l'envoi (test).
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const admin = createAdminClient();
  const { data: setting } = await admin.from("settings").select("value").eq("key", "reminder_hour").maybeSingle();
  const wanted = Number(setting?.value ?? 18);
  const hourNow = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(new Date()));
  const force = req.nextUrl.searchParams.get("maintenant") === "1";
  if (!force && hourNow !== wanted) return NextResponse.json({ skipped: `Il est ${hourNow} h à Bruxelles, rappel prévu à ${wanted} h.` });

  const tomorrow = addDays(todayInBrussels(), 1);
  const { data: jobs, error } = await admin
    .from("interventions")
    .select("id, title, address, starts_at, ends_at, assignments(profile_id)")
    .gte("starts_at", brusselsDate(tomorrow, 0))
    .lt("starts_at", brusselsDate(addDays(tomorrow, 1), 0))
    .neq("status", "annule");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let sent = 0;
  for (const job of jobs ?? []) {
    const people = (job.assignments ?? []).map((a: { profile_id: string }) => a.profile_id);
    const done = await notify(people, { kind: "rappel", ...messageFor("rappel", job), url: "/planning", interventionId: job.id });
    sent += done.length;
  }
  return NextResponse.json({ date: tomorrow, interventions: jobs?.length ?? 0, rappels: sent });
}
