/**
 * Account settings — available to every role player.
 * Update name, age and mobile number; change the security PIN.
 * Email and role are identity fields and stay read-only.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { useAuthStore, stageRole } from '../../core/auth-store';
import { PageHeader, Button, Field, Spinner, ErrorBanner, DataRow, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { UserProfile } from '../../types';

const ROLE_LABEL: Record<string, string> = {
  farmer: 'Farmer',
  agent: 'Collection agent',
  nodal: 'Nodal centre',
  testing: 'Quality testing',
  manufacturer: 'Manufacturer',
  distributor: 'Distributor',
  retailer: 'Retailer',
  government: 'Government',
  supplier: 'Supplier',
};

export function SettingsPage() {
  const navigate = useNavigate();
  const userType = useAuthStore((s) => s.userType);
  const updateUserName = useAuthStore((s) => s.updateUserName);
  const role = stageRole(userType);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [mobile, setMobile] = useState('');

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [changingPin, setChangingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSaved, setPinSaved] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const p = await api.get<UserProfile>('/users/profile');
      setProfile(p);
      setName(p.name ?? '');
      setAge(p.age != null ? String(p.age) : '');
      setMobile(p.mobileNumber ?? '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load your profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSaveProfile = async () => {
    if (!name.trim()) {
      setError('Name cannot be empty.');
      return;
    }
    const ageNum = age.trim() === '' ? null : parseInt(age, 10);
    if (age.trim() !== '' && (Number.isNaN(ageNum) || ageNum! < 1 || ageNum! > 120)) {
      setError('Age must be between 1 and 120.');
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await api.put<UserProfile>('/users/profile', {
        body: {
          name: name.trim(),
          age: ageNum,
          mobileNumber: mobile.trim() || null,
        },
      });
      setProfile(updated);
      updateUserName(updated.name);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePin = async () => {
    setPinError(null);
    setPinSaved(false);
    if (!/^\d{6}$/.test(currentPin)) {
      setPinError('Enter your current 6-digit PIN.');
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      setPinError('New PIN must be exactly 6 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('New PIN and confirmation do not match.');
      return;
    }
    if (newPin === currentPin) {
      setPinError('New PIN must be different from the current PIN.');
      return;
    }
    setChangingPin(true);
    try {
      await api.post('/users/change-pin', { body: { currentPin, newPin } });
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinSaved(true);
    } catch (err) {
      setPinError(err instanceof ApiError ? err.message : 'Could not change your PIN');
    } finally {
      setChangingPin(false);
    }
  };

  if (loading) return <Spinner text="Loading account settings…" />;

  return (
    <div>
      <PageHeader
        title="Account settings"
        subtitle="Your name, age and contact details — used across every trace you touch."
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <SectionHeader title="Profile" />
          <div className="data-list" style={{ marginBottom: 14 }}>
            <DataRow label="Role" value={ROLE_LABEL[role] ?? role} />
            <DataRow label="Email" value={profile?.email ?? '—'} mono />
            {profile?.walletAddress && <DataRow label="Wallet" value={profile.walletAddress} mono />}
          </div>

          <div className="grid-form">
            <Field label="Full name" required>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
              />
            </Field>
            <Field label="Age" hint="Between 1 and 120.">
              <input
                className="input"
                type="number"
                min="1"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 34"
              />
            </Field>
            <Field label="Mobile number">
              <input
                className="input"
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit mobile"
                autoComplete="tel"
              />
            </Field>
          </div>

          {saved && (
            <div className="note note-ok" style={{ marginTop: 12 }}>
              <Icon name="check" size={15} />
              <div>Profile saved.</div>
            </div>
          )}

          <Button
            onClick={() => void handleSaveProfile()}
            loading={saving}
            fullWidth
            size="lg"
            icon="check"
            style={{ marginTop: 14 }}
          >
            Save profile
          </Button>
        </div>
      </Reveal>

      <Reveal delay={80}>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <SectionHeader title="Security PIN" />
          <div className="hint" style={{ marginBottom: 12 }}>
            Your 6-digit PIN protects handovers. Changing it takes effect immediately.
          </div>

          <div className="grid-form">
            <Field label="Current PIN" required>
              <input
                className="input input-mono"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
                autoComplete="current-password"
              />
            </Field>
            <Field label="New PIN" required>
              <input
                className="input input-mono"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
                autoComplete="new-password"
              />
            </Field>
            <Field label="Confirm new PIN" required>
              <input
                className="input input-mono"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
                autoComplete="new-password"
              />
            </Field>
          </div>

          {pinError && (
            <div className="note note-danger" style={{ marginTop: 12 }}>
              <Icon name="alert" size={15} />
              <div>{pinError}</div>
            </div>
          )}
          {pinSaved && (
            <div className="note note-ok" style={{ marginTop: 12 }}>
              <Icon name="check" size={15} />
              <div>PIN changed successfully. Use it next time you sign in.</div>
            </div>
          )}

          <Button
            onClick={() => void handleChangePin()}
            loading={changingPin}
            disabled={!currentPin || !newPin || !confirmPin}
            fullWidth
            size="lg"
            icon="lock"
            style={{ marginTop: 14 }}
          >
            Change PIN
          </Button>
        </div>
      </Reveal>

      <Reveal delay={140}>
        <div className="card card-pad">
          <SectionHeader title="Blockchain wallet" />
          <div className="hint" style={{ marginBottom: 12 }}>
            Link your Polygon wallet so custody events anchor to your own address.
          </div>
          <Button variant="secondary" icon="blocks" onClick={() => navigate('/wallet')}>
            Open wallet settings
          </Button>
        </div>
      </Reveal>
    </div>
  );
}
