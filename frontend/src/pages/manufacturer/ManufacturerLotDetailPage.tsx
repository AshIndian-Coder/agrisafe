/**
 * Manufacturing lot detail — lot facts and bundle creation.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, Field, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { QrThumb } from '../../components/qr/RotatingQr';
import { LineagePanel } from '../../components/trace/LineagePanel';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { Bundle, ManufacturerLot, TraceEvent } from '../../types';

export function ManufacturerLotDetailPage() {
  const navigate = useNavigate();
  const { lotId } = useParams<{ lotId: string }>();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);
  const [lot, setLot] = useState<ManufacturerLot | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showBundle, setShowBundle] = useState(false);
  const [bundleType, setBundleType] = useState('CARTON');
  // One by default: the old "10" default silently created ten bundles.
  const [bundleCount, setBundleCount] = useState('1');
  const [itemsPerBundle, setItemsPerBundle] = useState('1');
  const [showItemQr, setShowItemQr] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [bundleOtps, setBundleOtps] = useState<Record<string, string>>({});

  const bundleN = Math.max(0, parseInt(bundleCount, 10) || 0);
  const itemN = Math.max(0, parseInt(itemsPerBundle, 10) || 0);

  const dispatchBundle = async (bundleId: string) => {
    try {
      // Hand the bundle straight to a distribution centre...
      const dispatched = await api.post<Bundle>(`/manufacturers/bundles/${bundleId}/dispatch`, {
        query: {
          ...(gps.latitude != null ? { latitude: String(gps.latitude) } : {}),
          ...(gps.longitude != null ? { longitude: String(gps.longitude) } : {}),
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      // ...and issue the OTP the distributor must verify before scanning it.
      const res = await api.post<{ otp: string; receiverName?: string; receiverRole?: string }>('/transfers/otp', {
        body: {
          receiverUuid: dispatched.currentCustodianUuid,
          objectType: 'BUNDLE',
          objectIds: [bundleId],
        },
      });
      setBundleOtps((m) => ({
        ...m,
        [bundleId]: `${res.otp}${res.receiverName ? ` · for ${res.receiverName}` : ''}${
          res.receiverRole ? ` (${res.receiverRole.replace(/_/g, ' ').toLowerCase()})` : ''
        }`,
      }));
      if (lotId) {
        const updated = await api.get<ManufacturerLot>(`/manufacturers/lots/${lotId}`);
        setLot(updated);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not dispatch the bundle');
    }
  };

  useEffect(() => {
    if (!lotId) return;
    setLoading(true);
    Promise.all([
      api.get<ManufacturerLot>(`/manufacturers/lots/${lotId}`),
      api.get<TraceEvent[]>(`/trace/MANUFACTURER_LOT/${lotId}`).catch(() => [] as TraceEvent[]),
    ])
      .then(([l, tr]) => {
        setLot(l);
        setTrace(tr || []);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load lot'))
      .finally(() => setLoading(false));
  }, [lotId]);

  const handleCreateBundle = async () => {
    if (!lotId) return;
    setCreating(true);
    try {
      await api.post(`/manufacturers/lots/${lotId}/bundles`, {
        query: {
          bundleType,
          bundleCount,
          itemsPerBundle,
          ...(gps.latitude != null ? { latitude: String(gps.latitude) } : {}),
          ...(gps.longitude != null ? { longitude: String(gps.longitude) } : {}),
          ...(placeName ? { locationName: placeName } : {}),
        },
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
        <PageHeader title="Production batch" back={() => navigate(-1)} />
        <ErrorBanner message={error} />
      </div>
    );
  if (!lot) return null;

  return (
    <div>
      <PageHeader title="Production batch" subtitle={lot.manufacturerLotId} back={() => navigate(-1)} />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-ink)' }}>
              {lot.manufacturerLotId}
            </span>
            <StatusBadge status={lot.status} />
          </div>
          <div className="data-list">
            <DataRow label="Batch load" value={`${lot.productionQuantity} ${lot.unit || 'units'}`} />
            <DataRow label="Facility" value={lot.facilityName || '—'} />
            <DataRow label="Input sub-lots" value={lot.inputLotIds?.join(', ') || '—'} mono />
            {lot.qrId && <DataRow label="Batch QR" value={lot.qrId} mono />}
            <DataRow label="Created" value={lot.createdAt ? new Date(lot.createdAt).toLocaleString('en-IN') : '—'} />
          </div>
          <div className="hint" style={{ marginTop: 10 }}>
            One machine load = one batch. Bundles are children of this batch, and each
            item inside a bundle carries the static customer QR.
          </div>
        </div>
      </Reveal>

      <LineagePanel manufacturerLotId={lot.manufacturerLotId} />

      {!lot.recalled && (
        <Reveal delay={70}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title={lot.bundles && lot.bundles.length > 0 ? 'Create more bundles' : 'Create bundles'} />
            <div className="grid-form">
              <Field label="Bundle type">
                <select className="select" value={bundleType} onChange={(e) => setBundleType(e.target.value)}>
                  <option value="CARTON">Carton</option>
                  <option value="BOX">Box</option>
                  <option value="PALLET">Pallet</option>
                </select>
              </Field>
              <Field label="Bundles to make" hint="How many cartons / boxes this batch produces.">
                <input className="input" type="number" min="1" value={bundleCount}
                  onChange={(e) => setBundleCount(e.target.value)} />
              </Field>
              <Field label="Items per bundle" hint="Cans / sachets inside each bundle. They share one static item QR.">
                <input className="input" type="number" min="1" value={itemsPerBundle}
                  onChange={(e) => setItemsPerBundle(e.target.value)} />
              </Field>
            </div>
            <div className="hint" style={{ marginBottom: 12 }}>
              {bundleN > 0 && itemN > 0
                ? `This will create ${bundleN} bundle${bundleN === 1 ? '' : 's'}: each gets its own rotating QR, `
                  + `and the ${itemN} item${itemN === 1 ? '' : 's'} inside share one static customer QR.`
                : 'Enter at least one bundle and one item.'}
            </div>
            <Button onClick={() => setShowBundle(true)} fullWidth icon="box"
              disabled={bundleN < 1 || itemN < 1}>
              Create {bundleN > 0 ? bundleN : ''} bundle{bundleN === 1 ? '' : 's'} · PIN required
            </Button>
          </div>
        </Reveal>
      )}

      {lot.bundles && lot.bundles.length > 0 && (
        <Reveal delay={130}>
          <div className="card card-pad">
            <SectionHeader title={`Bundles in this batch (${lot.bundles.length})`} />
            <div className="hint" style={{ marginBottom: 10 }}>
              Each bundle points back to batch {lot.manufacturerLotId} and has its own
              rotating QR. The item QR is static: customers scan it any number of times
              until the product expires.
            </div>
            <div className="stack">
              {lot.bundles.map((b, i) => (
                <div key={b.bundleId} className="row" style={{ animation: `fadeUp .24s ${Math.min(i, 6) * 40}ms both` }}>
                  <div className="row-main">
                    <div className="row-id">{b.bundleId}</div>
                    <div className="row-sub">
                      {b.bundleType} · {b.quantity} {b.unit}
                    </div>
                    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginTop: 8, flexWrap: 'wrap' }}>
                      {b.qrId && (
                        <div style={{ textAlign: 'center' }}>
                          <QrThumb qrId={b.qrId} size={92} />
                          <div className="hint" style={{ marginTop: 4 }}>Bundle QR · rotating</div>
                        </div>
                      )}
                      {b.itemQrId && (
                        showItemQr[b.bundleId] ? (
                          <div style={{ textAlign: 'center' }}>
                            <QrThumb qrId={b.itemQrId} size={72} />
                            <div className="hint" style={{ marginTop: 4 }}>
                              Item QR · static · shared by {(b.items ?? []).length || 1} item{(b.items ?? []).length === 1 ? '' : 's'}
                            </div>
                          </div>
                        ) : (
                          <button type="button" className="btn btn-ghost btn-sm"
                            onClick={() => setShowItemQr((m) => ({ ...m, [b.bundleId]: true }))}>
                            Show item QR ({(b.items ?? []).length || 1})
                          </button>
                        )
                      )}
                    </div>
                    {bundleOtps[b.bundleId] && (
                      <div className="hint-mono" style={{ marginTop: 6 }}>
                        Transfer OTP for distributor: {bundleOtps[b.bundleId]}
                      </div>
                    )}
                  </div>
                  <div className="row-side">
                    <StatusBadge status={b.status} />
                    {b.status === 'BUNDLED' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon="truck"
                        onClick={() => void dispatchBundle(b.bundleId)}
                      >
                        Dispatch to distributor
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      {trace.length > 0 && (
        <Reveal delay={160}>
          <div className="card card-pad" style={{ marginTop: 14 }}>
            <SectionHeader title="Batch traceability" />
            <TraceTimeline events={trace} />
          </div>
        </Reveal>
      )}

      <PinConfirm
        open={showBundle}
        title="Create bundles"
        subtitle={`Create ${bundleN} ${bundleType.toLowerCase()} bundle${bundleN === 1 ? '' : 's'} of ${itemN} item${itemN === 1 ? '' : 's'} each.`}
        onConfirm={handleCreateBundle}
        onCancel={() => setShowBundle(false)}
        loading={creating}
      />
    </div>
  );
}

