/**
 * Manufacturing lot detail — lot facts and bundle creation.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, Field, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { RotatingQr, QrThumb } from '../../components/qr/RotatingQr';
import type { ManufacturerLot } from '../../types';

export function ManufacturerLotDetailPage() {
  const navigate = useNavigate();
  const { lotId } = useParams<{ lotId: string }>();
  const [lot, setLot] = useState<ManufacturerLot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showBundle, setShowBundle] = useState(false);
  const [bundleType, setBundleType] = useState('CARTON');
  const [bundleCount, setBundleCount] = useState('10');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!lotId) return;
    setLoading(true);
    api
      .get<ManufacturerLot>(`/manufacturers/lots/${lotId}`)
      .then(setLot)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load lot'))
      .finally(() => setLoading(false));
  }, [lotId]);

  const handleCreateBundle = async () => {
    if (!lotId) return;
    setCreating(true);
    try {
      await api.post(`/manufacturers/lots/${lotId}/bundles`, {
        query: { bundleType, bundleCount },
      });
      setShowBundle(false);
      const updated = await api.get<ManufacturerLot>(`/manufacturers/lots/${lotId}`);
      setLot(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Bundle creation failed');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <Spinner text="Loading production lot…" />;
  if (error)
    return (
      <div>
        <PageHeader title="Production lot" back={() => navigate(-1)} />
        <ErrorBanner message={error} />
      </div>
    );
  if (!lot) return null;

  return (
    <div>
      <PageHeader title="Production lot" subtitle={lot.manufacturerLotId} back={() => navigate(-1)} />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: '#122b21' }}>
              {lot.manufacturerLotId}
            </span>
            <StatusBadge status={lot.status} />
          </div>
          <div className="data-list">
            <DataRow label="Quantity" value={`${lot.productionQuantity} ${lot.unit || 'units'}`} />
            <DataRow label="Facility" value={lot.facilityName || '—'} />
            <DataRow label="Input lots" value={lot.inputLotIds?.join(', ') || '—'} mono />
            {lot.qrId && <DataRow label="QR credential" value={lot.qrId} mono />}
            <DataRow label="Created" value={lot.createdAt ? new Date(lot.createdAt).toLocaleString('en-IN') : '—'} />
          </div>
        </div>
      </Reveal>

      {lot.qrId && (
        <Reveal delay={40}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <RotatingQr
              qrId={lot.qrId}
              title="Production lot QR · rotating code"
              hint="The QR is fixed; the code rotates every 2 seconds and is verified when the lot changes hands."
            />
          </div>
        </Reveal>
      )}

      {lot.status !== 'BUNDLED' && (
        <Reveal delay={70}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Create bundles" />
            <div className="grid-form">
              <Field label="Bundle type">
                <select className="select" value={bundleType} onChange={(e) => setBundleType(e.target.value)}>
                  <option value="CARTON">Carton</option>
                  <option value="BOX">Box</option>
                  <option value="PALLET">Pallet</option>
                </select>
              </Field>
              <Field label="Count" hint="Each bundle receives its own QR credential.">
                <input className="input" type="number" value={bundleCount} onChange={(e) => setBundleCount(e.target.value)} />
              </Field>
            </div>
            <Button onClick={() => setShowBundle(true)} fullWidth icon="box">
              Create bundles · PIN required
            </Button>
          </div>
        </Reveal>
      )}

      {lot.bundles && lot.bundles.length > 0 && (
        <Reveal delay={130}>
          <div className="card card-pad">
            <SectionHeader title={`Bundles (${lot.bundles.length})`} />
            <div className="stack">
              {lot.bundles.map((b, i) => (
                <div key={b.bundleId} className="row" style={{ animation: `fadeUp .24s ${Math.min(i, 6) * 40}ms both` }}>
                  <div className="row-main">
                    <div className="row-id">{b.bundleId}</div>
                    <div className="row-sub">
                      {b.bundleType} · {b.quantity} {b.unit}
                    </div>
                    {b.qrId && <QrThumb qrId={b.qrId} size={44} />}
                  </div>
                  <div className="row-side">
                    <StatusBadge status={b.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      <PinConfirm
        open={showBundle}
        title="Create bundles"
        subtitle={`Create ${bundleCount} ${bundleType.toLowerCase()} bundles. A QR credential is generated for each one.`}
        onConfirm={handleCreateBundle}
        onCancel={() => setShowBundle(false)}
        loading={creating}
      />
    </div>
  );
}
