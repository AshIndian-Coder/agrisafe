/**
 * Manufacturing dashboard — production lots and the bundles built from them.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, Stat, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { ManufacturerLot } from '../../types';

export function ManufacturerDashboard() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<ManufacturerLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLots = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<ManufacturerLot[]>('/manufacturers/lots');
      setLots(data || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lots');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLots();
  }, []);

  const bundles = lots.reduce((sum, lot) => sum + (lot.bundles?.length ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Manufacturing"
        subtitle="Merge tested inputs into production lots, then crate them into bundles."
        action={
          <Button size="sm" onClick={() => navigate('/manufacturer/lots/new')} icon="plus">
            New lot
          </Button>
        }
      />

      <div className="stat-grid">
        <Stat label="Production lots" value={lots.length} />
        <Stat label="Bundles built" value={bundles} tone="gold" />
        <Stat label="Quarantined" value={lots.filter((l) => l.status === 'QUARANTINED').length} tone="danger" />
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchLots} />}
      {loading && <Spinner text="Loading manufacturing lots…" />}

      {!loading && !error && lots.length === 0 && (
        <EmptyState
          title="No manufacturing lots"
          description="Create a production lot from the packages your plant has received."
          icon="factory"
          action={
            <Button onClick={() => navigate('/manufacturer/lots/new')} icon="plus">
              Create production lot
            </Button>
          }
        />
      )}

      {!loading && lots.length > 0 && (
        <>
          <SectionHeader title="Production lots" action={<span className="section-note">{lots.length} total</span>} />
          <div className="stack">
            {lots.map((lot, i) => (
              <Reveal key={lot.manufacturerLotId} delay={Math.min(i, 8) * 50}>
                <div className="row row-hover" onClick={() => navigate(`/manufacturer/lots/${lot.manufacturerLotId}`)}>
                  <div className="row-main">
                    <div className="row-id">{lot.manufacturerLotId}</div>
                    <div className="row-sub">
                      {lot.productionQuantity} {lot.unit || 'units'}
                      {lot.facilityName ? ` · ${lot.facilityName}` : ''}
                    </div>
                    <div className="row-sub">
                      {lot.bundles?.length || 0} bundle{(lot.bundles?.length || 0) === 1 ? '' : 's'} · {lot.inputLotIds?.length || 0} input
                      {lot.inputLotIds?.length === 1 ? '' : 's'}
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
