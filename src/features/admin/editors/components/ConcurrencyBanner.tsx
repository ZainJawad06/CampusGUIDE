export interface ConcurrencyBannerProps {
  message: string;
  onReload: () => void;
  onOverwrite?: () => void;
}

export function ConcurrencyBanner({ message, onReload, onOverwrite }: ConcurrencyBannerProps) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-md border border-danger/50 bg-red-50 p-3 text-sm text-danger"
    >
      <p className="font-semibold">{message}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onReload}
          className="rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text hover:bg-surface-muted"
        >
          Reload server copy
        </button>
        {onOverwrite && (
          <button
            type="button"
            onClick={onOverwrite}
            className="rounded bg-danger px-3 py-1.5 text-xs font-semibold text-white"
          >
            Overwrite server copy
          </button>
        )}
      </div>
    </div>
  );
}
