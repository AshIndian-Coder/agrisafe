/**
 * Runtime switch between blockchain anchoring and database + email
 * verification. Takes effect immediately for new anchors.
 */
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, Spinner, ErrorBanner, Note, DataRow, Toggle } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { AdminSettings } from '../../types';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSettings(await api.get<AdminSettings>('/admin/settings'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setAnchoring = async (enabled: boolean) => {
    setSaving(true);
    setError(null);
    try {
      setSettings(await api.put<AdminSettings>('/admin/settings/blockchain', { body: { enabled } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change the setting');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner text="Loading settings…" />;

  return (
    <div>
      <PageHeader title="Settings" subtitle="How the app records and verifies custody." />
      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {settings && (
        <>
          <Reveal>
            <div className="card card-pad" style={{ marginBottom: 14 }}>
              <div className="card-title">
                <Icon name="blocks" size={16} /> Blockchain anchoring
              </div>
              <div className="hint" style={{ marginBottom: 12 }}>
                {settings.blockchainAnchoringEnabled
                  ? 'On: custody events are sent to the chain (when this server has chain wiring).'
                  : 'Off: records live in the database, verified by email OTP and the normal ownership handovers.'}
              </div>

              <div className="data-list" style={{ marginBottom: 12 }}>
                <DataRow label="Anchoring" value={settings.blockchainAnchoringEnabled ? 'On' : 'Off'} />
                <DataRow label="Chain wiring on this server" value={settings.chainWired ? 'Connected' : 'Not configured'} />
                <DataRow label="Network" value={settings.network || '—'} />
                <DataRow label="Email verification" value={settings.mailEnabled ? 'Enabled' : 'Disabled'} />
              </div>

              <div className="flex-between" style={{ gap: 12 }}>
                <span className="label" style={{ marginBottom: 0 }}>
                  Anchor custody events on-chain
                </span>
                <Toggle
                  checked={settings.blockchainAnchoringEnabled}
                  disabled={saving}
                  onChange={(next) => void setAnchoring(next)}
                  label="Anchor custody events on-chain"
                />
              </div>

              {!settings.chainWired && (
                <div className="hint" style={{ marginTop: 10 }}>
                  This server was started without chain credentials, so switching anchoring on
                  changes the policy but cannot produce a real on-chain transaction. Restart the
                  backend with the blockchain configuration to anchor for real.
                </div>
              )}
            </div>
          </Reveal>

          <Note tone="info">
            <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <Icon name="info" size={14} />
              Both modes keep the same custody trail. The switch only decides whether events are also
              written to the chain.
            </span>
          </Note>
        </>
      )}
    </div>
  );
}
