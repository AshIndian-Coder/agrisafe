/**
 * Farmer lot detail: lot facts, its QR image (to show the collecting
 * agent), and the trace with real locations.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Note } from '../../components/common/UI';
import { QrCard } from '../../components/qr/RotatingQr';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import { formatDateTime, formatQuantity, humanize } from '../../core/format';
import type { Lot, TraceEvent } from '../../types';

export function FarmerLotDetailPage() {
  const navigate = useNavigate();
  const { lotId } = useParams<{ lotId: string }>();
  const [lot, setLot] = useState<Lot | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load this lot.'))
      .finally(() => setLoading(false));
  }, [lotId]);

  if (loading) return <Spinner text="Loading lot" />;
  if (error)
    return (
      <div>
        <PageHeader title="Lot" back={() => navigate(-1)} />
        <ErrorBanner message={error} />
      </div>
    );
  if (!lot) return null;

  return (
    <div>
      <PageHeader
        title="Lot details"
        subtitle={lot.lotId}
        back={() => navigate(-1)}
        action={<StatusBadge status={lot.status} />}
      />

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="data-list">
          <DataRow label="Quantity" value={formatQuantity(lot.quantity, lot.unit)} />
          <DataRow label="Registered" value={formatDateTime(lot.createdAt)} />
          {lot.acceptedAt && <DataRow label="Collected" value={formatDateTime(lot.acceptedAt)} />}
          {lot.originAddress && <DataRow label="Origin" value={lot.originAddress} />}
          {lot.estimatedValue ? (
            <DataRow label="Estimated value" value={`₹${lot.estimatedValue.toLocaleString('en-IN')}`} />
          ) : null}
          {lot.currentCustodianRole && <DataRow label="Held by" value={humanize(lot.currentCustodianRole)} />}
        </div>

        {lot.recalled && (
          <div style={{ marginTop: 12 }}>
            <Note tone="danger">
              This lot has been recalled. Do not sell or move it further down the chain.
            </Note>
          </div>
        )}
      </div>

      {(lot.originQrId || lot.qrId) && (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <QrCard
            qrId={(lot.originQrId ?? lot.qrId) as string}
            title="Origin QR"
            hint="Show this QR to the collection agent. The printed QR stays the same; the secret behind it rotates at every handover, so an old code can never be reused."
          />
        </div>
      )}

      {trace.length > 0 && (
        <div className="card">
          <div className="card-head">
            <h3>Trace</h3>
          </div>
          <div className="card-body">
            <TraceTimeline events={trace} fallbackLocation={lot.originAddress} />
          </div>
        </div>
      )}
    </div>
  );
}
