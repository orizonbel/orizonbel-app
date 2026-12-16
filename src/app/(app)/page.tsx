import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";

export default async function Home() {
  const profile = await getProfile();
  redirect(profile.role === "admin" ? "/tableau-de-bord" : "/planning");
}
