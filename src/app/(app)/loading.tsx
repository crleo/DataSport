export default function AppLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Chargement">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-1.5">
          <div className="h-5 w-36 rounded-md bg-secondary" />
          <div className="h-3 w-56 rounded-md bg-secondary/70" />
        </div>
        <div className="h-8 w-24 rounded-lg bg-secondary" />
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="mx-auto h-20 w-20 rounded-full bg-secondary" />
          <div className="mx-auto h-20 w-20 rounded-full bg-secondary" />
          <div className="mx-auto h-20 w-20 rounded-full bg-secondary" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-36 rounded-xl border border-border bg-card" />
        <div className="h-36 rounded-xl border border-border bg-card" />
      </div>
    </div>
  );
}
