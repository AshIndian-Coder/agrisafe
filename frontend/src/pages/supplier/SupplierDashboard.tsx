/**
 * Supplier desk — collect packages waiting at a nodal centre and keep the
 * ones already in custody traceable. Receiving is a custody handoff, so it
 * needs both a live location fix and PIN confirmation.
 */
import { useState, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, Button, StatusBadge, EmptyState, Spinner, ErrorBanner, GpsPill, Stat } from '../../components/common/UI';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { QrThumb } from '../../components/qr/RotatingQr';
import { Reveal } from '../../components/common/anim';
import { useGps } from '../../hooks/useGps';
import type { Package, PagedResponse } from '../../types';

export function SupplierDashboard() {
  const gps = useGps();
  const [available, setAvailable] = useState<Package[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<Package | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [receiving, setReceiving] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [avail, mine] = await Promise.all([
        api.get<PagedResponse<Package>>('/suppliers/packages/available', { query: { page: '0', size: '20' } }),
        api.get<PagedResponse<Package>>('/suppliers/assignments', { query: { page: '0', size: '20' } }),
      ]);
      setAvailable(avail.content || []);
      setPackages(mine.content || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load packages');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;

  const startReceive = (pkg: Package) => {
    if (!gpsReady) {
      gps.request();
      setError('Location is required to receive a package. Turn on location access and try again.');
      return;
    }
    setError(null);
    setReceiveTarget(pkg);
    setShowPin(true);
  };

  const handlePinConfirm = async () => {
    if (!receiveTarget) return;
    setReceiving(true);
    try {
      await api.post(`/suppliers/packages/${receiveTarget.packageId}/receive`, {
        query: {
          latitude: String(gps.latitude as number),
          longitude: String(gps.longitude as number),
          ...(receiveTarget.qrId ? { qrId: receiveTarget.qrId } : {}),
        },
      });
      setShowPin(false);
      setReceiveTarget(null);
      await fetchAll();
    } catch (err) {
      setShowPin(false);
      setError(err instanceof ApiError ? err.message : 'Receive failed');
    } finally {
      setReceiving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Supply desk" subtitle="Collect packages from nodal centres and track what is in your custody." />

      <div className="stat-grid">
        <Stat label="Ready for pickup" value={available.length} tone="gold" />
        <Stat label="In your custody" value={packages.length} />
        <Stat label="Delivered" value={packages.filter((p) => p.status === 'PROCESSED').length} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {!gpsReady && (
        <div className="note note-warn">
          <div>
            Location is required to receive a package. Turn on location access, then retry.
            <div style={{ marginTop: 8 }}>
              <button type="button" className="btn btn-sm btn-secondary" onClick={gps.request}>
                Enable location
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={fetchAll} />}
      {loading && <Spinner text="Loading packages…" />}

      {!loading && (
        <>
          <div className="section-title" style={{ marginTop: 18 }}>
            Ready for pickup
          </div>
          {available.length === 0 ? (
            <EmptyState title="Nothing waiting" description="No packages are waiting at a nodal centre right now." icon="truck" />
          ) : (
            <div className="stack">
              {available.map((pkg, i) => (
                <Reveal key={pkg.packageId} delay={Math.min(i, 8) * 50}>
                  <div className="row">
                    <div className="row-main">
                      <div className="row-id">{pkg.packageId}</div>
                      <div className="row-sub">
                        {pkg.quantity} {pkg.unit || 'units'}
                        {pkg.currentCustodianRole ? ` · at ${pkg.currentCustodianRole.replace(/_/g, ' ').toLowerCase()}` : ''}
                      </div>
                      {pkg.qrId && <QrThumb qrId={pkg.qrId} size={44} />}
                    </div>
                    <div className="row-side">
                      <StatusBadge status={pkg.status} />
                      <Button size="sm" onClick={() => startReceive(pkg)} icon="check">
                        Receive
                      </Button>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}

          <div className="section-title" style={{ marginTop: 22 }}>
            In your custody
          </div>
          {packages.length === 0 ? (
            <EmptyState title="No packages in custody" description="Packages you receive will appear here." icon="box" />
          ) : (
            <div className="stack">
              {packages.map((pkg, i) => (
                <Reveal key={pkg.packageId} delay={Math.min(i, 8) * 50}>
                  <div className="row">
                    <div className="row-main">
                      <div className="row-id">{pkg.packageId}</div>
                      <div className="row-sub">
                        {pkg.quantity} {pkg.unit || 'units'}
                        {pkg.currentCustodianRole ? ` · held by ${pkg.currentCustodianRole.replace(/_/g, ' ').toLowerCase()}` : ''}
                      </div>
                      {pkg.qrId && <QrThumb qrId={pkg.qrId} size={44} />}
                    </div>
                    <div className="row-side">
                      <StatusBadge status={pkg.status} />
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </>
      )}

      <PinConfirm
        open={showPin}
        title="Receive package"
        subtitle={`Confirm pickup of ${receiveTarget?.packageId ?? 'this package'}. Your location and PIN are recorded on the custody trail.`}
        onConfirm={handlePinConfirm}
        onCancel={() => setShowPin(false)}
        loading={receiving}
      />
    </div>
  );
}
