import { useState } from 'react';

export interface ListFieldProps {
  label: string;
  items: readonly string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  fontClass?: string;
}

export function ListField({
  label,
  items,
  onChange,
  placeholder = 'Add item...',
  fontClass = '',
}: ListFieldProps) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft('');
  };

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const current = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = current;
    onChange(copy);
  };

  const remove = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2 rounded-md border border-border bg-surface p-3">
      <div className="text-xs font-semibold text-text">{label}</div>

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          className={`flex-1 rounded border border-border px-3 py-1.5 text-sm text-text ${fontClass}`}
        />
        <button
          type="button"
          onClick={handleAdd}
          className="min-h-[36px] rounded border border-border bg-surface-muted px-3 py-1 text-xs font-semibold hover:bg-surface"
        >
          Add
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-text-muted">No entries.</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item, idx) => (
            <li
              key={`${idx}-${item}`}
              className="flex items-center justify-between gap-2 rounded bg-surface-muted px-2.5 py-1.5 text-sm"
            >
              <span className={`flex-1 break-all ${fontClass}`}>{item}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  aria-label={`Move ${item} up`}
                  className="rounded border border-border px-1.5 py-0.5 text-xs disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => move(idx, 1)}
                  aria-label={`Move ${item} down`}
                  className="rounded border border-border px-1.5 py-0.5 text-xs disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => remove(idx)}
                  aria-label={`Remove ${item}`}
                  className="rounded border border-danger/40 px-1.5 py-0.5 text-xs text-danger"
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
