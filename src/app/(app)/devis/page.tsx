import { ComingSoon, PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Devis" />
      <main className="mx-auto max-w-2xl p-4">
        <ComingSoon step={4} what="Création des devis, PDF client et transformation en intervention" />
      </main>
    </>
  );
}
