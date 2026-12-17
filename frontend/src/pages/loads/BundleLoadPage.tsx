/**
 * One bundle load, for every party that touches it.
 *
 * The load is the bulk layer over individual bundle custody: one load QR and
 * one transfer OTP. Supplier groups bundles -> distributor receives the load;
 * distributor groups bundles for a retailer -> carrier receives -> carrier
 * delivers -> retailer accepts the load, then scans each bundle.
 */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, SectionHeader, Note, Field } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { QrCard } from '../../components/qr/RotatingQr';
import { ScanQrButton, type ScanVerification } from '../../components/qr/ScanQrFlow';
import { OtpGate, IssuedOtpCard } from '../../components/qr/TransferOtp';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { BundleLoad, IssuedOtp } from '../../types';

interface Option {
  uuid: string;
  name: string;
  email: string;
}

export function BundleLoadPage() {
  const { loadId } = useParams<{ loadId: string }>();
  const navigate = useNavigate();
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);
  const userType = useAuthStore((s) => s.userType);
  const userUuid = useAuthStore((s) => s.userUuid);

  const desk = userType === 'SUPPLIER'
    ? 'suppliers'
    : userType === 'DISTRIBUTOR_EMPLOYEE'
      ? 'distributors'
      : userType === 'RETAILER'
        ? 'retailers'
        : null;

  const [load, setLoad] = useState<BundleLoad | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<ScanVerification | null>(null);
  const [otpDone, setOtpDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issuedOtp, setIssuedOtp] = useState<IssuedOtp | null>(null);
  const [distributors, setDistributors] = useState<Option[]>([]);
  const [targetDistributor, setTargetDistributor] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!loadId || !desk) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<BundleLoad>(`/${desk}/loads/${loadId}`);
      setLoad(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load the bundle load');
    } finally {
      setLoading(false);
    }
  }, [loadId, desk]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (userType !== 'SUPPLIER') return;
    api
      .get<Option[]>('/suppliers/distributors')
      .then((d) => setDistributors(d || []))
      .catch(() => setDistributors([]));
  }, [userType]);

  const issueOtp = async (id: string, receiverUuid?: string) => {
    if (!receiverUuid) return;
    try {
      const res = await api.post<{ otp: string; expiresAt: string }>('/transfers/otp', {
        body: { receiverUuid, objectType: 'BUNDLE_LOAD', objectIds: [id] },
      });
      setIssuedOtp(res);
    } catch {
      /* dispatch succeeded; the OTP can be reissued from the panel */
    }
  };

  const handleDispatchSupplier = async () => {
    if (!load || !targetDistributor) return;
    setBusy(true);
    setActionError(null);
    try {
      const updated = await api.post<BundleLoad>(`/suppliers/loads/${load.loadId}/dispatch/${targetDistributor}`, {
        query: {
          ...(gps.latitude != null ? { latitude: String(gps.latitude) } : {}),
          ...(gps.longitude != null ? { longitude: String(gps.longitude) } : {}),
          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      setLoad(updated);
      await issueOtp(updated.loadId, updated.receiverUuid);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not dispatch the load');
    } finally {
      setBusy(false);
    }
  };

  const receivePath = userType === 'RETAILER'
    ? `/retailers/loads/${loadId}/accept`
    : `/${desk}/loads/${loadId}/receive`;

  const handleReceive = async () => {
    if (!verified || gps.latitude == null || gps.longitude == null) return;
    setBusy(true);
    setActionError(null);
    try {
      await api.post(receivePath, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId: verified.qrId,

          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      setVerified(null);
      setOtpDone(false);
      await loadData();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not receive the load');
    } finally {
      setBusy(false);
    }
  };

  if (!desk) {
    return (
      <div>
        <PageHeader title="Bundle load" back={() => navigate(-1)} />
        <ErrorBanner message="Only a supplier, distribution centre or retailer can open a bundle load." />
      </div>
    );
  }
  if (loading) return <Spinner text="Loading bundle load…" />;
  if (error) {
    return (
      <div>
        <PageHeader title="Bundle load" back={() => navigate(-1)} />
        <ErrorBanner message={error} onRetry={() => void loadData()} />
      </div>
    );
  }
  if (!load) return null;

  const isCreator = load.createdByUuid === userUuid;
  const canDispatchA = userType === 'SUPPLIER' && isCreator
    && load.status === 'OPEN' && load.leg === 'SUPPLIER_TO_DISTRIBUTOR';
  const canReceiveA = userType === 'DISTRIBUTOR_EMPLOYEE'
    && load.status === 'IN_TRANSIT' && load.leg === 'SUPPLIER_TO_DISTRIBUTOR'
    && load.receiverUuid === userUuid;
  const canAcceptLoad = userType === 'RETAILER'
    && load.status === 'IN_TRANSIT_TO_RETAILER' && load.receiverUuid === userUuid;
  const canReceive = canReceiveA || canAcceptLoad;
  const showBundleScans = userType === 'RETAILER' && load.status === 'RECEIVED';

  const bundlePath = userType === 'RETAILER'
    ? (id: string) => `/retailer/bundles/${id}?load=${encodeURIComponent(load.loadId)}`
    : userType === 'DISTRIBUTOR_EMPLOYEE'
      ? (id: string) => `/distributor/bundles/${id}`
      : (id: string) => `/supplier/bundles/${id}`;

  return (
    <div>
      <PageHeader
        title="Bundle load"
        subtitle={load.loadId}
        back={() => navigate(-1)}
        action={<StatusBadge status={load.status} />}
      />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="data-list">
            <DataRow label="Bundles" value={String(load.totalBundles)} />
            <DataRow label="Leg" value={load.leg === 'SUPPLIER_TO_DISTRIBUTOR' ? 'Supplier → distribution centre' : 'Distribution centre → retailer'} />
            {load.capacityKg != null && <DataRow label="Carrier capacity" value={`${load.capacityKg} kg`} />}
            {load.receiverRole && <DataRow label="Receiver" value={load.receiverRole.replace(/_/g, ' ')} />}
            {load.createdAt && <DataRow label="Created" value={new Date(load.createdAt).toLocaleString('en-IN')} />}
          </div>
        </div>
      </Reveal>

      {load.qrId && (
        <Reveal delay={40}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <QrCard
              qrId={load.qrId}
              title="Load QR · one code for every bundle"
              hint="The printed QR is permanent. The secret behind it rotates at each handover."
              size={150}
            />
          </div>
        </Reveal>
      )}

      {actionError && <ErrorBanner message={actionError} />}

      {issuedOtp && (
        <Reveal delay={50}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            {IssuedOtpCard(issuedOtp.otp, issuedOtp.expiresAt, issuedOtp.receiverName, issuedOtp.receiverEmail, issuedOtp.receiverRole)}
          </div>
        </Reveal>
      )}

      {canDispatchA && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Hand the load to a distribution centre" />
            <Field label="Distribution centre" required>
              <select className="select" value={targetDistributor} onChange={(e) => setTargetDistributor(e.target.value)}>
                <option value="">Select a distribution centre</option>
                {distributors.map((d) => (
                  <option key={d.uuid} value={d.uuid}>{d.name || d.email || d.uuid}</option>
                ))}
              </select>
            </Field>
            <Button
              onClick={() => void handleDispatchSupplier()}
              loading={busy}
              disabled={!targetDistributor}
              fullWidth
              size="lg"
              icon="truck"
              style={{ marginTop: 12 }}
            >
              Dispatch load
            </Button>
          </div>
        </Reveal>
      )}

      {canReceive && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title={canAcceptLoad ? 'Accept the load' : 'Receive the load'} />
            {!verified ? (
              <>
                <div className="hint" style={{ marginBottom: 12 }}>
                  Enter the load OTP first, then scan the load QR. One code covers every bundle in this load.
                </div>
                {!otpDone && <OtpGate objectId={load.loadId} onVerified={() => setOtpDone(true)} />}
                {otpDone && (
                  <ScanQrButton
                    gps={gps}
                    expectedQrId={load.qrId}
                    expectedLabel={`load ${load.loadId}`}
                    label="Scan load QR"
                    fullWidth
                    size="lg"
                    onVerified={setVerified}
                  />
                )}
              </>
            ) : (
              <>
                <Note tone="ok">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="check" size={15} />
                    Load QR verified. Confirm to stamp the whole load at your location.
                  </span>
                </Note>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <Button variant="secondary" onClick={() => setVerified(null)} disabled={busy}>
                    Rescan
                  </Button>
                  <Button onClick={() => void handleReceive()} loading={busy} fullWidth size="lg" icon="check">
                    {canAcceptLoad ? 'Accept load' : 'Confirm receipt'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </Reveal>
      )}

      {showBundleScans && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Scan each bundle into inventory" />
            <div className="hint" style={{ marginBottom: 10 }}>
              The load is accepted. Open each bundle and scan its QR to complete the receipt.
            </div>
            <div className="stack">
              {load.bundles.map((b) => (
                <div key={b.bundleId} className="row">
                  <div className="row-main">
                    <div className="row-id">{b.bundleId}</div>
                    <div className="row-sub">{b.bundleType} · {b.quantity} {b.unit}</div>
                  </div>
                  <div className="row-side">
                    <StatusBadge status={b.status} />
                    <Button size="sm" variant="secondary" icon="scan" onClick={() => navigate(bundlePath(b.bundleId))}>
                      Scan
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      {load.bundles.length > 0 && !showBundleScans && (
        <Reveal delay={80}>
          <div className="card card-pad">
            <SectionHeader title={`Bundles in this load (${load.bundles.length})`} />
            <div className="stack">
              {load.bundles.map((b) => (
                <div key={b.bundleId} className="row">
                  <div className="row-main">
                    <div className="row-id">{b.bundleId}</div>
                    <div className="row-sub">{b.bundleType} · {b.quantity} {b.unit} · batch {b.manufacturerLotId}</div>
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
    </div>
  );
}
