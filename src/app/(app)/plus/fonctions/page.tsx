import { SubmitButton } from "@/components/SubmitButton";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function readForm(formData: FormData) {
  return {
    label: String(formData.get("label") ?? "").trim(),
    prefix: String(formData.get("prefix") ?? "").trim().toUpperCase(),
    role: formData.get("role") === "admin" ? "admin" : "worker",
  };
}

function errorText(message: string) {
  if (message.includes("prefix_check")) return "Le préfixe doit faire 2 à 5 lettres majuscules (ex. OUV).";
  if (message.includes("duplicate")) return "Ce nom ou ce préfixe existe déjà.";
  return message;
}

async function saveFunction(id: string, formData: FormData) {
  "use server";
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("functions").update(readForm(formData)).eq("id", id);
  revalidatePath("/plus/fonctions");
  redirect(error ? `/plus/fonctions?erreur=${encodeURIComponent(errorText(error.message))}` : "/plus/fonctions?ok=1");
}

async function addFunction(formData: FormData) {
  "use server";
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("functions").insert(readForm(formData));
  revalidatePath("/plus/fonctions");
  redirect(error ? `/plus/fonctions?erreur=${encodeURIComponent(errorText(error.message))}` : "/plus/fonctions?ok=1");
}

function FunctionFields({ label, prefix, role }: { label?: string; prefix?: string; role?: string }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-2">
          <label className="label">Nom</label>
          <input name="label" defaultValue={label} required className="field" />
        </div>
        <div>
          <label className="label">Préfixe</label>
          <input name="prefix" defaultValue={prefix} required pattern="[A-Za-z]{2,5}" className="field font-mono uppercase" />
        </div>
      </div>
      <div>
        <label className="label">Droits</label>
        <select name="role" defaultValue={role ?? "worker"} className="field">
          <option value="worker">Travailleur (ses chantiers et ses tickets uniquement)</option>
          <option value="admin">Pleins pouvoirs (accès à tout)</option>
        </select>
      </div>
    </>
  );
}

export default async function FunctionsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await requireAdmin();
  const msg = await searchParams;
  const supabase = await createClient();
  const { data: functions } = await supabase.from("functions").select("id, label, prefix, role, next_number").order("created_at");
  return (
    <>
      <PageHeader title="Fonctions et préfixes" back="/plus" />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        {msg.ok && <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-brand-700">Enregistré.</p>}
        {msg.erreur && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">{msg.erreur}</p>}
        <p className="text-sm text-muted">
          Chaque nouvelle personne reçoit un code « préfixe + numéro ». Changer un préfixe ne modifie pas les codes déjà attribués.
        </p>
        {functions?.map((f) => (
          <form key={f.id} action={saveFunction.bind(null, f.id)} className="card space-y-3">
            <FunctionFields label={f.label} prefix={f.prefix} role={f.role} />
            <p className="text-sm text-muted">Prochain code : <b className="font-mono">{f.prefix}-{String(f.next_number).padStart(2, "0")}</b></p>
            <SubmitButton className="btn-secondary w-full">Enregistrer</SubmitButton>
          </form>
        ))}
        <form action={addFunction} className="card space-y-3 border-2 border-dashed border-brand-100">
          <h2 className="font-bold">Ajouter une fonction</h2>
          <FunctionFields />
          <SubmitButton className="btn-primary w-full">Ajouter</SubmitButton>
        </form>
      </main>
    </>
  );
}
