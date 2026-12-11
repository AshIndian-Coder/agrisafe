/**
 * Agent lot detail.
 * Acceptance requires GPS + PIN: Scan → GPS → Review → PIN → backend → custody recorded.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Timeline, Spinner, ErrorBanner, Button, GpsPill, SectionHeader, Field } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { RotatingQr } from '../../components/qr/RotatingQr';
import { traceDetail, traceLabel } from '../../core/format';
import { useGps } from '../../hooks/useGps';
import type { Lot, TraceEvent } from '../../types';

export function AgentLotDetailPage() {
  const navigate = useNavigate();
  const { lotId } = useParams<{ lotId: string }>();
  const gps = useGps();
  const [lot, setLot] = useState<Lot | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [rotatingCode, setRotatingCode] = useState('');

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

  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;

  const handleAccept = () => {
    if (!gpsReady) {
      gps.request();
      setAcceptError('Location is required to accept a lot. Turn on location access and try again.');
      return;
    }
    setAcceptError(null);
    setShowPin(true);
  };

  const handlePinConfirm = async () => {
    if (!lotId) return;
    setAccepting(true);
    setAcceptError(null);
    try {
      await api.post(`/agents/lots/${lotId}/accept`, {
        query: {
          latitude: String(gps.latitude as number),
          longitude: String(gps.longitude as number),
          ...(lot?.qrId ? { qrId: lot.qrId } : {}),
          ...(rotatingCode.trim() ? { rotatingCode: rotatingCode.trim().toUpperCase() } : {}),
        },
      });
      setShowPin(false);
      navigate('/agent');
    } catch (err) {
      setShowPin(false);
      setAcceptError(err instanceof ApiError ? err.message : 'Accept failed');
    } finally {
      setAccepting(false);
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

  const steps = trace.map((t) => ({
    label: traceLabel(t),
    status: 'completed' as const,
    detail: traceDetail(t),
  }));

  const canAccept = lot.status === 'CREATED' || lot.status === 'ACCEPTED';

  return (
    <div>
      <PageHeader title="Lot details" subtitle={lot.lotId} back={() => navigate(-1)} />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: '#122b21' }}>
              {lot.lotId}
            </span>
            <StatusBadge status={lot.status} />
          </div>
          <div className="data-list">
            <DataRow label="Quantity" value={`${lot.quantity} ${lot.unit || 'units'}`} />
            <DataRow label="Created" value={lot.createdAt ? new Date(lot.createdAt).toLocaleString('en-IN') : '—'} />
            {lot.originAddress && <DataRow label="Origin" value={lot.originAddress} />}
            {lot.qrId && <DataRow label="QR credential" value={lot.qrId} mono />}
          </div>
        </div>
      </Reveal>

      {lot.qrId && (
        <Reveal delay={50}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <RotatingQr
              qrId={lot.qrId}
              title="Lot QR · rotating code"
              hint="The printed QR never changes. The code below it rotates every 2 seconds and is checked on handover."
            />
          </div>
        </Reveal>
      )}

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {!gpsReady && (
        <div className="note note-warn">
          <div>
            Location is required to accept a lot. Turn on location access, then retry.
            <div style={{ marginTop: 8 }}>
              <button type="button" className="btn btn-sm btn-secondary" onClick={gps.request}>
                Enable location
              </button>
            </div>
          </div>
        </div>
      )}

      {acceptError && <ErrorBanner message={acceptError} />}

      {canAccept && (
        <Reveal delay={80}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <Field
              label="Handover code"
              hint="The 6-character code shown under the seller's QR. It rotates every 2 seconds."
            >
              <input
                className="input input-mono"
                value={rotatingCode}
                onChange={(e) => setRotatingCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="ABC123"
                maxLength={6}
                autoComplete="off"
                spellCheck={false}
                style={{ letterSpacing: '0.3em', fontWeight: 700 }}
              />
            </Field>
          </div>
          <div style={{ marginBottom: 16 }}>
            <Button onClick={handleAccept} disabled={accepting} fullWidth size="lg" icon="check">
              Accept lot · PIN
            </Button>
          </div>
        </Reveal>
      )}

      {steps.length > 0 && (
        <Reveal delay={140}>
          <div className="card card-pad">
            <SectionHeader title="Traceability" />
            <Timeline steps={steps} />
          </div>
        </Reveal>
      )}

      <PinConfirm
        open={showPin}
        title="Accept lot"
        subtitle={`Accept lot ${lotId}. Your 6-digit PIN is verified by the backend; location is recorded when available.`}
        onConfirm={handlePinConfirm}
        onCancel={() => setShowPin(false)}
        loading={accepting}
        error={acceptError}
      />
    </div>
  );
}
