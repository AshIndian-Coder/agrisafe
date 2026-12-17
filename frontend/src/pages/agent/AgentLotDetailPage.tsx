/**
 * Agent lot detail.
 *
 * The agent never sees this lot's QR — it lives with the farmer. Pickup is
 * recorded by scanning the farmer's QR here (location checked first),
 * confirming, and letting the backend verify everything server-side.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, GpsPill, SectionHeader, Note } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { ScanQrButton, type ScanVerification } from '../../components/qr/ScanQrFlow';
import { QrCard } from '../../components/qr/RotatingQr';
import { IssuedOtpCard } from '../../components/qr/TransferOtp';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { Lot, TraceEvent } from '../../types';

export function AgentLotDetailPage() {
  const navigate = useNavigate();
  const { lotId } = useParams<{ lotId: string }>();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);
  const [lot, setLot] = useState<Lot | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<ScanVerification | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [issuedOtp, setIssuedOtp] = useState<{ otp: string; expiresAt: string; tripId?: number } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    if (!lotId) return;
    setLoading(true);
    Promise.all([
      api.get<Lot>(`/lots/${lotId}`),
      api.get<TraceEvent[]>(`/lots/${lotId}/trace`).catch(() => []),
    ])
      .then(([l, t]) => {
        setLot(l);
        setTrace(t || []);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load lot'))
      .finally(() => setLoading(false));
  }, [lotId]);

  const handleConfirmPickup = async () => {
    if (!lotId || !verified || gps.latitude == null || gps.longitude == null) return;
    setAccepting(true);
    setAcceptError(null);
    try {
      await api.post(`/agents/lots/${lotId}/accept`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId: verified.qrId,

          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      // Stay on the page: the newly generated QR for this lot is shown below
      // so the agent can carry it to the nodal centre.
      const [l, t] = await Promise.all([
        api.get<Lot>(`/lots/${lotId}`),
        api.get<TraceEvent[]>(`/lots/${lotId}/trace`).catch(() => []),
      ]);
      setLot(l);
      setTrace(t || []);
      setVerified(null);
    } catch (err) {
      setAcceptError(err instanceof ApiError ? err.message : 'Accept failed');
    } finally {
      setAccepting(false);
    }
  };

  const handleReject = async () => {
    if (!lotId || gps.latitude == null || gps.longitude == null) return;
    setRejecting(true);
    setAcceptError(null);
    try {
      await api.post(`/agents/lots/${lotId}/reject`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          ...(rejectReason.trim() ? { reason: rejectReason.trim() } : {}),
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      const [l, t] = await Promise.all([
        api.get<Lot>(`/lots/${lotId}`),
        api.get<TraceEvent[]>(`/lots/${lotId}/trace`).catch(() => []),
      ]);
      setLot(l);
      setTrace(t || []);
    } catch (err) {
      setAcceptError(err instanceof ApiError ? err.message : 'Reject failed');
    } finally {
      setRejecting(false);
    }
  };

  if (loading) return <Spinner text="Loading lot…" />;
  if (error)
    return (
      <div>
        <PageHeader title="Lot" back={() => navigate(-1)} />
        <ErrorBanner message={error} />
      </div>
    );
  if (!lot) return null;

  const canAccept = lot.status === 'CREATED' || lot.status === 'ACCEPTED';

  return (
    <div>
      <PageHeader title="Lot details" subtitle={lot.lotId} back={() => navigate(-1)} />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-ink)' }}>
              {lot.lotId}
            </span>
            <StatusBadge status={lot.status} />
          </div>
          <div className="data-list">
            <DataRow label="Quantity" value={`${lot.quantity} ${lot.unit || 'units'}`} />
            <DataRow label="Created" value={lot.createdAt ? new Date(lot.createdAt).toLocaleString('en-IN') : '—'} />
            {lot.originAddress && <DataRow label="Origin" value={lot.originAddress} />}
          </div>
        </div>
      </Reveal>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {lot.status === 'ACCEPTED' && lot.qrId && (
        <Reveal delay={50}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <QrCard
              qrId={lot.qrId}
              title="Your QR — show at the nodal centre"
              hint="This new QR was generated when you accepted the lot. The nodal centre scans it to take the lot in — one unified load OTP covers your whole vehicle, not one OTP per lot."
            />
            <div style={{ textAlign: 'center', marginTop: 10 }}>
              {issuedOtp ? (
                IssuedOtpCard(issuedOtp.otp, issuedOtp.expiresAt)
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  icon="lock"
                  onClick={async () => {
                    try {
                      const res = await api.post<{ otp: string; expiresAt: string; tripId: number }>('/agents/trips/current/issue-otp');
                      setIssuedOtp(res);
                    } catch {
                      setAcceptError('Could not issue the load OTP. Try again.');
                    }
                  }}
                >
                  Issue unified load OTP for nodal centre
                </Button>
              )}
            </div>
          </div>
        </Reveal>
      )}

      {acceptError && <ErrorBanner message={acceptError} />}
      {lot.status === 'QUARANTINED' && (
        <div className="note note-danger">
          <Icon name="alert" size={16} />
          <div>This lot is quarantined and cannot be collected.</div>
        </div>
      )}

      {canAccept && (
        <Reveal delay={80}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Record pickup" />
            {!verified ? (
              <>
                <div className="hint" style={{ marginBottom: 12 }}>
                  Scan the QR on the farmer's screen. Location must be on — you'll be
                  asked to switch it on first if it isn't.
                </div>
                <ScanQrButton
                  gps={gps}
                  expectedQrId={lot.qrId}
                  expectedLabel={`lot ${lot.lotId}`}
                  label="Scan farmer's QR"
                  fullWidth
                  size="lg"
                  onVerified={setVerified}
                />
              </>
            ) : (
              <>
                <Note tone="ok">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="check" size={15} />
                    QR verified for {lot.lotId}. Confirm pickup to record custody at your
                    current location.
                  </span>
                </Note>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <Button variant="secondary" onClick={() => setVerified(null)} disabled={accepting}>
                    Rescan
                  </Button>
                  <Button onClick={() => void handleConfirmPickup()} loading={accepting} fullWidth size="lg" icon="check">
                    Confirm pickup
                  </Button>
                </div>
              </>
            )}
          </div>
        </Reveal>
      )}

      {lot.status === 'CREATED' && (
        <Reveal delay={90}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Reject this lot" />
            <div className="hint" style={{ marginBottom: 10 }}>
              If you cannot collect this lot (quality, access, capacity), reject it here.
              The rejection is recorded with your name, time and location, and appears in
              the rejected section of your load report at the nodal centre.
            </div>
            <input
              className="input"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason (optional) — e.g. poor quality, farm unreachable"
              aria-label="Rejection reason"
            />
            <div style={{ marginTop: 10 }}>
              <Button
                variant="ghost-danger"
                icon="xCircle"
                onClick={() => void handleReject()}
                loading={rejecting}
                disabled={gps.latitude == null || gps.longitude == null}
              >
                Reject lot
              </Button>
            </div>
          </div>
        </Reveal>
      )}

      <Reveal delay={140}>
        <div className="card card-pad">
          <SectionHeader title="Traceability" />
          <TraceTimeline events={trace} fallbackLocation={lot.originAddress} />
        </div>
      </Reveal>
    </div>
  );
}
