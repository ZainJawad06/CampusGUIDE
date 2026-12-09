import type { LocationDocument } from '../../../../data/types';
import type { LanguageCode } from '../../../../i18n/languages';
import { L10nField } from './L10nField';

export interface DocumentsEditorProps {
  documents: readonly LocationDocument[];
  languages: readonly LanguageCode[];
  onChange: (next: LocationDocument[]) => void;
}

export function DocumentsEditor({ documents, languages, onChange }: DocumentsEditorProps) {
  const addDoc = () => {
    onChange([...documents, { label: { en: '' } }]);
  };

  const update = (idx: number, patch: Partial<LocationDocument>) => {
    onChange(documents.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const remove = (idx: number) => {
    onChange(documents.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3 rounded-md border border-border bg-surface-muted p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-text">
          Documents to Carry ({documents.length})
        </span>
        <button
          type="button"
          onClick={addDoc}
          className="rounded border border-primary/40 bg-surface px-2.5 py-1 text-xs font-semibold text-primary hover:bg-blue-50"
        >
          + Add Document
        </button>
      </div>

      {documents.length === 0 ? (
        <p className="text-xs text-text-muted">No documents listed.</p>
      ) : (
        <div className="space-y-3">
          {documents.map((item, idx) => (
            <div key={idx} className="space-y-2 rounded border border-border bg-surface p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-text-muted">Document #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => remove(idx)}
                  className="text-xs font-medium text-danger hover:underline"
                >
                  Remove
                </button>
              </div>
              <L10nField
                label="Document Name"
                value={item.label}
                languages={languages}
                required
                onChange={(label) => update(idx, { label })}
              />
              <L10nField
                label="Optional Note"
                value={item.note}
                languages={languages}
                onChange={(note) => {
                  const hasAny = Object.values(note).some((v) => typeof v === 'string' && v.trim());
                  update(idx, { note: hasAny ? note : undefined });
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
