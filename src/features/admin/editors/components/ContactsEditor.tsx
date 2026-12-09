import type { LocationContact } from '../../../../data/types';
import type { LanguageCode } from '../../../../i18n/languages';
import { L10nField } from './L10nField';

export interface ContactsEditorProps {
  contacts: readonly LocationContact[];
  languages: readonly LanguageCode[];
  onChange: (next: LocationContact[]) => void;
}

export function ContactsEditor({ contacts, languages, onChange }: ContactsEditorProps) {
  const addContact = () => {
    onChange([...contacts, { label: { en: '' }, phone: '' }]);
  };

  const update = (idx: number, patch: Partial<LocationContact>) => {
    onChange(contacts.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const remove = (idx: number) => {
    onChange(contacts.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3 rounded-md border border-border bg-surface-muted p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-text">Contacts ({contacts.length})</span>
        <button
          type="button"
          onClick={addContact}
          className="rounded border border-primary/40 bg-surface px-2.5 py-1 text-xs font-semibold text-primary hover:bg-blue-50"
        >
          + Add Contact
        </button>
      </div>

      {contacts.length === 0 ? (
        <p className="text-xs text-text-muted">No contacts added.</p>
      ) : (
        <div className="space-y-3">
          {contacts.map((contact, idx) => (
            <div key={idx} className="space-y-2 rounded border border-border bg-surface p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-text-muted">Contact #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => remove(idx)}
                  className="text-xs font-medium text-danger hover:underline"
                >
                  Remove
                </button>
              </div>
              <L10nField
                label="Contact Label"
                value={contact.label}
                languages={languages}
                required
                onChange={(label) => update(idx, { label })}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-text">Phone *</label>
                  <input
                    type="text"
                    value={contact.phone}
                    onChange={(e) => update(idx, { phone: e.target.value })}
                    placeholder="+91 00000 00000"
                    className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text">Email (optional)</label>
                  <input
                    type="email"
                    value={contact.email ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      update(idx, { email: val || undefined });
                    }}
                    className="mt-1 w-full rounded border border-border px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
