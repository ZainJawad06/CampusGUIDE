import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { createFirestoreAdminService } from '../../data/firestoreAdminService';
import type { DatasetMember, DatasetMemberRole } from '../../data/types';
import { useAdminContext } from './AdminContext';
import { RequireDatasetRole } from './AdminGuards';

export function MembersPage() {
  const { datasetId = '' } = useParams<{ datasetId: string }>();
  const { admin, isPlatformOwner } = useAdminContext();
  const [members, setMembers] = useState<DatasetMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [uid, setUid] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<DatasetMemberRole>('editor');
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    const list = await createFirestoreAdminService().listDatasetMembers(datasetId);
    setMembers(list);
  }, [datasetId]);

  useEffect(() => {
    let active = true;
    createFirestoreAdminService()
      .listDatasetMembers(datasetId)
      .then((list) => {
        if (active) {
          setMembers(list);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load members.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [datasetId]);

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!isPlatformOwner && role !== 'editor') {
      setError('Supervisors can only add Editors. Only the Platform Owner can add Supervisors.');
      return;
    }

    setSaving(true);
    try {
      await createFirestoreAdminService().addDatasetMember(
        datasetId,
        {
          uid: uid.trim(),
          name: name.trim(),
          email: email.trim(),
          role: isPlatformOwner ? role : 'editor',
          active: true,
        },
        admin?.uid ?? 'supervisor',
        isPlatformOwner,
      );
      setMessage(`Added ${email.trim()} as ${isPlatformOwner ? role : 'editor'} on ${datasetId}.`);
      setUid('');
      setName('');
      setEmail('');
      setRole('editor');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save member.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (member: DatasetMember) => {
    if (member.uid === admin?.uid) {
      setError('You cannot deactivate your own membership.');
      return;
    }
    if (!isPlatformOwner && member.role === 'supervisor') {
      setError('Only the Platform Owner can modify Supervisors.');
      return;
    }

    setError(null);
    setMessage(null);
    try {
      await createFirestoreAdminService().setMemberActive(datasetId, member.uid, !member.active);
      setMessage(`${member.active ? 'Deactivated' : 'Activated'} ${member.email}.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update member status.');
    }
  };

  return (
    <RequireDatasetRole min="supervisor">
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-text">Dataset Members — {datasetId}</h1>
          <p className="mt-1 text-sm text-text-muted">
            Two-step process: 1) Create the staff user in Firebase Console → Authentication
            (Email/Password) and copy their UID. 2) Add their UID below to grant dataset access.
          </p>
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
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-text">Current Members</h2>
            {loading ? (
              <p className="text-sm text-text-muted">Loading members...</p>
            ) : members.length === 0 ? (
              <p className="rounded border border-border p-3 text-sm text-text-muted">
                No members assigned to this dataset yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {members.map((m) => {
                  const canModify =
                    m.uid !== admin?.uid && (isPlatformOwner || m.role === 'editor');
                  return (
                    <li
                      key={m.uid}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-text">{m.name}</span>
                          <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-primary">
                            {m.role}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-xs ${
                              m.active ? 'bg-green-50 text-success' : 'bg-red-50 text-danger'
                            }`}
                          >
                            {m.active ? 'active' : 'inactive'}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-text-muted">
                          {m.email} · UID: <code>{m.uid}</code>
                        </div>
                      </div>

                      {canModify && (
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(m)}
                          className="min-h-[36px] rounded border border-border px-3 py-1 text-xs font-medium hover:bg-surface-muted"
                        >
                          {m.active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-md border border-border bg-surface-muted p-4">
            <h2 className="text-base font-semibold text-text">Add Member by UID</h2>
            <form onSubmit={handleAddMember} className="mt-3 space-y-3">
              <div>
                <label className="block text-xs font-medium text-text">Firebase Auth UID *</label>
                <input
                  type="text"
                  required
                  value={uid}
                  onChange={(e) => setUid(e.target.value)}
                  placeholder="Paste UID from Firebase Auth Console"
                  className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text">Role</label>
                <select
                  value={isPlatformOwner ? role : 'editor'}
                  disabled={!isPlatformOwner}
                  onChange={(e) => setRole(e.target.value as DatasetMemberRole)}
                  className="mt-1 w-full rounded border border-border bg-surface px-2 py-2 text-sm disabled:opacity-70"
                >
                  <option value="editor">editor</option>
                  {isPlatformOwner && <option value="supervisor">supervisor</option>}
                </select>
                {!isPlatformOwner && (
                  <p className="mt-1 text-xs text-text-muted">
                    Supervisors can manage Editors only. Contact the Platform Owner to assign
                    Supervisors.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
              >
                {saving ? 'Adding...' : 'Add / Update Member'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </RequireDatasetRole>
  );
}
