import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { todayInBrussels } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { loadFormData } from "../data";
import { InterventionForm } from "../InterventionForm";

export default async function NewInterventionPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireAdmin();
  const { date } = await searchParams;
  const supabase = await createClient();
  const data = await loadFormData(supabase);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date! : todayInBrussels();
  return (
    <>
      <PageHeader title="Nouvelle intervention" back={`/planning?date=${d}`} />
      <main className="mx-auto max-w-2xl p-4">
        <InterventionForm initial={{ date: d, start: "08:00", end: "12:00", team: [] }} {...data} />
      </main>
    </>
  );
}
