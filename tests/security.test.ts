/**
 * Tests de confidentialité : prouvent qu'un compte travailleur ne peut
 * obtenir ni téléphone, ni e-mail, ni prix, ni comptes, ni chantier où il
 * n'est pas affecté, même en appelant la base directement.
 *
 * Ils tournent contre la base locale (npx supabase start) remplie avec
 * les données de démonstration : npm run test:security
 */
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { messageFor } from "../src/lib/notify-text";

config({ path: ".env.local" });

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const SECRET = process.env.SUPABASE_SECRET_KEY!;
const PASSWORD = "Demo-Orizonbel-2026";

const admin = createClient(URL, SECRET, { auth: { persistSession: false } });

async function signIn(key: string): Promise<{ db: SupabaseClient; id: string }> {
  const db = createClient(URL, PUBLISHABLE, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: `${key}@demo.orizonbel.test`, password: PASSWORD });
  if (error) throw error;
  return { db, id: data.user.id };
}

const PHONE = /\+32|\b0\d{1,3}[ ./]\d{2,3}[ ./]?\d{2}[ ./]?\d{2}\b/;
const UUID_OR_DATE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d{4}-\d{2}-\d{2}T[\d:.+]+/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PRICE_KEYS = ["unit_price_htva", "price_note", "amount", "contact_phone", "contact_email", "phone", "email"];

/** Vérifie qu'aucune donnée interdite n'apparaît, ni en clé ni en valeur. */
function expectNoSecrets(rows: unknown[], allowedKeys: string[] = []) {
  for (const row of rows) {
    const json = JSON.stringify(row).replace(UUID_OR_DATE, "");
    expect(json, "numéro de téléphone visible").not.toMatch(PHONE);
    expect(json, "adresse e-mail visible").not.toMatch(EMAIL);
    for (const k of PRICE_KEYS) {
      if (!allowedKeys.includes(k)) expect(Object.keys(row as object)).not.toContain(k);
    }
  }
}

const ADMIN_ONLY_TABLES = [
  "clients", "client_contacts", "client_sites", "call_notes", "quotes", "quote_lines",
  "intervention_private", "payments", "payment_reminders", "ai_drafts", "settings", "activity_log",
];

let benjamin: { db: SupabaseClient; id: string };
let fernand: { db: SupabaseClient; id: string };
let presta: { db: SupabaseClient; id: string };

beforeAll(async () => {
  benjamin = await signIn("benjamin");
  fernand = await signIn("fernand");
  presta = await signIn("presta");
});

describe("Un visiteur non connecté", () => {
  it("ne voit rien du tout", async () => {
    const anon = createClient(URL, PUBLISHABLE, { auth: { persistSession: false } });
    for (const t of [...ADMIN_ONLY_TABLES, "interventions", "profiles", "expenses", "worker_job_sheets"]) {
      const { data } = await anon.from(t).select("*");
      expect(data ?? [], t).toHaveLength(0);
    }
  });
});

