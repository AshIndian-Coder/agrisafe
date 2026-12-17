/**
 * All fraud flags across the chain.
 */
import { useState, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { Flag, PagedResponse } from '../../types';

export function GovernmentFlagsPage() {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<PagedResponse<Flag>>('/government/flags', { query: { page: '0', size: '100' } })
      .then((data) => setFlags(data.content || []))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load flags'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Fraud flags" subtitle={`${flags.length} flag${flags.length === 1 ? '' : 's'} raised by the system`} />

      <div className="stat-grid">
        <Stat label="Total flags" value={flags.length} />
        <Stat label="Open" value={flags.filter((f) => f.status === 'OPEN').length} tone="danger" />
        <Stat label="Critical" value={flags.filter((f) => f.severity === 'CRITICAL').length} tone="gold" />
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading flags…" />}
      {!loading && flags.length === 0 && (
        <EmptyState title="No flags" description="No fraud flags have been raised." icon="shield" />
      )}

      {flags.length > 0 && (
        <div className="stack">
          {flags.map((f, i) => (
            <Reveal key={f.id} delay={Math.min(i, 8) * 50}>
              <div className="card card-pad">
                <div className="flex-between">
                  <div className="row-main">
                    <div className="row-id" style={{ fontFamily: 'inherit', fontSize: 15 }}>
                      Flag #{f.id} <span className="hint-mono">{f.flagType || f.type}</span>
                    </div>
                    {f.description && <div className="row-sub">{f.description}</div>}
                    <div className="row-sub">
                      {f.entityType}:{f.entityId} · {f.createdAt ? new Date(f.createdAt).toLocaleString('en-IN') : '—'}
                    </div>
                  </div>
                  <div className="row-side">
                    {f.severity && <StatusBadge status={f.severity} />}
                    <StatusBadge status={f.status} />
                  </div>
                </div>

                {f.assignedInvestigator && (
                  <div className="row-sub" style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="user" size={14} />
                    Assigned to {f.assignedInvestigator}
                  </div>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
