/**
 * Farmer lot list.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, ErrorBanner, Button, SkeletonList } from '../../components/common/UI';
import { Icon } from '../../components/icons';
import { formatDate, formatQuantity } from '../../core/format';
import type { Lot, PagedResponse } from '../../types';

export function FarmerLotsPage() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<Lot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLots = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<PagedResponse<Lot>>('/farmer/lots', { query: { page: '0', size: '50' } });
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
      <PageHeader
        title="Lots"
        subtitle={`${lots.length} registered`}
        back={() => navigate('/farmer')}
        action={
          <Button size="sm" onClick={() => navigate('/farmer/lots/new')} icon="plus">
            New lot
          </Button>
        }
      />

      {error && <ErrorBanner message={error} onRetry={fetchLots} />}
      {loading && <SkeletonList rows={4} />}

      {!loading && !error && lots.length === 0 && (
        <EmptyState
          title="No lots yet"
          description="Lots you register appear here."
          icon="box"
          action={
            <Button onClick={() => navigate('/farmer/lots/new')} icon="plus">
              Create a lot
            </Button>
          }
        />
      )}

      {!loading && lots.length > 0 && (
        <div className="stack">
          {lots.map((lot) => (
            <button key={lot.lotId} type="button" className="row row-hover" onClick={() => navigate(`/farmer/lots/${lot.lotId}`)}>
              <div className="row-main">
                <div className="row-id">{lot.lotId}</div>
                <div className="row-sub">
                  {formatQuantity(lot.quantity, lot.unit)}
                  {lot.originAddress ? ` · ${lot.originAddress}` : ''}
                </div>
                <div className="row-sub">Registered {formatDate(lot.createdAt)}</div>
              </div>
              <div className="row-side">
                {lot.recalled && <StatusBadge status="RECALLED" />}
                <StatusBadge status={lot.status} />
                <Icon name="arrowRight" size={16} style={{ color: 'var(--color-muted)' }} />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