describe("Un travailleur", () => {
  it.each(ADMIN_ONLY_TABLES)("ne lit aucune ligne de la table réservée %s", async (table) => {
    const { data } = await benjamin.db.from(table).select("*");
    expect(data ?? []).toHaveLength(0);
  });

  it("ne peut rien écrire dans les tables réservées", async () => {
    const { data: c } = await admin.from("clients").select("id").limit(1).single();
    const res = await benjamin.db.from("client_contacts").update({ phone: "x" }).eq("client_id", c!.id).select();
    expect(res.data ?? []).toHaveLength(0);
    const ins = await benjamin.db.from("clients").insert({ name: "Pirate" });
    expect(ins.error).not.toBeNull();
  });

  it("ne voit que les interventions où il est affecté", async () => {
    const { data: mine } = await benjamin.db.from("interventions").select("id");
    const { data: assigned } = await admin.from("assignments").select("intervention_id").eq("profile_id", benjamin.id);
    const allowed = new Set(assigned!.map((a) => a.intervention_id));
    expect(mine!.length).toBeGreaterThan(0);
    for (const i of mine!) expect(allowed.has(i.id)).toBe(true);
  });

  it("ne peut pas ouvrir une intervention d'un autre, même avec son identifiant", async () => {
    const { data: others } = await admin.from("interventions").select("id, assignments!inner(profile_id)").neq("assignments.profile_id", benjamin.id);
    const { data: assigned } = await admin.from("assignments").select("intervention_id").eq("profile_id", benjamin.id);
    const mineIds = new Set(assigned!.map((a) => a.intervention_id));
    const foreign = others!.find((o) => !mineIds.has(o.id))!;
    const { data } = await benjamin.db.from("interventions").select("*").eq("id", foreign.id);
    expect(data).toHaveLength(0);
    const { data: sheet } = await benjamin.db.from("worker_job_sheets").select("*").eq("id", foreign.id);
    expect(sheet).toHaveLength(0);
    const { data: team } = await benjamin.db.from("assignments").select("*").eq("intervention_id", foreign.id);
    expect(team).toHaveLength(0);
  });

  it("reçoit des fiches chantier sans téléphone, e-mail ni prix", async () => {
    const { data: sheets } = await benjamin.db.from("worker_job_sheets").select("*");
    expect(sheets!.length).toBeGreaterThan(0);
    expectNoSecrets(sheets!);
    const { data: inters } = await benjamin.db.from("interventions").select("*");
    expectNoSecrets(inters!);
    const { data: eq } = await benjamin.db.from("equipment_items").select("*");
    expectNoSecrets(eq!);
    const { data: req } = await benjamin.db.from("worker_open_requests").select("*");
    expectNoSecrets(req ?? []);
  });

  it("ne voit pas les profils avec des données sensibles", async () => {
    const { data } = await benjamin.db.from("profiles").select("*");
    expectNoSecrets(data!);
  });

  it("ne voit que ses propres tickets de frais", async () => {
    const { data } = await benjamin.db.from("expenses").select("profile_id");
    expect(data!.length).toBeGreaterThan(0);
    for (const e of data!) expect(e.profile_id).toBe(benjamin.id);
  });

  it("dépose un ticket toujours « à valider », à son nom", async () => {
    const { data, error } = await benjamin.db.from("expenses").insert({
      profile_id: fernand.id, amount: 10, spent_on: "2026-12-01", category: "parking", paid_with: "perso", status: "rembourse",
    }).select().single();
    if (error) {
      expect(error).toBeTruthy();
    } else {
      expect(data.profile_id).toBe(benjamin.id);
      expect(data.status).toBe("a_valider");
      await admin.from("expenses").delete().eq("id", data.id);
    }
  });

  it("ne peut pas valider ses propres tickets", async () => {
    const { data: mine } = await benjamin.db.from("expenses").select("id").eq("status", "a_valider").limit(1).single();
    const res = await benjamin.db.from("expenses").update({ status: "valide" }).eq("id", mine!.id).select();
    expect(res.data ?? []).toHaveLength(0);
  });

  it("ne peut pas se donner les pleins pouvoirs ni changer son code", async () => {
    const r1 = await benjamin.db.from("profiles").update({ role: "admin" }).eq("id", benjamin.id);
    expect(r1.error).not.toBeNull();
    const r2 = await benjamin.db.from("profiles").update({ code: "PAT-99" }).eq("id", benjamin.id);
    expect(r2.error).not.toBeNull();
    const { data } = await admin.from("profiles").select("role, code").eq("id", benjamin.id).single();
    expect(data).toEqual({ role: "worker", code: "OUV-01" });
    const { data: isAdmin } = await benjamin.db.rpc("is_admin");
    expect(isAdmin).toBe(false);
  });

  it("ne peut pas s'affecter lui-même à un chantier", async () => {
    const { data: inter } = await admin.from("interventions").select("id").limit(50);
    const { data: assigned } = await admin.from("assignments").select("intervention_id").eq("profile_id", benjamin.id);
    const mineIds = new Set(assigned!.map((a) => a.intervention_id));
    const foreign = inter!.find((i) => !mineIds.has(i.id))!;
    const res = await benjamin.db.from("assignments").insert({ intervention_id: foreign.id, profile_id: benjamin.id });
    expect(res.error).not.toBeNull();
  });

  it("ne peut pas modifier une intervention directement", async () => {
    const { data: sheet } = await benjamin.db.from("worker_job_sheets").select("id").limit(1).single();
    const res = await benjamin.db.from("interventions").update({ title: "Piraté" }).eq("id", sheet!.id).select();
    expect(res.data ?? []).toHaveLength(0);
  });

  it("ne change le statut que s'il est chef de chantier", async () => {
    const { data: leadRows } = await admin.from("assignments").select("intervention_id").eq("profile_id", fernand.id).eq("is_lead", true);
    const { data: benRows } = await admin.from("assignments").select("intervention_id").eq("profile_id", benjamin.id).eq("is_lead", false);
    const shared = leadRows!.map((r) => r.intervention_id).find((id) => benRows!.some((b) => b.intervention_id === id))!;
    const { data: before } = await admin.from("interventions").select("status").eq("id", shared).single();
    const asBenjamin = await benjamin.db.rpc("set_intervention_status", { p_intervention: shared, p_status: "en_cours" });
    expect(asBenjamin.error).not.toBeNull();
    const asFernand = await fernand.db.rpc("set_intervention_status", { p_intervention: shared, p_status: "en_cours" });
    // Fernand peut, sauf si le chantier est terminé depuis plus de 7 jours
    if (!asFernand.error) await admin.from("interventions").update({ status: before!.status }).eq("id", shared);
  });

  it("le prestataire externe a exactement les mêmes limites", async () => {
    for (const t of ADMIN_ONLY_TABLES) {
      const { data } = await presta.db.from(t).select("*");
      expect(data ?? [], t).toHaveLength(0);
    }
    const { data } = await presta.db.from("worker_job_sheets").select("*");
    expectNoSecrets(data!);
  });
});

