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
    <div className="space-y-1.5 rounded-md border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text">
          {label} {required ? <span className="text-danger">*</span> : null}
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
                className={`rounded px-2 py-1 text-xs font-medium ${
                  isSelected
                    ? 'bg-primary text-white'
                    : 'border border-border bg-surface-muted text-text hover:bg-surface'
                }`}
              >
                {code.toUpperCase()} ({langMeta.englishLabel})
                {isMissing && (
                  <span
                    className={`ml-1 rounded px-1 text-[10px] ${
                      code === 'en' && required
                        ? 'bg-red-100 text-danger'
                        : isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-amber-100 text-warning'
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
          value={currentText}
          maxLength={maxLength}
          placeholder={placeholder ?? `${label} (${meta.englishLabel})`}
          onChange={(e) => updateLang(effectiveLang, e.target.value)}
          className={`w-full rounded border border-border px-3 py-2 text-sm text-text ${meta.fontFamilyClass}`}
        />
      ) : (
        <input
          type="text"
          value={currentText}
          maxLength={maxLength}
          placeholder={placeholder ?? `${label} (${meta.englishLabel})`}
          onChange={(e) => updateLang(effectiveLang, e.target.value)}
          className={`w-full rounded border border-border px-3 py-2 text-sm text-text ${meta.fontFamilyClass}`}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <span>
          {currentText.length}
          {maxLength ? ` / ${maxLength}` : ''} chars
        </span>
        {effectiveLang !== 'en' && englishText.trim().length > 0 && (
          <button
            type="button"
            onClick={() => updateLang(effectiveLang, englishText)}
            className="font-medium text-primary hover:underline"
          >
            Copy from English
          </button>
        )}
      </div>
    </div>
  );
}
