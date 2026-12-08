export interface AdminPlaceholderPageProps {
  title: string;
  promptNumber?: number;
}

export function AdminPlaceholderPage({ title, promptNumber = 3 }: AdminPlaceholderPageProps) {
  return (
    <section aria-labelledby="admin-placeholder-title" className="space-y-3">
      <h1 id="admin-placeholder-title" className="text-xl font-bold text-text">
        {title}
      </h1>
      <p className="rounded-md border border-border bg-surface-muted p-4 text-sm text-text-muted">
        Coming in prompt {promptNumber}
      </p>
    </section>
  );
}
