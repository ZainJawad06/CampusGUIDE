import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createFirestoreAdminService } from '../../data/firestoreAdminService';
import type { AdminRecord } from '../../data/types';
import { useAdminContext } from './AdminContext';
import { RequirePlatformOwner } from './AdminGuards';

export function PlatformAdminsPage() {
  const { admin: currentAdmin } = useAdminContext();
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [uid, setUid] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [isPlatformOwner, setIsPlatformOwner] = useState(false);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    const list = await createFirestoreAdminService().listAllAdmins();
    setAdmins(list);
  }, []);

  useEffect(() => {
    let active = true;
    createFirestoreAdminService()
      .listAllAdmins()
      .then((list) => {
        if (active) {
          setAdmins(list);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load admins.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await createFirestoreAdminService().upsertAdminByOwner(
        {
          uid: uid.trim(),
          name: name.trim(),
          email: email.trim(),
          active: true,
          isPlatformOwner,
        },
        currentAdmin?.uid ?? 'owner',
      );
      setMessage(`Saved admin record for UID "${uid.trim()}".`);
      setUid('');
      setName('');
      setEmail('');
      setIsPlatformOwner(false);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save admin.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (record: AdminRecord) => {
    if (record.uid === currentAdmin?.uid) {
      setError('You cannot deactivate your own active Platform Owner account.');
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await createFirestoreAdminService().setAdminActive(record.uid, !record.active);
      setMessage(`${record.active ? 'Deactivated' : 'Activated'} ${record.email}.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <RequirePlatformOwner>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-text">Platform Admins</h1>
            <p className="text-sm text-text-muted">
              Two-step account creation: first create the user in Firebase Console → Authentication
              and copy their UID, then register that UID here.
            </p>
          </div>
          <Link to="/admin" className="text-sm font-medium text-primary hover:underline">
            ← Back to Dataset Picker
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-danger/40 bg-red-50 p-3 text-sm text-danger"
          >
            {error}
          </div>
        )}
        {message && (
          <div
            role="status"
            className="rounded-md border border-success/40 bg-green-50 p-3 text-sm text-success"
          >
            {message}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="text-base font-semibold text-text">Registered Admin Identities</h2>
            {loading ? (
              <p className="mt-3 text-sm text-text-muted">Loading...</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {admins.map((rec) => (
                  <li
                    key={rec.uid}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text">{rec.name}</span>
                        {rec.isPlatformOwner && (
                          <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-primary">
                            Owner
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${
                            rec.active ? 'bg-green-50 text-success' : 'bg-red-50 text-danger'
                          }`}
                        >
                          {rec.active ? 'active' : 'inactive'}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-text-muted">
                        {rec.email} · UID: <code>{rec.uid}</code>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={rec.uid === currentAdmin?.uid}
                      onClick={() => void handleToggleActive(rec)}
                      className="min-h-[36px] rounded border border-border px-3 py-1 text-xs font-medium hover:bg-surface-muted disabled:opacity-50"
                    >
                      {rec.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="text-base font-semibold text-text">Add Admin by UID</h2>
            <form onSubmit={handleAdd} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-text">Firebase Auth UID *</label>
                <input
                  type="text"
                  required
                  value={uid}
                  onChange={(e) => setUid(e.target.value)}
                  placeholder="Paste UID from Firebase Auth Console"
                  className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isPlatformOwner}
                  onChange={(e) => setIsPlatformOwner(e.target.checked)}
                />
                <span>Grant Platform Owner access</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Admin Record'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </RequirePlatformOwner>
  );
}
