/**
 * Retail counter — open a dispatched bundle and scan the distributor's
 * sticker QR (or any item QR copy) to take custody. No PIN.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, API_BASE_URL } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, GpsPill, Stat, Button } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { useGps } from '../../hooks/useGps';
import type { Bundle, BundleLoad } from '../../types';

export function RetailerDashboard() {
  const navigate = useNavigate();
  const gps = useGps();
  const token = useAuthStore((s) => s.accessToken);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loads, setLoads] = useState<BundleLoad[]>([]);
  const [reporting, setReporting] = useState<'pdf' | 'csv' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBundles = async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, myLoads] = await Promise.all([
        api.get<Bundle[]>('/retailers/bundles'),
        api.get<BundleLoad[]>('/retailers/loads').catch(() => [] as BundleLoad[]),
      ]);
      setBundles(data || []);
      setLoads(myLoads || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  /** Download the bundles this outlet accepted (PDF or Excel-compatible CSV). */
  const downloadReport = async (format: 'pdf' | 'csv') => {
    setReporting(format);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/retailers/bundles/report?format=${format}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Report download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agrisafe-accepted-bundles.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download the report');
    } finally {
      setReporting(null);
    }
  };

  useEffect(() => {
    void fetchBundles();
  }, []);

  const pending = bundles.filter((b) => !b.retailerReceived);
  const onShelf = bundles.filter((b) => b.retailerReceived);

  const open = (id: string) => navigate(`/retailer/bundles/${id}`);

  return (
    <div>
      <PageHeader title="Allotted bundles" subtitle="Bundles allotted to your outlet by distributors. Open one and scan its QR to take custody." />

      <div className="stat-grid">
        <Stat label="Allotted to you" value={bundles.length} />
        <Stat label="Awaiting scan" value={pending.length} tone="gold" />
        <Stat label="In inventory" value={onShelf.length} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      <div className="flex-row" style={{ marginBottom: 14 }}>
        <Button variant="secondary" size="sm" icon="box" loading={reporting === 'pdf'} onClick={() => void downloadReport('pdf')}>
          Accepted bundles · PDF
        </Button>
        <Button variant="ghost" size="sm" icon="blocks" loading={reporting === 'csv'} onClick={() => void downloadReport('csv')}>
          Accepted bundles · Excel (CSV)
        </Button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void fetchBundles()} />}
      {loading && <Spinner text="Loading allotted bundles…" />}

      {!loading && loads.length > 0 && (
        <>
          <div className="section-title">Incoming loads</div>
          <div className="stack" style={{ marginBottom: 18 }}>
            {loads.map((l, i) => (
              <Reveal key={l.loadId} delay={Math.min(i, 8) * 50}>
                <div
                  className="row row-hover"
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/loads/${l.loadId}`)}
                  onKeyDown={(e) => e.key === 'Enter' && navigate(`/loads/${l.loadId}`)}
                >
                  <div className="row-main">
                    <div className="row-id">{l.loadId}</div>
                    <div className="row-sub">
                      {l.totalBundles} bundle{l.totalBundles === 1 ? '' : 's'} ·{' '}
                      {l.status === 'RECEIVED' ? 'accepted — scan each bundle' : 'awaiting load acceptance'}
                    </div>
                  </div>
                  <div className="row-side">
                    <StatusBadge status={l.status} />
                    <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </>
      )}

      {!loading && !error && bundles.length === 0 && (
        <EmptyState
          title="No bundles allotted yet"
          description="When a distributor releases a bundle to your outlet, it appears here automatically. Nothing to do until then."
          icon="store"
        />
      )}

      {!loading && pending.length === 0 && bundles.length > 0 && (
        <EmptyState
          title="All bundles received"
          description="Everything allotted to you is now in your inventory."
          icon="check"
        />
      )}

      {!loading && pending.length > 0 && (
        <div className="stack" style={{ marginBottom: 18 }}>
          {pending.map((bundle, i) => (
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
                  <span className="btn btn-sm btn-primary" style={{ pointerEvents: 'none' }}>
                    <Icon name="scan" size={14} /> Open to scan
                  </span>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
