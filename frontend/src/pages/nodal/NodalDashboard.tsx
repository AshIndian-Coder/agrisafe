/**
 * Nodal centre dashboard — incoming lots and package preparation.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Stat, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { Lot, PagedResponse } from '../../types';

export function NodalDashboard() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<Lot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLots = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<PagedResponse<Lot>>('/agents/lots/available', { query: { page: '0', size: '20' } });
      setLots(data.content || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lots');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLots();
  }, []);

  return (
    <div>
      <PageHeader title="Nodal centre" subtitle="Lots at your centre, ready to be split into traceable packages." />

      <div className="stat-grid">
        <Stat label="Incoming" value={lots.length} />
        <Stat label="At centre" value={lots.filter((l) => l.status === 'AT_NODAL_CENTER').length} tone="gold" />
        <Stat label="Packaged" value={lots.filter((l) => l.status === 'PACKAGED').length} tone="success" />
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchLots} />}
      {loading && <Spinner text="Loading incoming lots…" />}

      {!loading && !error && lots.length === 0 && (
        <EmptyState title="No incoming lots" description="Nothing is waiting at the centre right now." icon="blocks" />
      )}

      {!loading && lots.length > 0 && (
        <>
          <SectionHeader title={`Incoming lots (${lots.length})`} />
          <div className="stack">
            {lots.map((lot, i) => (
              <Reveal key={lot.lotId} delay={Math.min(i, 8) * 50}>
                <div className="row row-hover" onClick={() => navigate(`/nodal/lots/${lot.lotId}`)}>
                  <div className="row-main">
                    <div className="row-id">{lot.lotId}</div>
                    <div className="row-sub">
                      {lot.quantity} {lot.unit || 'units'}
                      {lot.originAddress ? ` · ${lot.originAddress}` : ''}
                    </div>
                  </div>
                  <div className="row-side">
                    <StatusBadge status={lot.status} />
                    <Icon name="arrowRight" size={16} style={{ color: '#98a091' }} />
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
