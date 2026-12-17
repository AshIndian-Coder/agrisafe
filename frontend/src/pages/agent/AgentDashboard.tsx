/**
 * Collection agent desk — lots waiting to be picked up.
 * Each lot carries its own Scan QR: the camera opens (after a location
 * check), the farmer's QR must match this lot, and pickup is recorded.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Stat, SectionHeader, GpsPill, Button } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { ScanQrButton, type ScanVerification } from '../../components/qr/ScanQrFlow';
import { IssuedOtpCard, downloadTripReport } from '../../components/qr/TransferOtp';
import { useAuthStore } from '../../core/auth-store';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { Lot, PagedResponse, TripSummary } from '../../types';

export function AgentDashboard() {
  const navigate = useNavigate();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);
  const [lots, setLots] = useState<Lot[]>([]);
  const [trip, setTrip] = useState<TripSummary | null>(null);
  const [issuedOtp, setIssuedOtp] = useState<{ otp: string; expiresAt: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const fetchLots = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<PagedResponse<Lot>>('/agents/lots/available', { query: { page: '0', size: '20' } });
      setLots(data.content || []);
      const t = await api.get<TripSummary | null>('/agents/trips/current').catch(() => null);
      setTrip(t ?? null);
      if (!t) setIssuedOtp(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lots');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLots();
  }, []);

  const acceptLot = async (lot: Lot, v: ScanVerification) => {
    if (gps.latitude == null || gps.longitude == null) return;
    setAcceptingId(lot.lotId);
    setError(null);
    try {
      await api.post(`/agents/lots/${lot.lotId}/accept`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId: v.qrId,
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      await fetchLots();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record pickup');
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div>
      <PageHeader title="Collection desk" subtitle="Scan the farmer's QR on each lot to record pickup." />

      <div className="stat-grid">
        <Stat label="Assigned" value={lots.length} />
        <Stat label="Ready to collect" value={lots.filter((l) => l.status === 'CREATED').length} tone="gold" />
        <Stat label="Collected" value={lots.filter((l) => l.status !== 'CREATED').length} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {trip && trip.accepted.length > 0 && (
        <Reveal>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Your current load" />
            <div className="hint" style={{ marginBottom: 10 }}>
              {trip.totalKg} kg aboard (vehicle capacity {trip.capacityKg} kg) · {trip.accepted.length} lot
              {trip.accepted.length === 1 ? '' : 's'} collected
              {trip.nodalCenterId ? ` · carrying to ${trip.nodalCenterId}` : ''}. One unified OTP
              covers this whole load at the nodal centre — not one OTP per lot.
            </div>
            {issuedOtp ? (
              IssuedOtpCard(issuedOtp.otp, issuedOtp.expiresAt)
            ) : (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon="lock"
                  onClick={async () => {
                    try {
                      const res = await api.post<{ otp: string; expiresAt: string }>('/agents/trips/current/issue-otp');
                      setIssuedOtp(res);
                    } catch (err) {
                      setError(err instanceof ApiError ? err.message : 'Could not issue the load OTP.');
                    }
                  }}
                >
                  Issue unified load OTP
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="blocks"
                  onClick={() => void downloadTripReport(trip.tripId, 'pdf', useAuthStore.getState().accessToken).catch(() => setError('Could not download the load report.'))}
                >
                  Load report (PDF)
                </Button>
              </div>
            )}
          </div>
        </Reveal>
      )}

      {error && <ErrorBanner message={error} onRetry={fetchLots} />}
      {loading && <Spinner text="Loading assigned lots…" />}

      {!loading && !error && lots.length === 0 && (
        <EmptyState title="No lots assigned" description="No lots are currently assigned for collection. New assignments appear here automatically." icon="truck" />
      )}

      {!loading && lots.length > 0 && (
        <>
          <SectionHeader title={`Available lots (${lots.length})`} />
          <div className="stack">
            {lots.map((lot, i) => {
              const ready = lot.status === 'CREATED';
              return (
                <Reveal key={lot.lotId} delay={Math.min(i, 8) * 50}>
                  <div className="row">
                    <div
                      className="row-main"
                      style={{ cursor: 'pointer' }}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/agent/lots/${lot.lotId}`)}
                      onKeyDown={(e) => e.key === 'Enter' && navigate(`/agent/lots/${lot.lotId}`)}
                    >
                      <div className="row-id">{lot.lotId}</div>
                      <div className="row-sub">
                        {lot.quantity} {lot.unit || 'units'}
                        {lot.createdAt ? ` · ${new Date(lot.createdAt).toLocaleDateString('en-IN')}` : ''}
                        {lot.originAddress ? ` · ${lot.originAddress}` : ''}
                      </div>
                    </div>
                    <div className="row-side">
                      <StatusBadge status={lot.status} />
                      {ready && lot.qrId && (
                        <ScanQrButton
                          gps={gps}
                          expectedQrId={lot.qrId}
                          expectedLabel={`lot ${lot.lotId}`}
                          label={acceptingId === lot.lotId ? 'Recording…' : 'Scan QR'}
                          size="sm"
                          disabled={acceptingId !== null}
                          onVerified={(v) => void acceptLot(lot, v)}
                        />
                      )}
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
