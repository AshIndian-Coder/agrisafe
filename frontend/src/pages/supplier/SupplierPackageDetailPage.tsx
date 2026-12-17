/**
 * Supplier package detail — lineage from the parent lot, then custody by
 * scanning the package QR (the nodal centre holds the physical code).
 * No PIN, no manual code entry: scan → verify → take custody.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, SectionHeader, Note, Field } from '../../components/common/UI';
import { IssuedOtpCard } from '../../components/qr/TransferOtp';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { Lot, Package, TraceEvent } from '../../types';

export function SupplierPackageDetailPage() {
  const navigate = useNavigate();
  const { packageId } = useParams<{ packageId: string }>();
  const myUuid = useAuthStore((s) => s.userUuid);
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);

  const [pkg, setPkg] = useState<Package | null>(null);
  const [lot, setLot] = useState<Lot | null>(null);
  const [siblings, setSiblings] = useState<Package[]>([]);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [taking, setTaking] = useState(false);
  const [takeError, setTakeError] = useState<string | null>(null);
  const [manufacturers, setManufacturers] = useState<Array<{ uuid: string; name: string; email: string }>>([]);
  const [targetManufacturer, setTargetManufacturer] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [dispatched, setDispatched] = useState(false);
  const [issuedOtp, setIssuedOtp] = useState<{
    otp: string;
    expiresAt?: string;
    receiverName?: string;
    receiverEmail?: string;
    receiverRole?: string;
  } | null>(null);

  const load = async () => {
    if (!packageId) return;
    setLoading(true);
    setError(null);
    try {
      const p = await api.get<Package>(`/suppliers/packages/${packageId}`);
      setPkg(p);
      const [l, sibs, tr] = await Promise.all([
        api.get<Lot>(`/lots/${p.lotId}`).catch(() => null),
        api.get<Package[]>(`/suppliers/lots/${p.lotId}/packages`).catch(() => []),
        api.get<TraceEvent[]>(`/trace/PACKAGE/${p.packageId}`).catch(() => []),
      ]);
      setLot(l);
      setSiblings(sibs || []);
      setTrace(tr || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load package');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    api
      .get<Array<{ uuid: string; name: string; email: string }>>('/suppliers/manufacturers')
      .then((ms) => setManufacturers(ms || []))
      .catch(() => setManufacturers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  if (loading) return <Spinner text="Loading package…" />;
  if (error)
    return (
      <div>
        <PageHeader title="Package" back={() => navigate(-1)} />
        <ErrorBanner message={error} onRetry={() => void load()} />
      </div>
    );
  if (!pkg) return null;

  const inMyCustody = !!myUuid && pkg.currentCustodianUuid === myUuid;
  const canTake = pkg.status === 'AT_NODAL_CENTER' && !inMyCustody;
  const siblingIndex = siblings.findIndex((s) => s.packageId === pkg.packageId);

  const handleTake = async () => {
    if (gps.latitude == null || gps.longitude == null) return;
    setTaking(true);
    setTakeError(null);
    try {
      await api.post(`/suppliers/packages/${pkg.packageId}/receive`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      navigate('/supplier');
    } catch (err) {
      setTakeError(err instanceof ApiError ? err.message : 'Could not take custody');
    } finally {
      setTaking(false);
    }
  };

  /** Issue a fresh OTP for the current receiver (the old one may have expired). */
  const reissueOtp = async () => {
    if (!pkg.currentCustodianUuid) return;
    setTakeError(null);
    try {
      const otpRes = await api.post<{
        otp: string;
        expiresAt?: string;
        receiverName?: string;
        receiverEmail?: string;
        receiverRole?: string;
      }>('/transfers/otp', {
        body: {
          receiverUuid: pkg.currentCustodianUuid,
          objectType: 'PACKAGE',
          objectIds: [pkg.packageId],
        },
      });
      setIssuedOtp(otpRes);
    } catch (err) {
      setTakeError(err instanceof ApiError ? err.message : 'Could not issue a new OTP');
    }
  };

  const handleDispatch = async () => {
    const effectiveManufacturer = pkg.destinationManufacturerUuid || targetManufacturer;
    if (!effectiveManufacturer || gps.latitude == null || gps.longitude == null) return;
    setDispatching(true);
    setTakeError(null);
    try {
      const res = await api.post<Package>(`/suppliers/packages/${pkg.packageId}/dispatch-next`, {
        query: {
          manufacturerUuid: effectiveManufacturer,
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      setPkg(res);
      setDispatched(true);
      // Issue the transfer OTP for the person at the next node.
      try {
        const otpRes = await api.post<{
          otp: string;
          expiresAt?: string;
          receiverName?: string;
          receiverEmail?: string;
          receiverRole?: string;
        }>('/transfers/otp', {
          body: {
            receiverUuid: res.currentCustodianUuid,
            objectType: 'PACKAGE',
            objectIds: [pkg.packageId],
          },
        });
        setIssuedOtp(otpRes);
      } catch {
        /* QR still dispatched; OTP can be issued from the retry below */
      }
    } catch (err) {
      setTakeError(err instanceof ApiError ? err.message : 'Could not dispatch package');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div>
      <PageHeader title="Package" subtitle={pkg.packageId} back={() => navigate(-1)} action={<StatusBadge status={pkg.status} />} />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="data-list">
            <DataRow label="Quantity" value={`${pkg.quantity} ${pkg.unit || 'units'}`} />
            <DataRow label="Package type" value={pkg.packageType || 'Standard'} />
            <DataRow label="Parent lot" value={pkg.lotId} mono />
            {siblings.length > 0 && siblingIndex >= 0 && (
              <DataRow label="Lineage" value={`Offspring ${siblingIndex + 1} of ${siblings.length} from ${pkg.lotId}`} />
            )}
            {pkg.testingStatus && <DataRow label="Quality test" value={pkg.testingStatus.replace(/_/g, ' ')} />}
            {pkg.currentCustodianRole && (
              <DataRow label="Held by" value={pkg.currentCustodianRole.replace(/_/g, ' ').toLowerCase()} />
            )}
          </div>
          {lot?.originAddress && (
            <div className="hint" style={{ marginTop: 8 }}>
              <Icon name="pin" size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              Origin: {lot.originAddress}
            </div>
          )}
        </div>
      </Reveal>

      {pkg.quarantined && (
        <div className="note note-danger">
          <Icon name="alert" size={16} />
          <div>This package is quarantined and cannot be taken into custody.</div>
        </div>
      )}
      {pkg.recalled && (
        <div className="note note-danger">
          <Icon name="alert" size={16} />
          <div>This package has been recalled.</div>
        </div>
      )}

      {takeError && <ErrorBanner message={takeError} />}

      {canTake && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Take custody" />
            <div className="hint" style={{ marginBottom: 12 }}>
              As carrier you do not scan the package QR — it stays with the goods. Confirm custody
              at your current location; the receiver at the plant verifies your OTP.
            </div>
            <Button onClick={() => void handleTake()} loading={taking} fullWidth size="lg" icon="check"
              disabled={pkg.quarantined || pkg.recalled || gps.latitude == null}>
              Take custody
            </Button>
            {gps.latitude == null && (
              <div className="hint" style={{ marginTop: 8 }}>
                Location must be on to record the handover.
              </div>
            )}
          </div>
        </Reveal>
      )}

      {/* Rendered whenever a dispatch just happened: after dispatch the
          package leaves this supplier's custody, so gating on custody
          would unmount the QR/OTP card the instant it appears. */}
      {(dispatched || (inMyCustody && pkg.status === 'AT_SUPPLIER')) && (
        <Reveal delay={90}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Send onward" />
            {dispatched ? (
              <div>
                <div className="hint" style={{ marginBottom: 10 }}>
                  {pkg.relayDestinationId
                    ? `Relayed towards nodal centre ${pkg.relayDestinationId}. The centre at the next node verifies the OTP and re-tests the crop.`
                    : 'The manufacturer receives it at the plant: they verify the OTP, then scan the package QR.'}
                </div>
                {issuedOtp && IssuedOtpCard(
                  issuedOtp.otp,
                  issuedOtp.expiresAt,
                  issuedOtp.receiverName,
                  issuedOtp.receiverEmail,
                  issuedOtp.receiverRole,
                )}
                <Button variant="ghost" size="sm" icon="refresh" style={{ marginTop: 8 }}
                  onClick={() => void reissueOtp()}>
                  Issue a new OTP
                </Button>
              </div>
            ) : (
              <>
                {pkg.destinationManufacturerUuid ? (
                  <Note tone="info">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Icon name="truck" size={15} />
                      <span>
                        Destination set by the nodal centre:{' '}
                        <strong>{pkg.destinationCity || 'manufacturer plant'}</strong>
                        {pkg.routeSummary ? ` · ${pkg.routeSummary}` : ''}
                      </span>
                    </span>
                  </Note>
                ) : (
                  <Field label="Manufacturer" required hint="The plant receiving this package.">
                    <select
                      className="select"
                      value={targetManufacturer}
                      onChange={(e) => setTargetManufacturer(e.target.value)}
                    >
                      <option value="">Select a manufacturer</option>
                      {manufacturers.map((m) => (
                        <option key={m.uuid} value={m.uuid}>
                          {m.name || m.email || m.uuid}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Button
                  onClick={() => void handleDispatch()}
                  loading={dispatching}
                  disabled={!(pkg.destinationManufacturerUuid || targetManufacturer) || gps.latitude == null || gps.longitude == null}
                  fullWidth
                  size="lg"
                  icon="truck"
                  style={{ marginTop: 12 }}
                >
                  Dispatch to next node
                </Button>
                {gps.latitude == null && (
                  <div className="hint" style={{ marginTop: 8 }}>
                    Location must be on to dispatch — the handover is stamped where it happens.
                  </div>
                )}
              </>
            )}
          </div>
        </Reveal>
      )}

      {inMyCustody && pkg.status !== 'AT_SUPPLIER' && (
        <div style={{ marginBottom: 14 }}>
          <Note tone="ok">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon name="check" size={15} /> This package is in your custody.
            </span>
          </Note>
        </div>
      )}

      {siblings.length > 1 && (
        <Reveal delay={100}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title={`Siblings from ${pkg.lotId} (${siblings.length})`} />
            <div className="stack">
              {siblings.map((s) => (
                <div key={s.packageId} className="row">
                  <div className="row-main">
                    <div className="row-id">{s.packageId}</div>
                    <div className="row-sub">
                      {s.quantity} {s.unit || 'units'}
                      {s.packageId === pkg.packageId ? ' · this package' : ''}
                    </div>
                  </div>
                  <div className="row-side">
                    <StatusBadge status={s.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      <Reveal delay={140}>
        <div className="card card-pad">
          <SectionHeader title="Traceability" />
          <TraceTimeline events={trace} fallbackLocation={lot?.originAddress} />
        </div>
      </Reveal>
    </div>
  );
}
