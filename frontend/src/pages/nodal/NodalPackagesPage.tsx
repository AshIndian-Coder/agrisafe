/**
 * Nodal centre packages — look up a lot's packages, and receive relayed
 * packages arriving from the previous nodal centre in the chain.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, Field, GpsPill } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { ScanQrButton } from '../../components/qr/ScanQrFlow';
import { OtpGate } from '../../components/qr/TransferOtp';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { Package } from '../../types';

export function NodalPackagesPage() {
  const navigate = useNavigate();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);

  const [lotId, setLotId] = useState('');
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const [relay, setRelay] = useState<Package[]>([]);
  const [relayError, setRelayError] = useState<string | null>(null);
  const [otpDone, setOtpDone] = useState<Record<string, boolean>>({});

  const loadRelay = async () => {
    try {
      const data = await api.get<Package[]>('/nodal-centers/packages/relay-incoming');
      setRelay(data || []);
      setRelayError(null);
    } catch {
      setRelayError('Could not load relay arrivals.');
    }
  };

  useEffect(() => {
    void loadRelay();
  }, []);

  const lookup = async () => {
    if (!lotId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<Package[]>(`/nodal-centers/lots/${lotId.trim()}/packages`);
      setPackages(data || []);
      setSearched(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load packages for that lot');
    } finally {
      setLoading(false);
    }
  };

  const receiveRelay = async (pkg: Package, qrId: string) => {
    if (gps.latitude == null || gps.longitude == null) return;
    try {
      await api.post(`/nodal-centers/packages/${pkg.packageId}/receive-relay`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId,
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      await loadRelay();
    } catch (err) {
      setRelayError(err instanceof ApiError ? err.message : 'Could not receive relayed package');
    }
  };

  return (
    <div>
      <PageHeader title="Packages" subtitle="Relay arrivals and every package created from a lot." back={() => navigate('/nodal')} />

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="section-title" style={{ marginBottom: 4 }}>
          Relay arrivals ({relay.length})
        </div>
        <div className="hint" style={{ marginBottom: 10 }}>
          Packages the supplier carried from the previous nodal centre. Enter the
          supplier's transfer OTP, then scan the relay QR — the crop is then
          re-tested at this centre before moving on.
        </div>
        {relayError && <ErrorBanner message={relayError} onRetry={() => void loadRelay()} />}
        {relay.length === 0 ? (
          <EmptyState title="No relay arrivals" description="Relayed packages will appear here when a supplier brings them in." icon="truck" />
        ) : (
          <div className="stack">
            {relay.map((pkg, i) => (
              <Reveal key={pkg.packageId} delay={Math.min(i, 8) * 50}>
                <div className="row">
                  <div className="row-main">
                    <div className="row-id">{pkg.packageId}</div>
                    <div className="row-sub">
                      {pkg.quantity} {pkg.unit || 'units'} · from lot {pkg.lotId} · relay to {pkg.relayDestinationId}
                    </div>
                    {!otpDone[pkg.packageId] && (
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
                    {otpDone[pkg.packageId] && pkg.qrId && (
                      <ScanQrButton
                        gps={gps}
                        expectedQrId={pkg.qrId}
                        expectedLabel={`package ${pkg.packageId}`}
                        label="Scan relay QR"
                        size="sm"
                        onVerified={(v) => void receiveRelay(pkg, v.qrId)}
                      />
                    )}
                    <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <Field label="Lot ID" hint="For example LOT-7F3A21C9">
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              className="input input-mono"
              value={lotId}
              onChange={(e) => setLotId(e.target.value)}
              placeholder="LOT-XXXXXXXX"
              onKeyDown={(e) => e.key === 'Enter' && lookup()}
            />
            <Button onClick={lookup} disabled={!lotId.trim() || loading} loading={loading}>
              Look up
            </Button>
          </div>
        </Field>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading packages…" />}
      {!loading && searched && packages.length === 0 && (
        <EmptyState title="No packages" description="This lot has not been split into packages yet." icon="blocks" />
      )}

      {packages.length > 0 && (
        <div className="stack" style={{ marginBottom: 16 }}>
          {packages.map((pkg, i) => (
            <Reveal key={pkg.packageId} delay={i * 60}>
              <div className="row">
                <div className="row-main">
                  <div className="row-id">{pkg.packageId}</div>
                  <div className="row-sub">
                    {pkg.quantity} {pkg.unit || 'units'} · {pkg.packageType || 'Standard'}
                    {pkg.nodalCenterId ? ` · at ${pkg.nodalCenterId}` : ''}
                  </div>
                </div>
                <div className="row-side">
                  <StatusBadge status={pkg.status} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
