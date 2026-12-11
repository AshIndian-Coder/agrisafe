/**
 * Polygon wallet linking.
 *
 * A participant publishes the public address of their Polygon wallet. That
 * address becomes the on-chain counterparty for every custody event they are
 * part of, so the chain record names a real participant instead of the
 * relayer that wrote the transaction.
 *
 * Private keys are never requested, never sent, and never stored.
 */
import { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '../../core/api';
import { Icon } from '../../components/icons';
import {
  PageHeader,
  Button,
  Card,
  Field,
  Note,
  Spinner,
  ErrorBanner,
  DataRow,
} from '../../components/common/UI';

interface WalletState {
  walletAddress?: string;
  network: string;
  blockchainEnabled: boolean;
  counterpartyMode: 'WALLET' | 'RELAYER_FALLBACK';
}

const ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

export function WalletPage() {
  const [state, setState] = useState<WalletState | null>(null);
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<WalletState>('/users/wallet');
      setState(data);
      setAddress(data.walletAddress ?? '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your wallet');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const trimmed = address.trim();
  const malformed = trimmed.length > 0 && !ADDRESS_PATTERN.test(trimmed);
  const linked = state?.counterpartyMode === 'WALLET';
  const dirty = trimmed.toLowerCase() !== (state?.walletAddress ?? '').toLowerCase();

  const handleLink = async () => {
    if (!ADDRESS_PATTERN.test(trimmed)) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const data = await api.put<WalletState>('/users/wallet', {
        body: { walletAddress: trimmed },
      });
      setState(data);
      setAddress(data.walletAddress ?? '');
      setNotice('Wallet linked.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not link the wallet');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlink = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const data = await api.delete<WalletState>('/users/wallet');
      setState(data);
      setAddress('');
      setNotice('Wallet removed. Events will use the relayer address.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove the wallet');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <PageHeader
        title="Wallet"
        subtitle="Link a public Polygon address to name your account in on-chain records."
      />

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <Spinner text="Loading your wallet…" />
      ) : (
        <>
          <Card className="card-pad">
            <div className="card-title">
              <Icon name="blocks" size={16} /> Chain identity
            </div>

            {state && (
              <div className="stack" style={{ gap: 2 }}>
                <DataRow label="Network" value={state.network} />
                <DataRow
                  label="Anchoring"
                  value={
                    state.blockchainEnabled ? (
                      <span className="pill pill-ok">Active</span>
                    ) : (
                      <span className="pill">Off</span>
                    )
                  }
                />
                <DataRow
                  label="Counterparty"
                  value={
                    linked ? (
                      <span className="pill pill-ok">Your wallet</span>
                    ) : (
                      <span className="pill pill-warn">Relayer fallback</span>
                    )
                  }
                />
                <DataRow
                  label="Address"
                  value={state.walletAddress ? <span className="hint-mono">{state.walletAddress}</span> : 'Not linked'}
                  mono
                />
              </div>
            )}
          </Card>

          <Card className="card-pad">
            <div className="card-title">
              <Icon name="link" size={16} /> {linked ? 'Change address' : 'Link an address'}
            </div>

            <Field
              label="Polygon wallet address"
              required
              hint={
                malformed
                  ? 'Use 0x followed by 40 hex characters.'
                  : 'Public address only. Never enter a private key or seed phrase.'
              }
            >
              <input
                className="input input-mono"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed"
                spellCheck={false}
                autoComplete="off"
                inputMode="text"
                aria-invalid={malformed}
              />
            </Field>

            <div className="flex-row" style={{ marginTop: 14 }}>
              <Button
                onClick={handleLink}
                loading={saving}
                disabled={malformed || !dirty}
                icon="check"
              >
                {linked ? 'Update address' : 'Link wallet'}
              </Button>
              {linked && (
                <Button variant="ghost" onClick={handleUnlink} loading={saving} icon="logout">
                  Remove
                </Button>
              )}
            </div>

            {notice && (
              <div className="hint" style={{ marginTop: 12, color: 'var(--color-forest)' }}>
                {notice}
              </div>
            )}
          </Card>

          <Note tone="info">
            Each custody event stores a SHA-256 fingerprint of the batch data. With a wallet linked, that
            fingerprint is written against your address on Polygon Amoy.
          </Note>
        </>
      )}
    </div>
  );
}
