/**
 * Manufacturing dashboard — packages received from suppliers (scan to
 * approve receipt), production lots built from them, and bundles.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, Stat, SectionHeader, GpsPill } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { ScanQrButton } from '../../components/qr/ScanQrFlow';
import { OtpGate } from '../../components/qr/TransferOtp';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { ManufacturerLot, Package } from '../../types';

export function ManufacturerDashboard() {
  const navigate = useNavigate();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);
  const [lots, setLots] = useState<ManufacturerLot[]>([]);
  const [queue, setQueue] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const [otpDone, setOtpDone] = useState<Record<string, boolean>>({});

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [l, q] = await Promise.all([
        api.get<ManufacturerLot[]>('/manufacturers/lots'),
        api.get<Package[]>('/manufacturers/packages/queue').catch(() => [] as Package[]),
      ]);
      setLots(l || []);
      setQueue(q || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lots');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAll();
  }, []);

  const approveReceipt = async (pkg: Package, qrId: string) => {
    if (gps.latitude == null || gps.longitude == null) return;
    setReceivingId(pkg.packageId);
    setError(null);
    try {
      await api.post(`/manufacturers/packages/${pkg.packageId}/receive`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId,
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      await fetchAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record receipt');
    } finally {
      setReceivingId(null);
    }
  };

  const awaitingScan = queue.filter((p) => p.status === 'IN_TRANSIT');
  const received = queue.filter((p) => p.status === 'AT_MANUFACTURER');

  return (
    <div>
      <PageHeader
        title="Manufacturing"
        subtitle="Receive supplier lots by QR scan, merge same-crop inputs into production lots, then crate bundles."
        action={
          <Button size="sm" onClick={() => navigate('/manufacturer/lots/new')} icon="plus">
            New lot
          </Button>
        }
      />

      <div className="stat-grid">
        <Stat label="Awaiting scan" value={awaitingScan.length} tone="gold" />
        <Stat label="Received at plant" value={received.length} />
        <Stat label="Production lots" value={lots.length} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {error && <ErrorBanner message={error} onRetry={() => void fetchAll()} />}
      {loading && <Spinner text="Loading manufacturing lots…" />}

      {!loading && (
        <>
          <SectionHeader title="Received from suppliers" />
          {queue.length === 0 ? (
            <EmptyState
              title="No lots from suppliers yet"
              description="When a supplier dispatches a package to your plant, it appears here. Scan its QR to approve receipt."
              icon="truck"
            />
          ) : (
            <div className="stack">
              {queue.map((pkg, i) => {
                const awaiting = pkg.status === 'IN_TRANSIT';
                return (
                  <Reveal key={pkg.packageId} delay={Math.min(i, 8) * 50}>
                    <div className="row">
                      <div className="row-main">
                        <div className="row-id">{pkg.packageId}</div>
                        <div className="row-sub">
                          {pkg.quantity} {pkg.unit || 'units'} · from lot {pkg.lotId}
                          {pkg.testingStatus ? ` · tested: ${pkg.testingStatus.replace(/_/g, ' ').toLowerCase()}` : ''}
                        </div>
                        {awaiting && !otpDone[pkg.packageId] && (
                          <div style={{ marginTop: 8 }}>
                            <OtpGate
                              objectId={pkg.packageId}
                              onVerified={() => setOtpDone((d) => ({ ...d, [pkg.packageId]: true }))}
                            />
                          </div>
                        )}
                      </div>
                      <div className="row-side">
                        <StatusBadge status={pkg.status} />
                        <Button
                          size="sm"
                          variant="secondary"
                          icon="flask"
                          onClick={() => navigate(`/manufacturer/packages/${pkg.packageId}/reports`)}
                        >
                          View Reports
                        </Button>
                        {awaiting && pkg.qrId && otpDone[pkg.packageId] && (
                          <ScanQrButton
                            gps={gps}
                            expectedQrId={pkg.qrId}
                            expectedLabel={`package ${pkg.packageId}`}
                            label={receivingId === pkg.packageId ? 'Recording…' : 'Scan QR'}
                            size="sm"
                            disabled={receivingId !== null}
                            onVerified={(v) => void approveReceipt(pkg, v.qrId)}
                          />
                        )}
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}

          <div style={{ marginTop: 24 }}>
            <SectionHeader title="Production lots" action={<span className="section-note">{lots.length} total</span>} />
          </div>
          {lots.length === 0 ? (
            <EmptyState
              title="No production lots"
              description="Merge received packages of the same crop and variety into a production lot."
              icon="factory"
              action={
                <Button onClick={() => navigate('/manufacturer/lots/new')} icon="plus">
                  Create production lot
                </Button>
              }
            />
          ) : (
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
                      <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
