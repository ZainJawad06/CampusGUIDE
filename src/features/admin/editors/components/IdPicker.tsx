import { useMemo, useState } from 'react';
import type { Location } from '../../../../data/types';

export interface IdPickerProps {
  label: string;
  locations: readonly Location[];
  value: string | readonly string[];
  onChange: (next: string | string[]) => void;
  multiple?: boolean;
  excludeId?: string;
  allowAll?: boolean;
  allowEmpty?: boolean;
}

function matchesLocation(loc: Location, queryLower: string): boolean {
  if (!queryLower) return true;
  if (loc.id.toLowerCase().includes(queryLower)) return true;
  for (const val of Object.values(loc.name)) {
    if (typeof val === 'string' && val.toLowerCase().includes(queryLower)) return true;
  }
  for (const arr of Object.values(loc.altNames ?? {})) {
    if (Array.isArray(arr) && arr.some((s) => s.toLowerCase().includes(queryLower))) return true;
  }
  return false;
}

export function IdPicker({
  label,
  locations,
  value,
  onChange,
  multiple = false,
  excludeId,
  allowAll = false,
  allowEmpty = false,
}: IdPickerProps) {
  const [search, setSearch] = useState('');

  const available = useMemo(
    () =>
      locations.filter(
        (loc) =>
          !loc.deleted && loc.id !== excludeId && matchesLocation(loc, search.trim().toLowerCase()),
      ),
    [locations, excludeId, search],
  );

  const selectedIds = multiple
    ? (value as readonly string[])
    : typeof value === 'string' && value
      ? [value]
      : [];

  const nameById = useMemo(() => new Map(locations.map((l) => [l.id, l.name.en])), [locations]);

  const addOrSelect = (id: string) => {
    if (multiple) {
      if (!selectedIds.includes(id)) {
        onChange([...selectedIds, id]);
      }
    } else {
      onChange(id);
    }
  };

  const remove = (id: string) => {
    if (multiple) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange('');
    }
  };

  const move = (idx: number, delta: -1 | 1) => {
    if (!multiple) return;
    const target = idx + delta;
    if (target < 0 || target >= selectedIds.length) return;
    const copy = [...selectedIds];
    const curr = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = curr;
    onChange(copy);
  };

  return (
    <div className="space-y-2 rounded-md border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text">{label}</span>
        {!multiple && allowAll && (
          <button
            type="button"
            onClick={() => onChange('all')}
            className={`rounded px-2 py-1 text-xs font-medium ${
              value === 'all'
                ? 'bg-primary text-white'
                : 'border border-border bg-surface-muted text-text'
            }`}
          >
            All Campus (all)
          </button>
        )}
        {!multiple && allowEmpty && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="rounded border border-border px-2 py-1 text-xs text-text-muted hover:bg-surface-muted"
          >
            Clear
          </button>
        )}
      </div>

      {selectedIds.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {selectedIds.map((id, idx) => (
            <li
              key={id}
              className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs font-medium text-primary"
            >
              <span>
                <code>{id}</code>
                {id === 'all'
                  ? ' (All campus)'
                  : nameById.has(id)
                    ? ` · ${nameById.get(id)}`
                    : ' (missing)'}
              </span>
              {multiple && (
                <>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    className="px-0.5 text-text-muted disabled:opacity-30"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={idx === selectedIds.length - 1}
                    onClick={() => move(idx, 1)}
                    className="px-0.5 text-text-muted disabled:opacity-30"
                  >
                    →
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => remove(id)}
                className="ml-1 font-bold text-danger"
                aria-label={`Remove ${id}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter locations by ID or name in any language..."
        className="w-full rounded border border-border px-3 py-1.5 text-xs text-text"
      />

      <div className="max-h-36 overflow-y-auto rounded border border-border bg-surface-muted p-1.5">
        {available.length === 0 ? (
          <p className="p-1 text-xs text-text-muted">No matching locations.</p>
        ) : (
          <ul className="space-y-1">
            {available.slice(0, 25).map((loc) => {
              const isPicked = selectedIds.includes(loc.id);
              return (
                <li key={loc.id}>
                  <button
                    type="button"
                    onClick={() => addOrSelect(loc.id)}
                    className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs ${
                      isPicked ? 'bg-blue-100 font-semibold text-primary' : 'hover:bg-surface'
                    }`}
                  >
                    <span>
                      <code>{loc.id}</code> — {loc.name.en}
                    </span>
                    <span className="text-[11px] text-text-muted">
                      {isPicked ? 'Selected' : 'Pick'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
