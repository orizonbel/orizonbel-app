import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NewUserForm } from "./NewUserForm";

export default async function NewUserPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: functions } = await supabase.from("functions").select("id, label, prefix, role").order("created_at");
  return (
    <>
      <PageHeader title="Nouvelle personne" back="/plus/utilisateurs" />
      <main className="mx-auto max-w-2xl p-4">
        <NewUserForm functions={functions ?? []} />
      </main>
    </>
  );
}
