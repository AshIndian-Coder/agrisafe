/**
 * Distribution desk — bundles waiting for receipt, in custody, and released.
 * Opening a bundle shows its scan action: custody changes only after the
 * bundle QR (or any item QR copy inside it) is scanned.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, GpsPill, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { useGps } from '../../hooks/useGps';
import type { Bundle } from '../../types';

export function DistributorDashboard() {
  const navigate = useNavigate();
  const gps = useGps();
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBundles = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<Bundle[]>('/distributors/bundles/available');
      setBundles(data || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load bundles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchBundles();
  }, []);

  // In transit to this centre (direct from the manufacturer) is awaiting receipt.
  const awaiting = bundles.filter(
    (b) => b.status === 'BUNDLED' || (b.status === 'IN_TRANSIT' && b.currentCustodianRole === 'DISTRIBUTOR_EMPLOYEE'),
  );
  const inCustody = bundles.filter((b) => b.status === 'AT_DISTRIBUTOR');
  const released = bundles.filter(
    (b) => (b.status === 'IN_TRANSIT' && b.currentCustodianRole !== 'DISTRIBUTOR_EMPLOYEE') || b.retailerReceived,
  );

  const open = (id: string) => navigate(`/distributor/bundles/${id}`);

  const renderRow = (bundle: Bundle, i: number) => (
    <Reveal key={bundle.bundleId} delay={Math.min(i, 8) * 50}>
      <div
        className="row row-hover"
        role="button"
        tabIndex={0}
        onClick={() => open(bundle.bundleId)}
        onKeyDown={(e) => e.key === 'Enter' && open(bundle.bundleId)}
      >
        <div className="row-main">
          <div className="row-id">{bundle.bundleId}</div>
          <div className="row-sub">
            {bundle.bundleType} · {bundle.quantity} {bundle.unit} · from manufacturing lot {bundle.manufacturerLotId}
          </div>
        </div>
        <div className="row-side">
          <StatusBadge status={bundle.status} />
          {bundle.distributorVerified && (
            <span style={{ color: 'var(--color-success)' }}>
              <Icon name="shield" size={15} />
            </span>
          )}
          {bundle.status === 'BUNDLED' || (bundle.status === 'IN_TRANSIT' && bundle.currentCustodianRole === 'DISTRIBUTOR_EMPLOYEE') ? (
            <span className="btn btn-sm btn-primary" style={{ pointerEvents: 'none' }}>
              <Icon name="scan" size={14} /> Open to scan
            </span>
          ) : (
            <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
          )}
        </div>
      </div>
    </Reveal>
  );

  return (
    <div>
      <PageHeader title="Distribution" subtitle="Open a bundle and scan its QR to record receipt. PINs are not used for handovers." />

      <div className="stat-grid">
        <Stat label="Awaiting receipt" value={awaiting.length} tone="gold" />
        <Stat label="In your custody" value={inCustody.length} />
        <Stat label="Released to retail" value={released.length} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {error && <ErrorBanner message={error} onRetry={() => void fetchBundles()} />}
      {loading && <Spinner text="Loading bundles…" />}

      {!loading && bundles.length === 0 && (
        <EmptyState title="No bundles assigned" description="Bundles created by manufacturers will appear here for receipt." icon="truck" />
      )}

      {!loading && bundles.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 18 }}>
            Awaiting receipt ({awaiting.length})
          </div>
          {awaiting.length === 0 ? (
            <EmptyState title="All caught up" description="No bundles are waiting for a QR scan." icon="check" />
          ) : (
            <div className="stack">{awaiting.map(renderRow)}</div>
          )}

          <div className="section-title" style={{ marginTop: 22 }}>
            In your custody ({inCustody.length})
          </div>
          {inCustody.length === 0 ? (
            <EmptyState title="Nothing in custody" description="Scanned bundles will appear here with your sticker QR." icon="box" />
          ) : (
            <div className="stack">{inCustody.map(renderRow)}</div>
          )}

          {released.length > 0 && (
            <>
              <div className="section-title" style={{ marginTop: 22 }}>
                Released ({released.length})
              </div>
              <div className="stack">{released.map(renderRow)}</div>
            </>
          )}
        </>
      )}
    </div>
  );
}
