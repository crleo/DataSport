export default function AppLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Chargement">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-1.5">
          <div className="h-5 w-40 rounded-lg bg-secondary" />
          <div className="h-3 w-56 rounded-lg bg-secondary/70" />
        </div>
        <div className="h-8 w-24 rounded-xl bg-secondary" />
      </div>

      <div className="matte-card rounded-2xl border border-border p-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="mx-auto h-24 w-24 rounded-full bg-secondary" />
          <div className="mx-auto h-24 w-24 rounded-full bg-secondary" />
          <div className="mx-auto h-24 w-24 rounded-full bg-secondary" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-36 rounded-2xl border border-border bg-card" />
        <div className="h-36 rounded-2xl border border-border bg-card" />
      </div>
    </div>
  );
}
