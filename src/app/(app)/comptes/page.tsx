import { ComingSoon, PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Comptes" />
      <main className="mx-auto max-w-2xl p-4">
        <ComingSoon step={6} what="Paiements, impayés, frais par personne et synthèse mensuelle" />
      </main>
    </>
  );
}
