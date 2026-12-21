import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Avatar } from "@/components/Avatar";
import { PageHeader } from "@/components/PageHeader";
import { PushToggle } from "@/components/PushToggle";
import { getProfile } from "@/lib/auth";
import { avatarUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/connexion/actions";

async function uploadPhoto(formData: FormData) {
  "use server";
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return;
  if (!file.type.startsWith("image/") || file.size > 5_000_000) return;
  const profile = await getProfile();
  const supabase = await createClient();
  const path = `${profile.id}/photo-${Date.now()}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
  if (error) return;
  await supabase.from("profiles").update({ photo_path: path }).eq("id", profile.id);
  revalidatePath("/profil");
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ motdepasse?: string }> }) {
  const { motdepasse } = await searchParams;
  const profile = await getProfile();
  const supabase = await createClient();
  const [{ data: auth }, urls] = await Promise.all([
    supabase.auth.getClaims(),
    profile.photo_path ? avatarUrls(supabase, [profile.photo_path]) : Promise.resolve({} as Record<string, string>),
  ]);
  return (
    <>
      <PageHeader title="Mon profil" back={profile.role === "admin" ? "/plus" : undefined} />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        {motdepasse && <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-brand-700">Mot de passe changé.</p>}
        <section className="card flex items-center gap-4">
          <Avatar name={profile.full_name} url={profile.photo_path ? urls[profile.photo_path] : null} size={72} />
          <div className="min-w-0">
            <p className="text-xl font-bold">{profile.full_name}</p>
            <p className="text-muted">{profile.function?.label}</p>
            <p className="mt-2 inline-block rounded-lg bg-brand-900 px-3 py-1 font-mono text-lg font-bold tracking-widest text-white" aria-label="Code personnel">
              {profile.code}
            </p>
          </div>
        </section>
        <section className="card space-y-2">
          <p className="text-sm text-muted">E-mail de connexion</p>
          <p className="font-semibold">{String(auth?.claims?.email ?? "")}</p>
          <p className="pt-2 text-sm text-muted">
            Ton code personnel apparaît à côté de chacune de tes actions (tickets, statuts, modifications).
          </p>
        </section>
        <PushToggle />
        <form action={uploadPhoto} className="card space-y-3">
          <label htmlFor="photo" className="label">Changer ma photo</label>
          <input id="photo" name="photo" type="file" accept="image/*" capture="user" className="field py-2" />
          <SubmitButton className="btn-secondary w-full">Enregistrer la photo</SubmitButton>
        </form>
        <Link href="/nouveau-mot-de-passe" className="btn-secondary w-full">Changer mon mot de passe</Link>
        <form action={signOut}>
          <SubmitButton className="btn-danger w-full">Se déconnecter</SubmitButton>
        </form>
      </main>
    </>
  );
}
