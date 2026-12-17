/**
 * Government oversight — fraud flags raised by the system and their resolution.
 */
import { useState, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, Stat, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { Icon } from '../../components/icons';
import type { Flag, PagedResponse } from '../../types';

export function GovernmentDashboard() {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolveFlagId, setResolveFlagId] = useState<string | null>(null);
  const [resolveText, setResolveText] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [resolving, setResolving] = useState(false);

  const fetchFlags = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<PagedResponse<Flag>>('/government/flags', { query: { page: '0', size: '50' } });
      setFlags(data.content || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load flags');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFlags();
  }, []);

  const startResolve = (flagId: string) => {
    setResolveFlagId(flagId);
    setError(null);
    setShowPin(true);
  };

  const handlePinConfirm = async () => {
    if (!resolveFlagId || !resolveText.trim()) return;
    setResolving(true);
    try {
      await api.post(`/government/flags/${resolveFlagId}/resolve`, {
        query: { resolution: resolveText.trim() },
      });
      setShowPin(false);
      setResolveText('');
      setResolveFlagId(null);
      void fetchFlags();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Resolution failed');
    } finally {
      setResolving(false);
    }
  };

  const critical = flags.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH').length;

  return (
    <div>
      <PageHeader title="Government oversight" subtitle="Fraud flags raised across the chain, and the investigations behind them." />

      <div className="stat-grid">
        <Stat label="Open flags" value={flags.filter((f) => f.status === 'OPEN').length} tone="danger" />
        <Stat label="Resolved" value={flags.filter((f) => f.status === 'RESOLVED').length} tone="success" />
        <Stat label="High severity" value={critical} tone="gold" />
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchFlags} />}
      {loading && <Spinner text="Loading flags…" />}

      {!loading && !error && flags.length === 0 && (
        <EmptyState title="No flags" description="No fraud flags have been raised. The chain is clean." icon="shield" />
      )}

      {flags.length > 0 && (
        <>
          <SectionHeader title={`Fraud flags (${flags.length})`} />
          <div className="stack">
            {flags.map((flag, i) => (
              <Reveal key={flag.id} delay={Math.min(i, 8) * 50}>
                <div className="card card-pad">
                  <div className="flex-between" style={{ marginBottom: 8 }}>
                    <div className="row-main">
                      <div className="row-id" style={{ fontFamily: 'inherit', fontSize: 15 }}>
                        Flag #{flag.flagId ?? flag.id}
                        {flag.flagType && <span className="hint-mono" style={{ marginLeft: 8 }}>{flag.flagType}</span>}
                      </div>
                      {flag.description && <div className="row-sub">{flag.description}</div>}
                      <div className="row-sub">
                        {flag.entityType && <span>{flag.entityType}:{flag.entityId} · </span>}
                        {flag.createdAt ? new Date(flag.createdAt).toLocaleString('en-IN') : '—'}
                      </div>
                    </div>
                    <div className="row-side">
                      {flag.severity && <StatusBadge status={flag.severity} />}
                      <StatusBadge status={flag.status} />
                    </div>
                  </div>

                  {flag.status === 'OPEN' && (
                    <div>
                      <input
                        className="input"
                        value={resolveFlagId === (flag.flagId ?? String(flag.id)) ? resolveText : ''}
                        onChange={(e) => {
                          setResolveFlagId(flag.flagId ?? String(flag.id));
                          setResolveText(e.target.value);
                        }}
                        placeholder="Resolution notes — what was the outcome?"
                        style={{ marginBottom: 8 }}
                      />
                      <Button
                        size="sm"
                        onClick={() => startResolve(flag.flagId ?? String(flag.id))}
                        disabled={!resolveText.trim() || resolveFlagId !== (flag.flagId ?? String(flag.id))}
                        icon="check"
                      >
                        Resolve · PIN
                      </Button>
                    </div>
                  )}

                  {flag.resolution && (
                    <div className="note note-ok" style={{ marginTop: 10, marginBottom: 0 }}>
                      <Icon name="checkCircle" size={15} />
                      <div>Resolution: {flag.resolution}</div>
                    </div>
                  )}
                </div>
              </Reveal>
            ))}
          </div>
        </>
      )}

      <PinConfirm
        open={showPin}
        title="Resolve flag"
        subtitle={`Resolve flag #${resolveFlagId} with notes: "${resolveText.trim()}". This is a permanent administrative action.`}
        onConfirm={handlePinConfirm}
        onCancel={() => setShowPin(false)}
        loading={resolving}
        error={error}
      />
    </div>
  );
}
