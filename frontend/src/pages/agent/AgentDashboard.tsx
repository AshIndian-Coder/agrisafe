/**
 * Collection agent dashboard — lots waiting to be picked up.
 * Downstream manufacturing and distribution details are intentionally hidden.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Stat, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { Lot, PagedResponse } from '../../types';

export function AgentDashboard() {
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
      <PageHeader title="Collection desk" subtitle="Lots assigned to you for pickup, and the QR you will hand over." />

      <div className="stat-grid">
        <Stat label="Assigned" value={lots.length} />
        <Stat label="Ready to collect" value={lots.filter((l) => l.status === 'CREATED').length} tone="gold" />
        <Stat label="Collected" value={lots.filter((l) => l.status !== 'CREATED').length} tone="success" />
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchLots} />}
      {loading && <Spinner text="Loading assigned lots…" />}

      {!loading && !error && lots.length === 0 && (
        <EmptyState title="No lots assigned" description="No lots are currently assigned for collection. New assignments appear here automatically." icon="truck" />
      )}

      {!loading && lots.length > 0 && (
        <>
          <SectionHeader title={`Available lots (${lots.length})`} />
          <div className="stack">
            {lots.map((lot, i) => (
              <Reveal key={lot.lotId} delay={Math.min(i, 8) * 50}>
                <div className="row row-hover" onClick={() => navigate(`/agent/lots/${lot.lotId}`)}>
                  <div className="row-main">
                    <div className="row-id">{lot.lotId}</div>
                    <div className="row-sub">
                      {lot.quantity} {lot.unit || 'units'}
                      {lot.createdAt ? ` · ${new Date(lot.createdAt).toLocaleDateString('en-IN')}` : ''}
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
