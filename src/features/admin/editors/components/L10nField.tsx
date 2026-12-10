import { useState } from 'react';
import type { L10n } from '../../../../data/types';
import { getLanguageMeta, type LanguageCode } from '../../../../i18n/languages';

export interface L10nFieldProps {
  label: string;
  value: Partial<L10n> | undefined;
  onChange: (next: L10n) => void;
  languages: readonly LanguageCode[];
  required?: boolean;
  multiline?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export function L10nField({
  label,
  value,
  onChange,
  languages,
  required = false,
  multiline = false,
  placeholder,
  maxLength,
}: L10nFieldProps) {
  const [activeLang, setActiveLang] = useState<LanguageCode>('en');
  const effectiveLang = languages.includes(activeLang) ? activeLang : 'en';
  const meta = getLanguageMeta(effectiveLang);

  const safeValue: Record<string, string> = {};
  for (const code of languages) {
    const v = value?.[code];
    if (typeof v === 'string') {
      safeValue[code] = v;
    }
  }

  const currentText = safeValue[effectiveLang] ?? '';
  const englishText = safeValue.en ?? '';

  const updateLang = (code: LanguageCode, nextVal: string) => {
    const updated: Record<string, string> = { ...safeValue };
    if (code === 'en') {
      updated.en = nextVal;
    } else if (nextVal.length === 0) {
      delete updated[code];
    } else {
      updated[code] = nextVal;
    }
    onChange({ en: updated.en ?? '', ...updated } as L10n);
  };

  return (
    <div className="space-y-2 rounded-[10px] border border-[var(--paper-edge)] bg-[var(--paper)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="pi-mono text-[12px] font-bold text-[var(--ink)]">
          {label} {required ? <span className="text-[var(--terracotta-ink)]">*</span> : null}
        </span>

        <div className="flex flex-wrap gap-1" role="tablist" aria-label={`${label} languages`}>
          {languages.map((code) => {
            const langMeta = getLanguageMeta(code);
            const val = (safeValue[code] ?? '').trim();
            const isMissing = val.length === 0;
            const isSelected = effectiveLang === code;
            return (
              <button
                key={code}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveLang(code)}
                className={`cursor-pointer rounded-[8px] px-2 py-1 pi-mono text-[11px] font-bold transition-colors ${
                  isSelected
                    ? 'border border-[var(--navy-700)] bg-[var(--navy-700)] text-[var(--paper-soft)]'
                    : 'border border-[var(--paper-edge)] bg-[var(--paper-soft)] text-[var(--ink)] hover:border-[var(--terracotta)]'
                }`}
              >
                {code.toUpperCase()} ({langMeta.englishLabel})
                {isMissing && (
                  <span
                    className={`ml-1 rounded px-1 text-[10px] ${
                      code === 'en' && required
                        ? 'bg-[var(--terracotta)]/15 text-[var(--terracotta-ink)]'
                        : isSelected
                          ? 'bg-white/20 text-[var(--paper-soft)]'
                          : 'bg-[var(--ochre)]/20 text-[var(--ochre-ink)]'
                    }`}
                  >
                    {code === 'en' && required ? 'required' : 'missing'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {multiline ? (
        <textarea
          rows={3}
          lang={effectiveLang}
          value={currentText}
          maxLength={maxLength}
          placeholder={placeholder ?? `${label} (${meta.englishLabel})`}
          onChange={(e) => updateLang(effectiveLang, e.target.value)}
          className={`w-full rounded-[8px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-2 text-sm text-[var(--ink)] ${meta.fontFamilyClass}`}
        />
      ) : (
        <input
          type="text"
          lang={effectiveLang}
          value={currentText}
          maxLength={maxLength}
          placeholder={placeholder ?? `${label} (${meta.englishLabel})`}
          onChange={(e) => updateLang(effectiveLang, e.target.value)}
          className={`w-full rounded-[8px] border border-[var(--paper-edge)] bg-[var(--paper-soft)] px-3 py-2 text-sm text-[var(--ink)] ${meta.fontFamilyClass}`}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pi-mono text-[11px] text-[var(--ink-muted)]">
        <span>
          {currentText.length}
          {maxLength ? ` / ${maxLength}` : ''} chars
        </span>
        {effectiveLang !== 'en' && englishText.trim().length > 0 && (
          <button
            type="button"
            onClick={() => updateLang(effectiveLang, englishText)}
            className="cursor-pointer border-none bg-transparent p-0 font-bold text-[var(--navy-700)] hover:underline"
          >
            Copy from English
          </button>
        )}
      </div>
    </div>
  );
}
