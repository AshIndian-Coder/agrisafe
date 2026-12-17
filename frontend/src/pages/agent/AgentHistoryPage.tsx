/**
 * Collection history — lots already picked up by this agent.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { Lot, PagedResponse } from '../../types';

export function AgentHistoryPage() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<Lot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<PagedResponse<Lot>>('/agents/lots/available', { query: { page: '0', size: '50' } })
      .then((data) => setLots((data.content || []).filter((l) => l.status !== 'CREATED')))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load history'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Collection history" subtitle="Every lot you have taken custody of." back={() => navigate('/agent')} />

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading history…" />}
      {!loading && lots.length === 0 && (
        <EmptyState title="No history yet" description="Collections you complete will be listed here." icon="clock" />
      )}

      {!loading && lots.length > 0 && (
        <div className="stack">
          {lots.map((lot, i) => (
            <Reveal key={lot.lotId} delay={Math.min(i, 8) * 50}>
              <div className="row row-hover" onClick={() => navigate(`/agent/lots/${lot.lotId}`)}>
                <div className="row-main">
                  <div className="row-id">{lot.lotId}</div>
                  <div className="row-sub">
                    {lot.quantity} {lot.unit || 'units'}
                    {lot.acceptedAt ? ` · accepted ${new Date(lot.acceptedAt).toLocaleDateString('en-IN')}` : ''}
                  </div>
                </div>
                <div className="row-side">
                  <StatusBadge status={lot.status} />
                  <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
