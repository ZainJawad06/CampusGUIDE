import { useState } from 'react';
import type { TermMap } from '../../../../data/types';
import { getLanguageMeta, type LanguageCode } from '../../../../i18n/languages';
import { ListField } from './ListField';

export interface TermMapFieldProps {
  label: string;
  value: TermMap | undefined;
  onChange: (next: TermMap) => void;
  languages: readonly LanguageCode[];
}

type TermKey = LanguageCode | 'roman';

export function TermMapField({ label, value, onChange, languages }: TermMapFieldProps) {
  const keys: TermKey[] = [...languages, 'roman'];
  const [activeKey, setActiveKey] = useState<TermKey>('en');
  const currentKey = keys.includes(activeKey) ? activeKey : 'en';

  const currentItems = value?.[currentKey] ?? [];
  const fontClass =
    currentKey === 'roman' ? 'font-lang-en' : getLanguageMeta(currentKey).fontFamilyClass;

  const updateKey = (nextItems: string[]) => {
    const next: TermMap = { ...(value ?? {}) };
    if (nextItems.length === 0) {
      delete next[currentKey];
    } else {
      next[currentKey] = nextItems;
    }
    onChange(next);
  };

  return (
    <div className="space-y-2 rounded-md border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text">{label}</span>
        <div className="flex flex-wrap gap-1">
          {keys.map((k) => {
            const count = value?.[k]?.length ?? 0;
            const isSelected = currentKey === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setActiveKey(k)}
                className={`rounded px-2 py-1 text-xs font-medium ${
                  isSelected
                    ? 'bg-primary text-white'
                    : 'border border-border bg-surface-muted text-text'
                }`}
              >
                {k === 'roman' ? 'Romanised' : k.toUpperCase()} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <ListField
        label={
          currentKey === 'roman'
            ? 'Romanised variants (English letters)'
            : `${getLanguageMeta(currentKey).englishLabel} phrases/terms`
        }
        items={currentItems}
        onChange={updateKey}
        fontClass={fontClass}
        placeholder="Type phrase/synonym and press Add"
      />
    </div>
  );
}
