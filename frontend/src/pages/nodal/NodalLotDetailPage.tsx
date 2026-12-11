/**
 * Nodal centre lot detail — split a lot into packages.
 * The split writes a permanent lineage event, so a PIN is required.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, Field, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { RotatingQr, QrThumb } from '../../components/qr/RotatingQr';
import { Icon } from '../../components/icons';
import type { Lot, Package } from '../../types';

export function NodalLotDetailPage() {
  const navigate = useNavigate();
  const { lotId } = useParams<{ lotId: string }>();
  const [lot, setLot] = useState<Lot | null>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSplit, setShowSplit] = useState(false);
  const [splitQty, setSplitQty] = useState('');
  const [splitting, setSplitting] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);

  useEffect(() => {
    if (!lotId) return;
    setLoading(true);
    Promise.all([
      api.get<Lot>(`/lots/${lotId}`),
      api.get<Package[]>(`/nodal-centers/lots/${lotId}/packages`).catch(() => []),
    ])
      .then(([l, p]) => {
        setLot(l);
        setPackages(p || []);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load lot'))
      .finally(() => setLoading(false));
  }, [lotId]);

  const parsedQuantities = splitQty
    .split(',')
    .map((s) => parseFloat(s.trim()))
    .filter((n) => !isNaN(n) && n > 0);

  const splitTotal = parsedQuantities.reduce((sum, n) => sum + n, 0);
  const overSplit = lot ? splitTotal > lot.quantity : false;

  const suggestPacks = async () => {
    if (!lotId) return;
    setPlanLoading(true);
    try {
      const plan = await api.get<number[]>(`/nodal-centers/lots/${lotId}/packaging-plan`);
      setSplitQty((plan || []).join(', '));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not build a packaging plan');
    } finally {
      setPlanLoading(false);
    }
  };

  const handleSplit = async () => {
    if (!lotId || !splitQty) return;
    setSplitting(true);
    try {
      await api.post(`/nodal-centers/lots/${lotId}/split`, {
        body: { quantities: parsedQuantities, packageType: 'STANDARD' },
      });
      setShowSplit(false);
      const p = await api.get<Package[]>(`/nodal-centers/lots/${lotId}/packages`);
      setPackages(p || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Split failed');
    } finally {
      setSplitting(false);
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
            <DataRow label="Packages created" value={packages.length} />
            {lot.qrId && <DataRow label="QR credential" value={lot.qrId} mono />}
          </div>
        </div>
      </Reveal>

      {lot.qrId && (
        <Reveal delay={40}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <RotatingQr
              qrId={lot.qrId}
              title="Lot QR · rotating code"
              hint="Scan this at the desk. The code under the QR rotates every 2 seconds."
            />
          </div>
        </Reveal>
      )}

      {(lot.status === 'AT_NODAL_CENTER' || lot.status === 'ACCEPTED') && (
        <Reveal delay={70}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Split into packages" />
            <Field
              label="Package quantities"
              required
              hint={
                splitQty
                  ? overSplit
                    ? `That is ${splitTotal - lot.quantity} more than the lot holds (${lot.quantity}).`
                    : `Total ${splitTotal} of ${lot.quantity}.`
                  : `Comma-separated quantities that must sum to ${lot.quantity}.`
              }
            >
              <input
                className="input input-mono"
                value={splitQty}
                onChange={(e) => setSplitQty(e.target.value)}
                placeholder="100, 50, 50"
              />
              <div style={{ marginTop: 8 }}>
                <Button variant="secondary" size="sm" onClick={suggestPacks} loading={planLoading} icon="blocks">
                  Suggest standard packs
                </Button>
              </div>
            </Field>

            {overSplit && (
              <div className="note note-danger" style={{ marginBottom: 14 }}>
                The package quantities cannot exceed the lot quantity.
              </div>
            )}

            <Button onClick={() => setShowSplit(true)} disabled={!parsedQuantities.length || overSplit} fullWidth icon="blocks">
              Split lot into packages
            </Button>
          </div>
        </Reveal>
      )}

      {packages.length > 0 && (
        <Reveal delay={130}>
          <div className="card card-pad">
            <SectionHeader title={`Packages (${packages.length})`} />
            <div className="stack">
              {packages.map((pkg, i) => (
                <div key={pkg.packageId} className="row" style={{ animation: `fadeUp .24s ${Math.min(i, 6) * 40}ms both` }}>
                  <div className="row-main">
                    <div className="row-id">{pkg.packageId}</div>
                    <div className="row-sub">
                      {pkg.quantity} {pkg.unit || 'units'} · {pkg.packageType || 'Standard'}
                    </div>
                    {pkg.qrId && <QrThumb qrId={pkg.qrId} size={40} />}
                  </div>
                  <div className="row-side">
                    <StatusBadge status={pkg.status} />
                    {pkg.qrId && <Icon name="scan" size={15} style={{ color: '#98a091' }} />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      <PinConfirm
        open={showSplit}
        title="Split lot"
        subtitle={`Split lot ${lotId} into ${parsedQuantities.length} package${parsedQuantities.length === 1 ? '' : 's'}. This writes a permanent lineage event.`}
        onConfirm={handleSplit}
        onCancel={() => setShowSplit(false)}
        loading={splitting}
      />
    </div>
  );
}
