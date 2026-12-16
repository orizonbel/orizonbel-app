import { ComingSoon, PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";

export default async function Page() {
  await getProfile();
  return (
    <>
      <PageHeader title="Fiches chantier" />
      <main className="mx-auto max-w-2xl p-4">
        <ComingSoon step={4} what="Fiche chantier détaillée, matériel à cocher, PDF et lecture hors connexion" />
      </main>
    </>
  );
}
