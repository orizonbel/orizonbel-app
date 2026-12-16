import { ComingSoon, PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Clients" />
      <main className="mx-auto max-w-2xl p-4">
        <ComingSoon step={8} what="Fiches clients, historique, prospects et recherche" />
      </main>
    </>
  );
}
