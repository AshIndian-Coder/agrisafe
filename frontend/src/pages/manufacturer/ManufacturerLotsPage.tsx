/**
 * Manufacturing lot list.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { ManufacturerLot } from '../../types';

export function ManufacturerLotsPage() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<ManufacturerLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<ManufacturerLot[]>('/manufacturers/lots')
      .then(setLots)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load lots'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Manufacturing lots" back={() => navigate('/manufacturer')} />

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading lots…" />}
      {!loading && lots.length === 0 && (
        <EmptyState title="No lots" description="No manufacturing lots have been created yet." icon="factory" />
      )}

      {!loading && lots.length > 0 && (
        <div className="stack">
          {lots.map((lot, i) => (
            <Reveal key={lot.manufacturerLotId} delay={Math.min(i, 8) * 50}>
              <div className="row row-hover" onClick={() => navigate(`/manufacturer/lots/${lot.manufacturerLotId}`)}>
                <div className="row-main">
                  <div className="row-id">{lot.manufacturerLotId}</div>
                  <div className="row-sub">
                    {lot.productionQuantity} {lot.unit || 'units'} · {lot.bundles?.length || 0} bundle
                    {(lot.bundles?.length || 0) === 1 ? '' : 's'}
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
