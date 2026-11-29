import { brand } from "@/config/brand";

/** Placeholder legal page. Replace the body with counsel-reviewed text before launch. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning-foreground">
        Draft placeholder. Replace this page with text reviewed by a lawyer before you launch {brand.name}.
      </p>
      <div className="mt-6 space-y-4 text-muted-foreground">{children}</div>
    </article>
  );
}
