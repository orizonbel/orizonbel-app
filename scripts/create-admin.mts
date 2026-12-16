/**
 * Crée le tout premier compte « pleins pouvoirs » (par exemple Maxence, PAT-01).
 *
 *   npm run create-admin -- "Maxence Lagnaux" maxence@orizonbel.eu "MotDePasseProvisoire"
 *
 * Ensuite, tous les autres comptes se créent depuis l'application (Plus > Utilisateurs).
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const [name, email, password] = process.argv.slice(2);
if (!name || !email || !password || password.length < 8) {
  console.error('Utilisation : npm run create-admin -- "Prénom Nom" email@exemple.be "MotDePasse8car"');
  process.exit(1);
}

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

const { data: fn, error: fnError } = await db.from("functions").select("id").eq("prefix", "PAT").single();
if (fnError || !fn) {
  console.error("Fonction « Patron » introuvable : la base est-elle bien installée ?");
  process.exit(1);
}
const { data, error } = await db.auth.admin.createUser({
  email: email.toLowerCase(),
  password,
  email_confirm: true,
  user_metadata: { full_name: name, function_id: fn.id },
});
if (error) {
  console.error("Erreur :", error.message);
  process.exit(1);
}
const { data: profile } = await db.from("profiles").select("code").eq("id", data.user.id).single();
console.log(`Compte créé pour ${name} (${email}) avec le code ${profile?.code}.`);
