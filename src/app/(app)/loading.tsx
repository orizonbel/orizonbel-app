/** Affiché immédiatement pendant le chargement d'une page : l'appui est pris en compte tout de suite. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Chargement" role="status">
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-16 max-w-3xl items-center gap-3 px-4">
          <span className="h-9 w-9 rounded-xl bg-brand-500" />
          <span className="h-5 w-40 animate-pulse rounded-md bg-line" />
        </div>
        <div className="h-0.5 w-full overflow-hidden bg-brand-50">
          <div className="h-full w-1/3 animate-[loadbar_1s_ease-in-out_infinite] bg-brand-500" />
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-3 p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card space-y-3">
            <span className="block h-4 w-24 animate-pulse rounded bg-line" />
            <span className="block h-6 w-3/4 animate-pulse rounded bg-line" />
            <span className="block h-4 w-1/2 animate-pulse rounded bg-line" />
          </div>
        ))}
      </main>
    </div>
  );
}
