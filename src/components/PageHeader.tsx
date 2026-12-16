import Link from "next/link";

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 bg-brand-500 pt-[env(safe-area-inset-top)] text-white">
      <div className="mx-auto flex min-h-14 max-w-2xl items-center gap-3 px-4">
        {back && (
          <Link href={back} className="-ml-2 flex min-h-12 min-w-12 items-center justify-center text-2xl" aria-label="Retour">
            ←
          </Link>
        )}
        <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
        {action}
      </div>
    </header>
  );
}

export function ComingSoon({ step, what }: { step: number; what: string }) {
  return (
    <div className="card text-center text-gray-600">
      <p className="text-4xl">🚧</p>
      <p className="mt-2 font-semibold">{what}</p>
      <p className="mt-1 text-sm">Arrive à l&apos;étape {step} de la construction.</p>
    </div>
  );
}
