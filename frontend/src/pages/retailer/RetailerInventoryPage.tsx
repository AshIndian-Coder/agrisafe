/**
 * Retail inventory — everything assigned to the store. Open a bundle to
 * scan its QR and receive it.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, EmptyState, Spinner, ErrorBanner, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { QrThumb } from '../../components/qr/RotatingQr';
import type { Bundle } from '../../types';

export function RetailerInventoryPage() {
  const navigate = useNavigate();
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Bundle[]>('/retailers/bundles')
      .then((all) => setBundles((all || []).filter((b) => b.retailerReceived)))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load inventory'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Inventory" subtitle={`${bundles.length} bundle${bundles.length === 1 ? '' : 's'} in your store — received by QR scan`} />

      <div className="stat-grid">
        <Stat label="In inventory" value={bundles.length} tone="success" />
        <Stat label="Customer QRs" value={bundles.filter((b) => b.itemQrId).length} tone="gold" />
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading inventory…" />}
      {!loading && bundles.length === 0 && (
        <EmptyState
          title="Inventory is empty"
          description="Bundles you scan and receive from the Allotted section will move here automatically."
          icon="store"
        />
      )}

      {!loading && bundles.length > 0 && (
        <div className="stack">
          {bundles.map((b, i) => (
            <Reveal key={b.bundleId} delay={Math.min(i, 8) * 50}>
              <div
                className="row row-hover"
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/retailer/bundles/${b.bundleId}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/retailer/bundles/${b.bundleId}`)}
              >
                <div className="row-main">
                  <div className="row-id">{b.bundleId}</div>
                  <div className="row-sub">
                    {b.bundleType} · {b.quantity} {b.unit} · from manufacturing lot {b.manufacturerLotId}
                  </div>
                </div>
                {b.itemQrId && (
                  <div style={{ textAlign: 'center', flex: 'none' }}>
                    <QrThumb qrId={b.itemQrId} size={56} />
                    <div className="hint" style={{ marginTop: 4 }}>Customer QR</div>
                  </div>
                )}
                <div className="row-side">
                  <span className="pill pill-ok">Received and ready for sale</span>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
