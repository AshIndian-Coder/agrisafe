/**
 * Supplier bundle detail — the carrier hop.
 *
 * The supplier carries bundles between manufacturer and distributor (first
 * junction) and between distributor and retailer (second junction). Pickup is
 * scan-first: verify the previous holder's transfer OTP, scan the bundle QR,
 * confirm custody. Delivery hands the same QR onward to the next custodian.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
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
import type { Bundle, TraceEvent } from '../../types';

interface DistributorOption {
  uuid: string;
  name: string;
  email: string;
}

export function SupplierBundleDetailPage() {
  const navigate = useNavigate();
  const { bundleId } = useParams<{ bundleId: string }>();
  const myUuid = useAuthStore((s) => s.userUuid);
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);

  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [distributors, setDistributors] = useState<DistributorOption[]>([]);
  const [targetDistributor, setTargetDistributor] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<ScanVerification | null>(null);
  const [otpDone, setOtpDone] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [issuedOtp, setIssuedOtp] = useState<{ otp: string; expiresAt: string } | null>(null);
  const [handedTo, setHandedTo] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = async () => {
    if (!bundleId) return;
    setLoading(true);
    setError(null);
    try {
      const [b, tr] = await Promise.all([
        api.get<Bundle>(`/suppliers/bundles/${bundleId}`),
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
      .get<DistributorOption[]>('/suppliers/distributors')
      .then((ds) => setDistributors(ds || []))
      .catch(() => setDistributors([]));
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

  const assignedToMe = bundle.status === 'IN_TRANSIT' && bundle.currentCustodianUuid === myUuid;
  const inCustody = bundle.status === 'AT_SUPPLIER' && bundle.currentCustodianUuid === myUuid;

  const handleConfirmReceipt = async () => {
    if (!verified || gps.latitude == null || gps.longitude == null) return;
    setReceiving(true);
    setActionError(null);
    try {
      await api.post(`/suppliers/bundles/${bundle.bundleId}/receive`, {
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

  const handleDispatch = async () => {
    const receiver = bundle.nextDestinationUuid || targetDistributor;
    if (!receiver || gps.latitude == null || gps.longitude == null) return;
    setDispatching(true);
    setActionError(null);
    try {
      const released = await api.post<Bundle>(`/suppliers/bundles/${bundle.bundleId}/dispatch/${receiver}`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      setHandedTo(released.currentCustodianRole || 'receiver');
      // Issue the OTP the next custodian must verify before scanning.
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
      setActionError(err instanceof ApiError ? err.message : 'Could not dispatch bundle');
    } finally {
      setDispatching(false);
    }
  };

  const destinationLabel = bundle.nextDestinationUuid
    ? `the ${(bundle.nextDestinationRole || 'next receiver').replace(/_/g, ' ').toLowerCase()} routed by the distributor`
    : 'a distribution centre';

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
            {bundle.currentCustodianRole && (
              <DataRow label="Held by" value={bundle.currentCustodianRole.replace(/_/g, ' ').toLowerCase()} />
            )}
            {bundle.nextDestinationUuid && (
              <DataRow label="Next stop" value={(bundle.nextDestinationRole || 'receiver').replace(/_/g, ' ')} />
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

      {assignedToMe && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Pick up bundle" />
            {!verified ? (
              <>
                <div className="hint" style={{ marginBottom: 12 }}>
                  Enter the transfer OTP from the previous holder first, then scan the QR on
                  the bundle. Location must be on — you'll be asked to switch it on if it isn't.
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
                    QR verified for {bundle.bundleId}. Confirm pickup to stamp custody at
                    your current location.
                  </span>
                </Note>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <Button variant="secondary" onClick={() => setVerified(null)} disabled={receiving}>
                    Rescan
                  </Button>
                  <Button onClick={() => void handleConfirmReceipt()} loading={receiving} fullWidth size="lg" icon="check">
                    Confirm pickup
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
              title="Your carrier QR"
              hint="Stick this QR on the bundle. The next custodian scans it on arrival."
              size={150}
            />
          </div>
        </Reveal>
      )}

      {/* Also rendered right after a handover: the bundle has left this
          carrier's custody, but the OTP for the next custodian must stay
          visible until they take it. */}
      {(inCustody || handedTo) && (
        <Reveal delay={100}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Deliver onward" />
            {handedTo ? (
              <Note tone="ok">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="check" size={15} />
                  Handed over to the {handedTo.replace(/_/g, ' ').toLowerCase()}. They scan your QR to take custody.
                </span>
              </Note>
            ) : (
              <>
                {bundle.nextDestinationUuid ? (
                  <Note tone="info">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Icon name="truck" size={15} />
                      <span>Deliver to {destinationLabel}.</span>
                    </span>
                  </Note>
                ) : (
                  <Field label="Distribution centre" required hint="The centre receiving this bundle.">
                    <select
                      className="select"
                      value={targetDistributor}
                      onChange={(e) => setTargetDistributor(e.target.value)}
                    >
                      <option value="">Select a distribution centre</option>
                      {distributors.map((d) => (
                        <option key={d.uuid} value={d.uuid}>
                          {d.name || d.email || d.uuid}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Button
                  onClick={() => void handleDispatch()}
                  loading={dispatching}
                  disabled={!(bundle.nextDestinationUuid || targetDistributor) || gps.latitude == null || gps.longitude == null}
                  fullWidth
                  size="lg"
                  icon="truck"
                  style={{ marginTop: 12 }}
                >
                  Dispatch bundle
                </Button>
                {gps.latitude == null && (
                  <div className="hint" style={{ marginTop: 8 }}>
                    Location must be on to dispatch — the handover is stamped where it happens.
                  </div>
                )}
              </>
            )}
            {issuedOtp && IssuedOtpCard(issuedOtp.otp, issuedOtp.expiresAt)}
          </div>
        </Reveal>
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
