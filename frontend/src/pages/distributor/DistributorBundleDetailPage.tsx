/**
 * Distributor bundle detail.
 *
 * Receipt is by QR scan only (no PIN): scan the bundle QR — or any item QR
 * copy inside the bundle, which is identical — verify, and custody moves.
 * The same printed QR travels on: the retailer scans it after verifying the
 * distributor's transfer OTP.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, SectionHeader, Note, Field } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { QrCard } from '../../components/qr/RotatingQr';
import { LineagePanel } from '../../components/trace/LineagePanel';
import { ScanQrButton, type ScanVerification } from '../../components/qr/ScanQrFlow';
import { OtpGate, IssuedOtpCard } from '../../components/qr/TransferOtp';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { Bundle, IssuedOtp, TraceEvent } from '../../types';

interface RetailerOption {
  uuid: string;
  name: string;
  email: string;
}

export function DistributorBundleDetailPage() {
  const navigate = useNavigate();
  const { bundleId } = useParams<{ bundleId: string }>();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);

  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<ScanVerification | null>(null);
  const [otpDone, setOtpDone] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [retailers, setRetailers] = useState<RetailerOption[]>([]);
  const [targetRetailer, setTargetRetailer] = useState('');
  const [releasing, setReleasing] = useState(false);
  const [issuedOtp, setIssuedOtp] = useState<IssuedOtp | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = async () => {
    if (!bundleId) return;
    setLoading(true);
    setError(null);
    try {
      const [b, tr] = await Promise.all([
        api.get<Bundle>(`/distributors/bundles/${bundleId}`),
        api.get<TraceEvent[]>(`/trace/BUNDLE/${bundleId}`).catch(() => [] as TraceEvent[]),
      ]);
      setBundle(b);
      setTrace(tr || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load bundle');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    api
      .get<RetailerOption[]>('/distributors/retailers')
      .then((rs) => setRetailers(rs || []))
      .catch(() => setRetailers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundleId]);

  if (loading) return <Spinner text="Loading bundle…" />;
  if (error)
    return (
      <div>
        <PageHeader title="Bundle" back={() => navigate(-1)} />
        <ErrorBanner message={error} onRetry={() => void load()} />
      </div>
    );
  if (!bundle) return null;

  const awaitingReceipt =
    bundle.status === 'BUNDLED' ||
    (bundle.status === 'IN_TRANSIT' && bundle.currentCustodianRole === 'DISTRIBUTOR_EMPLOYEE');
  const inCustody = bundle.status === 'AT_DISTRIBUTOR';

  const handleConfirmReceipt = async () => {
    if (!verified || gps.latitude == null || gps.longitude == null) return;
    setReceiving(true);
    setActionError(null);
    try {
      await api.post(`/distributors/bundles/${bundle.bundleId}/receive`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId: verified.qrId,

          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      setVerified(null);
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not record receipt');
    } finally {
      setReceiving(false);
    }
  };

  const handleRelease = async () => {
    if (!targetRetailer) return;
    setReleasing(true);
    setActionError(null);
    try {
      if (!bundle.distributorVerified) {
        await api.post(`/distributors/bundles/${bundle.bundleId}/verify`);
      }
      const released = await api.post<Bundle>(`/distributors/bundles/${bundle.bundleId}/dispatch/${targetRetailer}`, {
        query: {
          ...(gps.latitude != null ? { latitude: String(gps.latitude) } : {}),
          ...(gps.longitude != null ? { longitude: String(gps.longitude) } : {}),
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      // The next custodian is the supplier carrier (or the retailer when no
      // carrier is available). Issue the OTP they must verify before scanning.
      try {
        const otpRes = await api.post<{ otp: string; expiresAt: string }>('/transfers/otp', {
          body: {
            receiverUuid: released.currentCustodianUuid,
            objectType: 'BUNDLE',
            objectIds: [bundle.bundleId],
          },
        });
        setIssuedOtp(otpRes);
      } catch {
        /* dispatch succeeded; OTP issuance can be retried from the panel */
      }
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not release bundle');
    } finally {
      setReleasing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Bundle"
        subtitle={bundle.bundleId}
        back={() => navigate(-1)}
        action={<StatusBadge status={bundle.status} />}
      />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="data-list">
            <DataRow label="Type" value={bundle.bundleType} />
            <DataRow label="Quantity" value={`${bundle.quantity} ${bundle.unit}`} />
            <DataRow label="Manufacturing lot" value={bundle.manufacturerLotId} mono />
            <DataRow label="Distributor verified" value={bundle.distributorVerified ? 'Yes' : 'No'} />
            {bundle.currentCustodianRole && (
              <DataRow label="Held by" value={bundle.currentCustodianRole.replace(/_/g, ' ').toLowerCase()} />
            )}
          </div>
        </div>
      </Reveal>

      <LineagePanel manufacturerLotId={bundle.manufacturerLotId} />

      {bundle.quarantined && (
        <div className="note note-danger">
          <Icon name="alert" size={16} />
          <div>This bundle is quarantined and cannot move.</div>
        </div>
      )}
      {bundle.recalled && (
        <div className="note note-danger">
          <Icon name="alert" size={16} />
          <div>This bundle has been recalled.</div>
        </div>
      )}
      {actionError && <ErrorBanner message={actionError} />}

      {awaitingReceipt && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Receive bundle" />
            {!verified ? (
              <>
                <div className="hint" style={{ marginBottom: 12 }}>
                  Enter the {bundle.status === 'IN_TRANSIT' ? "manufacturer's" : "previous holder's"} transfer OTP first, then scan the QR on
                  the bundle. Location must be on — you'll be asked to switch it on
                  if it isn't.
                </div>
                {!otpDone && (
                  <OtpGate objectId={bundle.bundleId} onVerified={() => setOtpDone(true)} />
                )}
                {otpDone && (
                <ScanQrButton
                  gps={gps}
                  expectedQrId={bundle.qrId}
                  expectedLabel={`bundle ${bundle.bundleId}`}
                  label="Scan bundle QR"
                  fullWidth
                  size="lg"
                  disabled={bundle.quarantined || bundle.recalled}
                  onVerified={setVerified}
                />
                )}
              </>
            ) : (
              <>
                <Note tone="ok">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="check" size={15} />
                    QR verified for {bundle.bundleId}. Confirm receipt to stamp custody
                    at your current location.
                  </span>
                </Note>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <Button variant="secondary" onClick={() => setVerified(null)} disabled={receiving}>
                    Rescan
                  </Button>
                  <Button onClick={() => void handleConfirmReceipt()} loading={receiving} fullWidth size="lg" icon="check">
                    Confirm receipt
                  </Button>
                </div>
              </>
            )}
          </div>
        </Reveal>
      )}

      {inCustody && bundle.qrId && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <QrCard
              qrId={bundle.qrId}
              title="Bundle QR · hand to the retailer"
              hint="The printed QR is permanent. The retailer verifies your OTP and scans it on arrival."
              size={150}
            />
          </div>
        </Reveal>
      )}

      {inCustody && (
        <Reveal delay={100}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Release to retailer" />
            <Field label="Retailer" required hint="The store receiving this bundle.">
              <select
                className="select"
                value={targetRetailer}
                onChange={(e) => setTargetRetailer(e.target.value)}
              >
                <option value="">Select a retailer</option>
                {retailers.map((r) => (
                  <option key={r.uuid} value={r.uuid}>
                    {r.name || r.email || r.uuid}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              onClick={() => void handleRelease()}
              loading={releasing}
              disabled={!targetRetailer}
              fullWidth
              size="lg"
              icon="truck"
              style={{ marginTop: 12 }}
            >
              Verify &amp; release to retailer
            </Button>
            <div className="hint" style={{ marginTop: 8 }}>
              The bundle QR stays the same. The retailer verifies your OTP and scans it on arrival.
            </div>
          </div>
        </Reveal>
      )}

      {/* Kept outside the custody block: after dispatch the bundle leaves, but
          the retailer still needs the OTP to accept it. */}
      {issuedOtp && (
        <Reveal delay={110}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            {IssuedOtpCard(issuedOtp.otp, issuedOtp.expiresAt, issuedOtp.receiverName, issuedOtp.receiverEmail, issuedOtp.receiverRole)}
            <div className="hint" style={{ marginTop: 8 }}>
              Give this code to the retailer. They verify it, then scan the same bundle QR
              (the one the manufacturer printed) to accept it.
            </div>
          </div>
        </Reveal>
      )}

      {(bundle.status === 'IN_TRANSIT' || bundle.retailerReceived) && (
        <div style={{ marginBottom: 14 }}>
          <Note tone="ok">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon name="check" size={15} />
              {bundle.retailerReceived
                ? 'Handed over — the retailer has scanned your sticker QR and taken custody.'
                : 'Released — in transit to the retailer, who scans the same bundle QR on arrival.'}
            </span>
          </Note>
        </div>
      )}

      <Reveal delay={140}>
        <div className="card card-pad">
          <SectionHeader title="Traceability" />
          <TraceTimeline events={trace} />
        </div>
      </Reveal>
    </div>
  );
}
