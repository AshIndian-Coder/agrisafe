/**
 * Distribution desk — receive, verify and move bundles onward.
 */
import { useState, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, GpsPill, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { QrThumb } from '../../components/qr/RotatingQr';
import { useGps } from '../../hooks/useGps';
import type { Bundle } from '../../types';

export function DistributorDashboard() {
  const gps = useGps();
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBundleId, setActionBundleId] = useState<string | null>(null);
  const [actionType, setActionType] = useState<'receive' | 'verify'>('receive');
  const [showPin, setShowPin] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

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
    fetchBundles();
  }, []);

  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;

  const startAction = (bundleId: string, type: 'receive' | 'verify') => {
    if (type === 'receive' && !gpsReady) {
      gps.request();
      setError('Location is required to receive a bundle. Turn on location access and try again.');
      return;
    }
    setError(null);
    setActionBundleId(bundleId);
    setActionType(type);
    setShowPin(true);
  };

  const handlePinConfirm = async () => {
    if (!actionBundleId) return;
    setActionLoading(true);
    try {
      if (actionType === 'receive') {
        await api.post(`/distributors/bundles/${actionBundleId}/receive`, {
          query: {
            latitude: String(gps.latitude as number),
            longitude: String(gps.longitude as number),
          },
        });
      } else {
        await api.post(`/distributors/bundles/${actionBundleId}/verify`);
      }
      setShowPin(false);
      fetchBundles();
    } catch (err) {
      setShowPin(false);
      setError(err instanceof ApiError ? err.message : 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const awaiting = bundles.filter((b) => !b.distributorVerified).length;
  const verified = bundles.filter((b) => b.distributorVerified).length;

  return (
    <div>
      <PageHeader title="Distribution" subtitle="Receive, verify and hand over bundles along the chain." />

      <div className="stat-grid">
        <Stat label="In your custody" value={bundles.length} />
        <Stat label="Awaiting receipt" value={awaiting} tone="gold" />
        <Stat label="Verified" value={verified} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {error && <ErrorBanner message={error} onRetry={fetchBundles} />}
      {loading && <Spinner text="Loading bundles…" />}

      {!loading && !error && bundles.length === 0 && (
        <EmptyState title="No available bundles" description="No bundles are currently available for distribution." icon="truck" />
      )}

      {!loading && bundles.length > 0 && (
        <div className="stack">
          {bundles.map((bundle, i) => (
            <Reveal key={bundle.bundleId} delay={Math.min(i, 8) * 50}>
              <div className="card card-pad">
                <div className="flex-between" style={{ marginBottom: 8 }}>
                  <div className="row-main">
                    <div className="row-id">{bundle.bundleId}</div>
                    <div className="row-sub">
                      {bundle.bundleType} · {bundle.quantity} {bundle.unit}
                    </div>
                    {bundle.qrId && <QrThumb qrId={bundle.qrId} size={44} />}
                  </div>
                  <StatusBadge status={bundle.status} />
                </div>

                <div className="flex-row">
                  {bundle.status === 'BUNDLED' && (
                    <Button size="sm" onClick={() => startAction(bundle.bundleId, 'receive')} icon="check">
                      Receive · PIN
                    </Button>
                  )}
                  {bundle.status === 'AT_DISTRIBUTOR' && !bundle.distributorVerified && (
                    <Button size="sm" variant="secondary" onClick={() => startAction(bundle.bundleId, 'verify')} icon="shield">
                      Verify bundle
                    </Button>
                  )}
                  {bundle.distributorVerified && !bundle.retailerReceived && (
                    <span className="pill pill-ok">Released to retail</span>
                  )}
                  {bundle.retailerReceived && <span className="pill pill-ok">Handed to retailer</span>}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}

      <PinConfirm
        open={showPin}
        title={`${actionType === 'receive' ? 'Receive' : 'Verify'} bundle`}
        subtitle={`${actionType === 'receive' ? 'Take custody' : 'Confirm'} of bundle ${actionBundleId}. Your 6-digit PIN is verified by the backend; location is recorded when available.`}
        onConfirm={handlePinConfirm}
        onCancel={() => setShowPin(false)}
        loading={actionLoading}
      />
    </div>
  );
}
