/**
 * Bundles available for distribution.
 */
import { useState, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { QrThumb } from '../../components/qr/RotatingQr';
import { Icon } from '../../components/icons';
import type { Bundle } from '../../types';

export function DistributorBundlesPage() {
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Bundle[]>('/distributors/bundles/available')
      .then(setBundles)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load bundles'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Bundles" subtitle="Every bundle assigned to your distribution centre." />

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading bundles…" />}
      {!loading && bundles.length === 0 && (
        <EmptyState title="No bundles" description="No bundles are available right now." icon="truck" />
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
                  <StatusBadge status={b.status} />
                  {b.distributorVerified && (
                    <span style={{ color: '#2e7d4f' }}>
                      <Icon name="shield" size={15} />
                    </span>
                  )}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
