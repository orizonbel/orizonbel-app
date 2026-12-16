import { BottomNav } from "@/components/BottomNav";
import { getProfile } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  return (
    <div className="min-h-dvh pb-24">
      {children}
      <BottomNav role={profile.role} />
    </div>
  );
}
