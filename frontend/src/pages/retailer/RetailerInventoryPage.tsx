/**
 * Retail inventory — everything currently in the store.
 */
import { useState, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { QrThumb } from '../../components/qr/RotatingQr';
import type { Bundle } from '../../types';

export function RetailerInventoryPage() {
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Bundle[]>('/retailers/bundles')
      .then(setBundles)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load inventory'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Inventory" subtitle={`${bundles.length} bundle${bundles.length === 1 ? '' : 's'} in your store`} />

      <div className="stat-grid">
        <Stat label="Total bundles" value={bundles.length} />
        <Stat label="On shelf" value={bundles.filter((b) => b.retailerReceived).length} tone="success" />
        <Stat label="Pending" value={bundles.filter((b) => !b.retailerReceived).length} tone="gold" />
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading inventory…" />}
      {!loading && bundles.length === 0 && (
        <EmptyState title="No inventory" description="No bundles are currently in your store." icon="store" />
      )}

      {!loading && bundles.length > 0 && (
        <div className="stack">
          {bundles.map((b, i) => (
            <Reveal key={b.bundleId} delay={Math.min(i, 8) * 50}>
              <div className="row">
                <div className="row-main">
                  <div className="row-id">{b.bundleId}</div>
                  <div className="row-sub">
                    {b.bundleType} · {b.quantity} {b.unit}
                  </div>
                  {b.qrId && <QrThumb qrId={b.qrId} size={44} />}
                </div>
                <div className="row-side">
                  <StatusBadge status={b.retailerReceived ? 'RECEIVED' : b.status} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
