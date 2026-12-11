/**
 * Farmer lot detail: lot facts, its QR credential and the trace.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Timeline, Spinner, ErrorBanner, Note } from '../../components/common/UI';
import { RotatingQr } from '../../components/qr/RotatingQr';
import { formatDateTime, formatQuantity, humanize, traceDetail, traceLabel } from '../../core/format';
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

  const steps = trace.map((t) => ({
    label: traceLabel(t),
    status: 'completed' as const,
    detail: traceDetail(t),
  }));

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
          {lot.qrId && <DataRow label="QR code" value={lot.qrId} mono />}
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

      {lot.qrId && (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <RotatingQr
            qrId={lot.qrId}
            title="Origin QR · rotating code"
            hint="Show this to the collection agent. The printed QR stays the same; the code rotates every 2 seconds."
          />
        </div>
      )}

      {steps.length > 0 && (
        <div className="card">
          <div className="card-head">
            <h3>Trace</h3>
          </div>
          <div className="card-body">
            <Timeline steps={steps} />
          </div>
        </div>
      )}
    </div>
  );
}
