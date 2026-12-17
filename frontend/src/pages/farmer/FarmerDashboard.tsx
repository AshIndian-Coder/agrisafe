/**
 * Farmer dashboard.
 * Own lots, lot counts and recent activity — nothing from downstream stages.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, Stat, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { formatDate, formatQuantity } from '../../core/format';
import type { Lot, PagedResponse } from '../../types';

export function FarmerDashboard() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<Lot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLots = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<PagedResponse<Lot>>('/farmer/lots', { query: { page: '0', size: '20' } });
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

  const inChain = lots.filter((l) => l.status !== 'CREATED').length;
  const recalled = lots.filter((l) => l.recalled).length;

  return (
    <div>
      <PageHeader title="Overview" subtitle="Your lots and their current status." />

      <div className="stat-grid">
        <Stat label="Total lots" value={lots.length} />
        <Stat label="Awaiting pickup" value={lots.filter((l) => l.status === 'CREATED').length} tone="gold" />
        <Stat label="In the chain" value={inChain} tone="success" />
        <Stat label="Recalled" value={recalled} tone="danger" />
      </div>

      <div className="flex-row" style={{ marginBottom: 18 }}>
        <Button onClick={() => navigate('/farmer/lots/new')} icon="plus">
          Create lot
        </Button>
        <Button variant="secondary" onClick={() => navigate('/farmer/lots')} icon="box">
          View all lots
        </Button>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchLots} />}
      {loading && <Spinner text="Loading your lots…" />}

      {!loading && !error && lots.length === 0 && (
        <EmptyState
          title="No lots yet"
          description="Register a lot to start its traceability record."
          icon="sprout"
          action={
            <Button onClick={() => navigate('/farmer/lots/new')} icon="plus">
              Create a lot
            </Button>
          }
        />
      )}

      {!loading && lots.length > 0 && (
        <>
          <SectionHeader title="Recent lots" action={<span className="section-note">{lots.length} total</span>} />

          <div className="stack">
            {lots.slice(0, 5).map((lot, i) => (
              <Reveal key={lot.lotId} delay={i * 60}>
                <div className="row row-hover" onClick={() => navigate(`/farmer/lots/${lot.lotId}`)}>
                  <div className="row-main">
                    <div className="row-id">{lot.lotId}</div>
                    <div className="row-sub">
                      {formatQuantity(lot.quantity, lot.unit)}
                      {lot.createdAt ? ` · ${formatDate(lot.createdAt)}` : ''}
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
        </>
      )}
    </div>
  );
}