describe("Les fichiers", () => {
  let interventionId: string;
  const internalPath = `test/${Date.now()}-interne.txt`;
  const teamPath = `test/${Date.now()}-equipe.txt`;

  beforeAll(async () => {
    const { data } = await admin.from("assignments").select("intervention_id").eq("profile_id", benjamin.id).limit(1).single();
    interventionId = data!.intervention_id;
    for (const [path, visibility] of [[internalPath, "internal"], [teamPath, "team"]] as const) {
      await admin.storage.from("attachments").upload(path, new Blob(["Tél. client +32 470 00 00 00"]), { contentType: "text/plain" });
      await admin.from("attachments").insert({ intervention_id: interventionId, storage_path: path, filename: path, visibility });
    }
  });

  it("un fichier « Interne » est inaccessible au travailleur affecté, même avec le lien direct", async () => {
    const dl = await benjamin.db.storage.from("attachments").download(internalPath);
    expect(dl.data).toBeNull();
    const signed = await benjamin.db.storage.from("attachments").createSignedUrl(internalPath, 60);
    expect(signed.data).toBeNull();
    const { data: rows } = await benjamin.db.from("attachments").select("*").eq("storage_path", internalPath);
    expect(rows).toHaveLength(0);
  });

  it("un fichier « Visible par l'équipe » est lisible par le travailleur affecté", async () => {
    const dl = await benjamin.db.storage.from("attachments").download(teamPath);
    expect(dl.data).not.toBeNull();
  });

  it("un fichier « Visible par l'équipe » reste inaccessible à un travailleur non affecté", async () => {
    const { data: a } = await admin.from("assignments").select("profile_id").eq("intervention_id", interventionId);
    const ids = new Set(a!.map((x) => x.profile_id));
    if (!ids.has(presta.id)) {
      const dl = await presta.db.storage.from("attachments").download(teamPath);
      expect(dl.data).toBeNull();
    }
  });
});

describe("Contrôles des tests eux-mêmes", () => {
  it("le détecteur repère bien un téléphone, un e-mail et un prix", () => {
    expect(() => expectNoSecrets([{ note: "Appeler le 0470 11 22 33" }])).toThrow();
    expect(() => expectNoSecrets([{ note: "+32 2 345 67 89" }])).toThrow();
    expect(() => expectNoSecrets([{ note: "claire@example.com" }])).toThrow();
    expect(() => expectNoSecrets([{ unit_price_htva: 12 }])).toThrow();
  });

  it("un pleins pouvoirs voit bien téléphones, e-mails et prix (les données existent)", async () => {
    const maxence = await signIn("maxence");
    const { data: contacts } = await maxence.db.from("client_contacts").select("phone,email");
    expect(contacts!.length).toBe(10);
    const { data: lines } = await maxence.db.from("quote_lines").select("unit_price_htva");
    expect(lines!.length).toBeGreaterThan(0);
  });
});

