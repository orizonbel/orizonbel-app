import { ComingSoon, PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";

export default async function Page() {
  await getProfile();
  return (
    <>
      <PageHeader title="Mes tickets" />
      <main className="mx-auto max-w-2xl p-4">
        <ComingSoon step={5} what="Dépôt de tickets de frais en quelques secondes" />
      </main>
    </>
  );
}
