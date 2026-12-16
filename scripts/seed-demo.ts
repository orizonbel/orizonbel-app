/**
 * Données de démonstration Orizonbel.
 *
 *   npm run seed:demo
 *
 * Crée : Maxence et Lionel (PAT), 2 secrétaires (SEC), 5 ouvriers dont
 * Benjamin et Fernand (OUV), 1 prestataire (PRE), 10 clients, 6 devis,
 * 2 semaines d'interventions, 15 tickets de frais et quelques paiements.
 *
 * À NE PAS lancer sur la base de production une fois l'équipe au travail :
 * le script refuse de tourner si des clients existent déjà (sauf --force).
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { brusselsDate, addDays, todayInBrussels } from "../src/lib/dates";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const secret = process.env.SUPABASE_SECRET_KEY!;
if (!url || !secret) {
  console.error("Il manque NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SECRET_KEY dans .env.local");
  process.exit(1);
}
export const DEMO_PASSWORD = "Demo-Orizonbel-2026";

const db = createClient(url, secret, { auth: { persistSession: false } });

async function must<R extends { data: unknown; error: unknown }>(p: PromiseLike<R>): Promise<NonNullable<R["data"]>> {
  const { data, error } = await p;
  if (error) throw error;
  return data as NonNullable<R["data"]>;
}

const PEOPLE = [
  { key: "maxence", name: "Maxence Lagnaux", fn: "PAT" },
  { key: "lionel", name: "Lionel", fn: "PAT" },
  { key: "sec1", name: "Sophie (secrétaire)", fn: "SEC" },
  { key: "sec2", name: "Nadia (secrétaire)", fn: "SEC" },
  { key: "benjamin", name: "Benjamin", fn: "OUV" },
  { key: "fernand", name: "Fernand", fn: "OUV" },
  { key: "karim", name: "Karim", fn: "OUV" },
  { key: "tom", name: "Tom", fn: "OUV" },
  { key: "yassine", name: "Yassine", fn: "OUV" },
  { key: "presta", name: "Jardins Dupont (prestataire)", fn: "PRE" },
] as const;

const CLIENTS = [
  { name: "Mme Claire Vandenberghe", kind: "particulier", phone: "+32 470 11 22 33", email: "claire.vdb@example.com", address: "Avenue Molière 112, 1050 Ixelles", access: "Portail code 4512, sonnette « Vandenberghe »" },
  { name: "M. Jean Dumont", kind: "particulier", phone: "+32 471 22 33 44", email: "jean.dumont@example.com", address: "Rue Vanderkindere 45, 1180 Uccle", access: "Clé chez la voisine au n°47" },
  { name: "Résidence Les Tilleuls", kind: "entreprise", phone: "+32 2 345 67 89", email: "syndic@tilleuls.example.com", address: "Avenue de Tervueren 210, 1150 Woluwe-Saint-Pierre", access: "Badge à récupérer chez le concierge, parking visiteurs -1" },
  { name: "Mme Sarah Peeters", kind: "particulier", phone: "+32 472 33 44 55", email: "sarah.peeters@example.com", address: "Rue Royale 150, 1000 Bruxelles", access: "Interphone 3B, 3e étage sans ascenseur" },
  { name: "M. et Mme Lambert", kind: "particulier", phone: "+32 473 44 55 66", email: "lambert.famille@example.com", address: "Avenue des Statuaires 8, 1180 Uccle", access: "Portail coulissant, code 1789#" },
  { name: "Cabinet Notaire Leroy", kind: "entreprise", phone: "+32 2 456 78 90", email: "office@notaire-leroy.example.com", address: "Chaussée de Waterloo 520, 1050 Ixelles", access: "Accès par l'arrière, rue de la Vallée" },
  { name: "M. Pierre Janssens", kind: "particulier", phone: "+32 474 55 66 77", email: "pierre.janssens@example.com", address: "Rue du Bémel 22, 1150 Woluwe-Saint-Pierre", access: "Chien dans le jardin, sonner avant d'entrer" },
  { name: "Mme Fatima El Amrani", kind: "particulier", phone: "+32 475 66 77 88", email: "fatima.elamrani@example.com", address: "Avenue Brugmann 300, 1180 Uccle", access: "Code porte 2580, ascenseur, 5e étage" },
  { name: "Copropriété Parc Josaphat", kind: "entreprise", phone: "+32 2 567 89 01", email: "gestion@josaphat.example.com", address: "Avenue Louis Bertrand 60, 1030 Schaerbeek", access: "Parking interdit devant, se garer rue Josaphat" },
  { name: "M. Olivier Martin", kind: "particulier", phone: "+32 476 77 88 99", email: "olivier.martin@example.com", address: "Drève de Lorraine 15, 1180 Uccle", access: "Grand portail, télécommande dans la boîte aux lettres" },
] as const;

async function main() {
  const force = process.argv.includes("--force");
  const existing = await must(db.from("clients").select("id").limit(1));
  if (existing.length && !force) {
    console.error("La base contient déjà des clients. Relance avec --force pour ajouter quand même la démo.");
    process.exit(1);
  }

  // 1. Personnes ---------------------------------------------------------
  const functions = await must(db.from("functions").select("id,prefix"));
  const fnId = (prefix: string) => functions.find((f) => f.prefix === prefix)!.id;
  const ids: Record<string, string> = {};
  for (const p of PEOPLE) {
    const email = `${p.key}@demo.orizonbel.test`;
    const { data, error } = await db.auth.admin.createUser({
      email,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: p.name, function_id: fnId(p.fn) },
    });
    if (error) throw new Error(`${email} : ${error.message}`);
    ids[p.key] = data.user.id;
  }
  const workers = ["benjamin", "fernand", "karim", "tom", "yassine", "presta"].map((k) => ids[k]);

  // 2. Clients -----------------------------------------------------------
  const clients = await must(
    db.from("clients").insert(
      CLIENTS.map((c, i) => ({
        name: c.name,
        kind: c.kind,
        notes: i === 1 ? "Paie toujours en retard, relancer poliment." : null,
        prospect_stage: i >= 8 ? (i === 8 ? "nouveau" : "devis_envoye") : null,
        follow_up_on: i >= 8 ? addDays(todayInBrussels(), 3) : null,
        created_by: ids.maxence,
      })),
    ).select("id,name"),
  );
  await must(db.from("client_contacts").insert(clients.map((c, i) => ({ client_id: c.id, phone: CLIENTS[i].phone, email: CLIENTS[i].email }))));
  const sites = await must(
    db.from("client_sites").insert(clients.map((c, i) => ({ client_id: c.id, address: CLIENTS[i].address, access_info: CLIENTS[i].access }))).select("id,client_id"),
  );
  const siteOf = (clientId: string) => sites.find((s) => s.client_id === clientId)!.id;
  await must(db.from("call_notes").insert([
    { client_id: clients[0].id, body: "Souhaite un devis pour la taille des haies au printemps.", created_by: ids.sec1 },
    { client_id: clients[2].id, body: "Le syndic confirme l'entretien mensuel.", created_by: ids.maxence },
  ]));

  // 3. Plannings ---------------------------------------------------------
  const plannings = await must(db.from("plannings").select("id,name").order("sort"));
  const [jard1, jard2, jard3, dem1] = plannings.map((p) => p.id);

  // 4. Devis -------------------------------------------------------------
  const QUOTES = [
    { c: 0, title: "Taille des haies et nettoyage", type: "Jardinage", status: "accepte", lines: [["Taille de haie (mètre courant)", 40, 6.5], ["Évacuation des déchets verts", 1, 85]], eq: ["Taille-haie", "Échelle 3 m", "Bâches", "Sacs à déchets verts"] },
    { c: 1, title: "Tonte et scarification", type: "Jardinage", status: "envoye", lines: [["Tonte pelouse (m²)", 300, 0.35], ["Scarification", 1, 120]], eq: ["Tondeuse", "Scarificateur", "Râteaux"] },
    { c: 2, title: "Entretien mensuel des espaces verts", type: "Jardinage", status: "accepte", lines: [["Entretien mensuel", 1, 450]], eq: ["Tondeuse autoportée", "Souffleur", "Débroussailleuse"] },
    { c: 3, title: "Déménagement appartement 3e étage", type: "Déménagement", status: "accepte", lines: [["Équipe de 3 déménageurs (heure)", 6, 135], ["Camion 20 m³", 1, 180], ["Cartons (lot de 20)", 2, 45]], eq: ["Camion 20 m³", "Diable", "Sangles", "Couvertures de protection", "Cartons"] },
    { c: 4, title: "Abattage d'un bouleau et dessouchage", type: "Jardinage", status: "brouillon", lines: [["Abattage", 1, 650], ["Dessouchage", 1, 300]], eq: ["Tronçonneuse", "Cordes", "Rogneuse de souche", "Casques et visières"] },
    { c: 6, title: "Vide-maison après succession", type: "Débarras", status: "accepte", lines: [["Débarras (m³)", 25, 38], ["Passage à la déchetterie", 2, 60]], eq: ["Camion benne", "Diable", "Gants", "Sacs gravats"] },
  ] as const;
  const quotes = [];
  for (const [n, q] of QUOTES.entries()) {
    const client = clients[q.c];
    const quote = await must(
      db.from("quotes").insert({
        number: `D-2026-${String(n + 1).padStart(3, "0")}`,
        client_id: client.id,
        site_id: siteOf(client.id),
        status: q.status,
        title: q.title,
        work_type: q.type,
        description: q.title,
        address: CLIENTS[q.c].address,
        access_info: CLIENTS[q.c].access,
        conditions: "Acompte de 30 % à la commande, solde à la fin des travaux.",
        valid_until: addDays(todayInBrussels(), 30),
        created_by: ids.sec1,
      }).select("id,client_id").single(),
    );
    await must(db.from("quote_lines").insert(q.lines.map(([label, quantity, price], sort) => ({ quote_id: quote.id, label, quantity, unit_price_htva: price, sort }))));
    await must(db.from("equipment_items").insert(q.eq.map((label, sort) => ({ quote_id: quote.id, label, sort }))));
    quotes.push({ ...quote, def: q });
  }

  // 5. Interventions sur 2 semaines --------------------------------------
  const today = todayInBrussels();
  const monday = addDays(today, -((new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7));
  type Plan = { day: number; start: number; end: number; planning: string; c: number; title: string; type: string; team: string[]; lead?: string; quote?: number };
  const plan: Plan[] = [];
  const rota = [
    { planning: jard1, team: ["fernand", "benjamin"], lead: "fernand" },
    { planning: jard2, team: ["karim", "tom"] },
    { planning: jard3, team: ["yassine", "presta"] },
  ];
  for (let d = 0; d < 12; d++) {
    if (d % 7 >= 5) continue; // pas le week-end
    rota.forEach((r, k) => {
      const c = (d + k * 3) % 10;
      plan.push({ day: d, start: 8, end: 12, planning: r.planning, c, title: `Entretien jardin – ${CLIENTS[c].name}`, type: "Jardinage", team: r.team, lead: r.lead });
    });
  }
  plan.push({ day: 2, start: 8, end: 16, planning: dem1, c: 3, title: "Déménagement appartement 3e étage", type: "Déménagement", team: ["fernand", "karim", "tom"], lead: "fernand", quote: 3 });
  plan.push({ day: 9, start: 9, end: 15, planning: dem1, c: 6, title: "Vide-maison après succession", type: "Débarras", team: ["benjamin", "yassine"], quote: 5 });
  plan.push({ day: 1, start: 13, end: 17, planning: jard1, c: 0, title: "Taille des haies et nettoyage", type: "Jardinage", team: ["fernand", "benjamin"], lead: "fernand", quote: 0 });

  for (const p of plan) {
    const date = addDays(monday, p.day);
    const client = clients[p.c];
    const startsAt = brusselsDate(date, p.start);
    const endsAt = brusselsDate(date, p.end);
    const isPast = new Date(endsAt) < new Date();
    const inter = await must(
      db.from("interventions").insert({
        planning_id: p.planning,
        client_id: client.id,
        site_id: siteOf(client.id),
        quote_id: p.quote !== undefined ? quotes[p.quote].id : null,
        title: p.title,
        work_type: p.type,
        address: CLIENTS[p.c].address,
        access_info: CLIENTS[p.c].access,
        description: p.type === "Jardinage"
          ? "1. Tondre la pelouse.\n2. Tailler les haies côté rue.\n3. Ramasser les feuilles et évacuer les déchets verts."
          : "1. Protéger les sols et les portes.\n2. Démonter les meubles.\n3. Charger le camion pièce par pièce.\n4. Nettoyer avant de partir.",
        instructions: "Se présenter au client en arrivant. Photos avant et après.",
        starts_at: startsAt,
        ends_at: endsAt,
        status: isPast ? "termine" : "prevu",
        created_by: ids.maxence,
      }).select("id").single(),
    );
    await must(db.from("intervention_private").insert({ intervention_id: inter.id, contact_phone: CLIENTS[p.c].phone, contact_email: CLIENTS[p.c].email, price_note: "Voir devis" }));
    await must(db.from("assignments").insert(p.team.map((k) => ({ intervention_id: inter.id, profile_id: ids[k], is_lead: p.lead === k, seen_at: isPast ? endsAt : null }))));
    const eq = p.quote !== undefined ? QUOTES[p.quote].eq : ["Tondeuse", "Taille-haie", "Souffleur", "Sacs à déchets verts"];
    await must(db.from("equipment_items").insert(eq.map((label, sort) => ({ intervention_id: inter.id, label, sort }))));
  }

  // 6. Paiements ---------------------------------------------------------
  await must(db.from("payments").insert([
    { quote_id: quotes[0].id, client_id: quotes[0].client_id, kind: "acompte", amount: 150, paid_on: addDays(today, -10), method: "virement", received_by: ids.sec1 },
    { quote_id: quotes[2].id, client_id: quotes[2].client_id, kind: "solde", amount: 544.5, paid_on: addDays(today, -3), method: "virement", received_by: ids.sec2 },
    { quote_id: quotes[3].id, client_id: quotes[3].client_id, kind: "acompte", amount: 400, paid_on: addDays(today, -7), method: "bancontact", received_by: ids.maxence },
    { quote_id: quotes[5].id, client_id: quotes[5].client_id, kind: "acompte", amount: 300, paid_on: addDays(today, -2), method: "cash", received_by: ids.lionel },
  ]));
  await must(db.from("payment_reminders").insert({ quote_id: quotes[0].id, remind_on: addDays(today, 5), note: "Relancer pour le solde", created_by: ids.sec1 }));

  // 7. Tickets de frais --------------------------------------------------
  const cats = ["essence", "materiel", "decharge", "parking", "autre"] as const;
  const statuses = ["a_valider", "a_valider", "valide", "rembourse", "refuse"] as const;
  await must(db.from("expenses").insert(Array.from({ length: 15 }, (_, i) => {
    const status = statuses[i % 5];
    return {
      profile_id: workers[i % workers.length],
      amount: [45.2, 18.9, 32, 6.5, 12, 61.3, 24.75, 15, 4, 9.9, 52.4, 27.8, 35, 7.5, 14.2][i],
      spent_on: addDays(today, -i),
      category: cats[i % 5],
      paid_with: i % 3 === 0 ? "societe" : "perso",
      note: ["Plein camionnette", "Fil débroussailleuse", "Déchetterie Bruxelles-Propreté", "Parking rue Royale", "Gants"][i % 5],
      status,
      refusal_reason: status === "refuse" ? "Ticket illisible, merci de reprendre la photo." : null,
      decided_by: status === "a_valider" ? null : ids.maxence,
      decided_at: status === "a_valider" ? null : new Date().toISOString(),
      reimbursed_at: status === "rembourse" ? new Date().toISOString() : null,
    };
  })));

  // 8. Demandes clients --------------------------------------------------
  await must(db.from("client_requests").insert([
    { client_id: clients[0].id, body: "Planter un arbuste près de l'entrée la prochaine fois.", created_by: ids.benjamin },
    { client_id: clients[2].id, body: "Le syndic voudrait un devis pour l'élagage des tilleuls.", created_by: ids.karim },
  ]));

  console.log(`Démo créée. Mot de passe de tous les comptes : ${DEMO_PASSWORD}`);
  for (const p of PEOPLE) console.log(`  ${p.fn}  ${p.key}@demo.orizonbel.test  (${p.name})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
