/**
 * Nodal centre lot detail — split a lot into packages.
 * The split writes a permanent lineage event, so a PIN is required.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, Field, SectionHeader, Note } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { RotatingQr, QrThumb } from '../../components/qr/RotatingQr';
import { Icon } from '../../components/icons';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import { ScanQrButton, type ScanVerification } from '../../components/qr/ScanQrFlow';
import { OtpGate, TripOtpGate } from '../../components/qr/TransferOtp';
import type { DestinationOption, Lot, Package } from '../../types';

export function NodalLotDetailPage() {
  const navigate = useNavigate();
  const { lotId } = useParams<{ lotId: string }>();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);
  const [lot, setLot] = useState<Lot | null>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSplit, setShowSplit] = useState(false);
  const [splitQty, setSplitQty] = useState('');
  const [splitting, setSplitting] = useState(false);
  const [otpDone, setOtpDone] = useState(false);
  const [verified, setVerified] = useState<ScanVerification | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [destOptions, setDestOptions] = useState<DestinationOption[]>([]);
  const [selectedDest, setSelectedDest] = useState('');
  const [destSaving, setDestSaving] = useState(false);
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
        setOtpDone(!!l.tripOtpVerified);
        setSelectedDest(l.destinationManufacturerUuid ?? '');
        if (l.status === 'AT_NODAL_CENTER' || l.status === 'PACKAGED') {
          void api
            .get<DestinationOption[]>(`/nodal-centers/lots/${lotId}/destination-options`)
            .then((opts) => setDestOptions(opts || []))
            .catch(() => {
              setDestOptions([]);
              setError('Could not load destination plants. Check that the backend is running, then reload.');
            });
        }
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
        query: {
          ...(gps.latitude != null ? { latitude: String(gps.latitude) } : {}),
          ...(gps.longitude != null ? { longitude: String(gps.longitude) } : {}),
          ...(placeName ? { locationName: placeName } : {}),
        },
        body: { quantities: parsedQuantities, packageType: 'STANDARD' },
      });
      setShowSplit(false);
      const p = await api.get<Package[]>(`/nodal-centers/lots/${lotId}/packages`);
      setPackages(p || []);
      // Generated packages (with their QRs) now live in Packed lots.
      navigate('/nodal/packed');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Split failed');
    } finally {
      setSplitting(false);
    }
  };

  const handleReceive = async () => {
    if (!lotId || !verified || gps.latitude == null || gps.longitude == null) return;
    setReceiving(true);
    setError(null);
    try {
      await api.post(`/lots/${lotId}/receive-at-nodal`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId: verified.qrId,
          // Fresh code at confirm time — the scan-time code expires in
          // seconds and was the cause of confirm failures.

          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      setVerified(null);
      const l = await api.get<Lot>(`/lots/${lotId}`);
      setLot(l);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not receive lot');
    } finally {
      setReceiving(false);
    }
  };

  const handleSetDestination = async () => {
    if (!lotId || !selectedDest) return;
    setDestSaving(true);
    setError(null);
    try {
      const updated = await api.post<Lot>(`/lots/${lotId}/destination`, {
        query: { manufacturerUuid: selectedDest },
      });
      setLot(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not set destination');
    } finally {
      setDestSaving(false);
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
            <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-ink)' }}>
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

      {lot.qrId && lot.status !== 'ACCEPTED' && (
        <Reveal delay={40}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <RotatingQr
              qrId={lot.qrId}
              title="Lot QR"
              hint="Show this QR at the next handover. The receiver scans it to record custody."
            />
          </div>
        </Reveal>
      )}

      {lot.status === 'ACCEPTED' && (
        <Reveal delay={50}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Receive from collecting agent" />
            <div className="hint" style={{ marginBottom: 12 }}>
              The collecting agent is carrying this lot to your centre. Verify the
              unified load OTP once (it covers every lot in the vehicle), then scan
              the QR on their screen. Location must be on.
            </div>
            {error && <ErrorBanner message={error} />}
            {!verified ? (
              <>
                {!otpDone && lot.tripId != null && (
                  <TripOtpGate tripId={lot.tripId} onVerified={() => setOtpDone(true)} />
                )}
                {!otpDone && lot.tripId == null && (
                  <OtpGate objectId={lot.lotId} onVerified={() => setOtpDone(true)} />
                )}
                {otpDone && (
                  <ScanQrButton
                    gps={gps}
                    expectedQrId={lot.qrId}
                    expectedLabel={`lot ${lot.lotId}`}
                    label="Scan agent QR"
                    fullWidth
                    size="lg"
                    onVerified={setVerified}
                  />
                )}
              </>
            ) : (
              <>
                <div className="scan-success">
                  <span className="scan-success-tick">
                    <Icon name="check" size={22} />
                  </span>
                  <div>
                    <div className="scan-success-title">You can open the lot now</div>
                    <div className="hint">
                      Agent QR verified for {lot.lotId}. Confirm to take the lot into
                      your centre — a fresh QR is generated for the split stage.
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <Button variant="secondary" onClick={() => setVerified(null)} disabled={receiving}>
                    Rescan
                  </Button>
                  <Button onClick={() => void handleReceive()} loading={receiving} fullWidth size="lg" icon="check">
                    Confirm receipt
                  </Button>
                </div>
              </>
            )}
          </div>
        </Reveal>
      )}

      {lot.status === 'ACCEPTED' && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Generate packages" />
            <div className="data-list">
              <DataRow
                label="1. Load OTP verified"
                value={otpDone || lot.tripOtpVerified ? 'Done' : 'Pending'}
              />
              <DataRow label="2. Agent QR scanned" value={verified ? 'Done' : 'Pending'} />
              <DataRow label="3. Receipt confirmed" value="Pending" />
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              Packages can only be generated after the load OTP is verified, the
              agent's QR is scanned and receipt is confirmed above. The button
              unlocks itself the moment this lot is received.
            </div>
          </div>
        </Reveal>
      )}

      {lot.status === 'AT_NODAL_CENTER' && (
        <Reveal delay={65}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Destination manufacturer" />
            <div className="hint" style={{ marginBottom: 10 }}>
              Where is this lot headed? Set the plant now — every sub-lot generated
              below inherits this destination, a supplier is assigned to carry it,
              and the route is planned automatically: direct when the plant is
              within 200 km, relayed centre-to-centre (re-tested at every hop)
              beyond that.
            </div>
            {lot.destinationManufacturerUuid && (
              <Note tone="ok">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="check" size={15} />
                  Destination set: {lot.destinationCity || 'manufacturer plant'}
                  {destOptions.find((o) => o.manufacturerUuid === lot.destinationManufacturerUuid)?.routeSummary
                    ? ` · ${destOptions.find((o) => o.manufacturerUuid === lot.destinationManufacturerUuid)?.routeSummary}`
                    : ''}
                </span>
              </Note>
            )}
            {destOptions.length === 0 && (
              <div className="note note-warn" style={{ marginBottom: 10 }}>
                <div style={{ flex: 1 }}>
                  No manufacturer plants were returned by the server. If a plant was
                  just registered, restart the backend so it picks it up, then retry.
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setDestOptions([]);
                    void api
                      .get<DestinationOption[]>(`/nodal-centers/lots/${lotId}/destination-options`)
                      .then((opts) => setDestOptions(opts || []))
                      .catch(() => setError('Could not load destination plants. Check that the backend is running, then reload.'));
                  }}
                >
                  Retry
                </button>
              </div>
            )}
            <Field label="Manufacturer plant" required>
              <select
                className="select"
                value={selectedDest}
                onChange={(e) => setSelectedDest(e.target.value)}
              >
                <option value="">Select a manufacturer plant</option>
                {destOptions.map((o) => (
                  <option key={o.manufacturerUuid} value={o.manufacturerUuid} disabled={o.mode === 'UNMAPPED'}>
                    {o.name || o.email} — {o.city ?? 'location not set'}
                    {o.mode === 'UNMAPPED' ? ' (set the plant city)' : ''}
                    {o.distanceKm != null ? ` · ${o.distanceKm} km` : ''}
                    {o.mode && o.mode !== 'UNMAPPED' ? ` · ${o.mode === 'DIRECT' ? 'direct' : 'via relay hops'}` : ''}
                  </option>
                ))}
              </select>
            </Field>
            {selectedDest && destOptions.find((o) => o.manufacturerUuid === selectedDest)?.routeSummary && (
              <div className="hint">
                Planned route: {destOptions.find((o) => o.manufacturerUuid === selectedDest)?.routeSummary}
              </div>
            )}
            <Button
              onClick={() => void handleSetDestination()}
              loading={destSaving}
              disabled={!selectedDest || selectedDest === lot.destinationManufacturerUuid}
              icon="truck"
            >
              Set destination
            </Button>
          </div>
        </Reveal>
      )}

      {lot.status === 'AT_NODAL_CENTER' && (
        <Reveal delay={70}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Generate packages" />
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

            {!lot.destinationManufacturerUuid && (
              <div className="note note-warn">
                <div>
                  Set the destination manufacturer above first — packages can only be
                  generated once we know where this lot is headed.
                </div>
              </div>
            )}

            <Button onClick={() => setShowSplit(true)} disabled={!parsedQuantities.length || overSplit || !lot.destinationManufacturerUuid} fullWidth icon="blocks">
              Generate packages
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
                    {pkg.qrId && <Icon name="scan" size={15} style={{ color: 'var(--color-faint)' }} />}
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

