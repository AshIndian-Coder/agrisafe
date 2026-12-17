/**
 * Admin participants desk: add a role player by gmail + role type, remove or
 * restore one. Removal deactivates the account (its records stay traceable).
 */
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { PageHeader, Button, Field, Spinner, ErrorBanner, EmptyState, Note } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { AdminUser } from '../../types';
import { ADMIN_ROLE_TYPES } from '../../types';

export function AdminUsersPage() {
  const me = useAuthStore((s) => s.userUuid);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState({
    email: '',
    name: '',
    userType: 'FARMER',
    pin: '123456',
    baseCenterId: '',
    territory: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await api.get<AdminUser[]>('/admin/users'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load participants');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      await api.post('/admin/users', { body: form });
      setForm({ email: '', name: '', userType: 'FARMER', pin: '123456', baseCenterId: '', territory: '' });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add the participant');
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (user: AdminUser) => {
    setBusy(user.uuid);
    setError(null);
    try {
      await api.post(`/admin/users/${user.uuid}/${user.active ? 'deactivate' : 'activate'}`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the participant');
    } finally {
      setBusy(null);
    }
  };

  const shown = users.filter((u) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return `${u.name ?? ''} ${u.email ?? ''} ${u.userType ?? ''}`.toLowerCase().includes(q);
  });

  return (
    <div>
      <PageHeader title="Participants" subtitle="Every role player in the network." />

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="section-title" style={{ marginBottom: 10 }}>
          Add a participant
        </div>
        <div className="grid-form">
          <Field label="Gmail" required>
            <input className="input" type="email" value={form.email}
              onChange={(e) => set('email', e.target.value)} placeholder="name@gmail.com" />
          </Field>
          <Field label="Name">
            <input className="input" value={form.name}
              onChange={(e) => set('name', e.target.value)} placeholder="Shown across the app" />
          </Field>
          <Field label="Role type" required>
            <select className="select" value={form.userType}
              onChange={(e) => set('userType', e.target.value)}>
              {ADMIN_ROLE_TYPES.map((r) => (
                <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </Field>
          <Field label="PIN" required hint="Exactly 6 digits.">
            <input className="input input-mono" inputMode="numeric" maxLength={6} value={form.pin}
              onChange={(e) => set('pin', e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Base centre" hint="Optional, e.g. NC-MH-005.">
            <input className="input input-mono" value={form.baseCenterId}
              onChange={(e) => set('baseCenterId', e.target.value)} placeholder="NC-MH-005" />
          </Field>
          <Field label="Territory" hint="Optional, e.g. Nashik relay.">
            <input className="input" value={form.territory}
              onChange={(e) => set('territory', e.target.value)} placeholder="Mumbai → Nashik corridor" />
          </Field>
        </div>
        {error && <ErrorBanner message={error} />}
        <Button onClick={() => void create()} loading={creating}
          disabled={!form.email.includes('@') || form.pin.length !== 6}
          fullWidth icon="plus" style={{ marginTop: 12 }}>
          Add participant
        </Button>
      </div>

      <Field label="Search">
        <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)}
          placeholder="Name, gmail or role type" />
      </Field>

      {loading && <Spinner text="Loading participants…" />}
      {!loading && shown.length === 0 && (
        <EmptyState title="No participants" description="Nobody matches this search." icon="user" />
      )}

      <div className="stack" style={{ marginTop: 12 }}>
        {shown.map((u, i) => (
          <Reveal key={u.uuid} delay={Math.min(i, 8) * 30}>
            <div className="row">
              <div className="row-main">
                <div className="row-id">
                  {u.name || u.email}
                  {u.uuid === me ? ' · you' : ''}
                </div>
                <div className="row-sub">
                  {u.email} · {(u.userType ?? 'role').replace(/_/g, ' ').toLowerCase()}
                  {u.baseCenterId ? ` · ${u.baseCenterId}` : ''}
                  {u.territory ? ` · ${u.territory}` : ''}
                </div>
              </div>
              <div className="row-side">
                <span className={`badge b-${u.active ? 'success' : 'danger'}`}>
                  {u.active ? 'ACTIVE' : 'REMOVED'}
                </span>
                {u.uuid !== me && (
                  <Button size="sm" variant={u.active ? 'ghost-danger' : 'secondary'}
                    icon={u.active ? 'x' : 'refresh'} loading={busy === u.uuid}
                    onClick={() => void toggle(u)}>
                    {u.active ? 'Remove' : 'Restore'}
                  </Button>
                )}
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      <Note tone="info">
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
          <Icon name="info" size={14} />
          Removing a participant deactivates their sign-in. Their past custody records stay intact.
        </span>
      </Note>
    </div>
  );
}