describe("Affectation (étape 2)", () => {
  it("retiré de l'équipe, le travailleur perd immédiatement l'adresse et les codes d'accès", async () => {
    const { data: a } = await admin.from("assignments").select("intervention_id, is_lead").eq("profile_id", benjamin.id).limit(1).single();
    const before = await benjamin.db.from("worker_job_sheets").select("address, access_info").eq("id", a!.intervention_id);
    expect(before.data).toHaveLength(1);
    await admin.from("assignments").delete().eq("intervention_id", a!.intervention_id).eq("profile_id", benjamin.id);
    const after = await benjamin.db.from("worker_job_sheets").select("address, access_info").eq("id", a!.intervention_id);
    const direct = await benjamin.db.from("interventions").select("address").eq("id", a!.intervention_id);
    await admin.from("assignments").insert({ intervention_id: a!.intervention_id, profile_id: benjamin.id, is_lead: a!.is_lead });
    expect(after.data).toHaveLength(0);
    expect(direct.data).toHaveLength(0);
  });

  it("un travailleur ne peut ni retirer ni modifier les affectations", async () => {
    const { data: a } = await admin.from("assignments").select("intervention_id").eq("profile_id", benjamin.id).limit(1).single();
    const del = await benjamin.db.from("assignments").delete().eq("intervention_id", a!.intervention_id).select();
    expect(del.data ?? []).toHaveLength(0);
    const up = await benjamin.db.from("assignments").update({ is_lead: true }).eq("intervention_id", a!.intervention_id).select();
    expect(up.data ?? []).toHaveLength(0);
  });
});

describe("Notifications (étape 3)", () => {
  it("un travailleur ne peut pas créer de notification, ni pour lui ni pour un autre", async () => {
    for (const target of [benjamin.id, fernand.id]) {
      const res = await benjamin.db.from("notifications").insert({ profile_id: target, kind: "affectation", title: "x", body: "x" }).select();
      expect(res.error).not.toBeNull();
    }
  });

  it("chacun ne voit que ses propres notifications et ne peut pas lire celles des autres", async () => {
    const { data: n } = await admin.from("notifications")
      .insert({ profile_id: fernand.id, kind: "affectation", title: "Test privé", body: "Pour Fernand" }).select("id").single();
    const seenByBenjamin = await benjamin.db.from("notifications").select("id").eq("id", n!.id);
    const seenByFernand = await fernand.db.from("notifications").select("id").eq("id", n!.id);
    await benjamin.db.rpc("mark_notification_read", { p_id: n!.id });
    const { data: still } = await admin.from("notifications").select("read_at").eq("id", n!.id).single();
    await admin.from("notifications").delete().eq("id", n!.id);
    expect(seenByBenjamin.data).toHaveLength(0);
    expect(seenByFernand.data).toHaveLength(1);
    expect(still!.read_at, "Benjamin a pu marquer lue la notification de Fernand").toBeNull();
  });

  it("un travailleur ne voit pas les téléphones abonnés des autres et ne peut pas s'abonner à leur place", async () => {
    await admin.from("push_subscriptions").insert({ profile_id: fernand.id, endpoint: "https://push.example/fernand-test", p256dh: "k", auth: "a" });
    const read = await benjamin.db.from("push_subscriptions").select("*");
    const steal = await benjamin.db.from("push_subscriptions").insert({ profile_id: fernand.id, endpoint: "https://push.example/vol", p256dh: "k", auth: "a" }).select();
    await admin.from("push_subscriptions").delete().like("endpoint", "https://push.example/%");
    expect((read.data ?? []).filter((r) => r.profile_id !== benjamin.id)).toHaveLength(0);
    expect(steal.error).not.toBeNull();
  });

  it("le texte des notifications ne contient jamais téléphone, e-mail ni prix", async () => {
    // On part des données complètes (pleins pouvoirs) pour s'assurer que même
    // si on passait tout l'objet, seuls titre, date et adresse sont utilisés.
    const { data: jobs } = await admin.from("interventions").select("*, intervention_private(*)").limit(40);
    expect(jobs!.length).toBeGreaterThan(0);
    for (const job of jobs!) {
      for (const kind of ["affectation", "modification", "annulation", "retrait", "rappel"] as const) {
        expectNoSecrets([messageFor(kind, job, ["date", "adresse"])]);
      }
    }
  });
});
