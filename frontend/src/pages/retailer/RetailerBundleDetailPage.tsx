/**
 * Retailer bundle detail — verify the distributor's transfer OTP, then scan
 * the bundle QR (or any item QR copy inside it) to take custody. No PIN, no
 * manual codes.
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, DataRow, Spinner, ErrorBanner, Button, SectionHeader, Note } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { ScanQrButton, type ScanVerification } from '../../components/qr/ScanQrFlow';
import { OtpGate } from '../../components/qr/TransferOtp';
import { QrCard } from '../../components/qr/RotatingQr';
import { LineagePanel } from '../../components/trace/LineagePanel';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import { useGps } from '../../hooks/useGps';
import { usePlaceName } from '../../hooks/usePlaceName';
import type { Bundle, TraceEvent } from '../../types';

export function RetailerBundleDetailPage() {
  const navigate = useNavigate();
  const { bundleId } = useParams<{ bundleId: string }>();
  const [searchParams] = useSearchParams();
  // Set when the bundle is scanned from an accepted load: the load OTP has
  // already been verified, so no per-bundle OTP is asked for.
  const viaLoadId = searchParams.get('load');
  const gps = useGps();
  const placeName = usePlaceName(gps.latitude, gps.longitude);

  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<ScanVerification | null>(null);
  const [otpDone, setOtpDone] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = async () => {
    if (!bundleId) return;
    setLoading(true);
    setError(null);
    try {
      const [b, tr] = await Promise.all([
        api.get<Bundle>(`/retailers/bundles/${bundleId}`),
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

  const handleConfirm = async () => {
    if (!verified || gps.latitude == null || gps.longitude == null) return;
    setReceiving(true);
    setActionError(null);
    try {
      await api.post(`/retailers/bundles/${bundle.bundleId}/receive`, {
        query: {
          latitude: String(gps.latitude),
          longitude: String(gps.longitude),
          qrId: verified.qrId,

          ...(placeName ? { locationName: placeName } : {}),
        },
      });
      navigate('/retailer/inventory');
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not record receipt');
    } finally {
      setReceiving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Bundle"
        subtitle={bundle.bundleId}
        back={() => navigate(-1)}
        action={<StatusBadge status={bundle.retailerReceived ? 'RECEIVED' : bundle.status} />}
      />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="data-list">
            <DataRow label="Type" value={bundle.bundleType} />
            <DataRow label="Quantity" value={`${bundle.quantity} ${bundle.unit}`} />
            <DataRow label="Manufacturing lot" value={bundle.manufacturerLotId} mono />
          </div>
        </div>
      </Reveal>

      <LineagePanel manufacturerLotId={bundle.manufacturerLotId} />

      {bundle.quarantined && (
        <div className="note note-danger">
          <Icon name="alert" size={16} />
          <div>This bundle is quarantined and cannot be received.</div>
        </div>
      )}
      {bundle.recalled && (
        <div className="note note-danger">
          <Icon name="alert" size={16} />
          <div>This bundle has been recalled.</div>
        </div>
      )}
      {actionError && <ErrorBanner message={actionError} />}

      {!bundle.retailerReceived && (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Receive bundle" />
            {!verified ? (
              <>
                <div className="hint" style={{ marginBottom: 12 }}>
                  {viaLoadId
                    ? `Load ${viaLoadId} is accepted. Scan this bundle's QR to complete its receipt.`
                    : "Enter the distributor's transfer OTP first, then scan the bundle QR. Location must be on — you'll be asked to switch it on first if it isn't."}
                </div>
                {!otpDone && !viaLoadId && (
                  <OtpGate objectId={bundle.bundleId} onVerified={() => setOtpDone(true)} />
                )}
                {(otpDone || viaLoadId) && (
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
                <div className="scan-success">
                  <span className="scan-success-tick">
                    <Icon name="check" size={22} />
                  </span>
                  <div>
                    <div className="scan-success-title">You can open the bundle now</div>
                    <div className="hint">
                      QR verified for {bundle.bundleId}. Opening it stamps custody at
                      your current location and moves the bundle into your inventory.
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <Button variant="secondary" onClick={() => setVerified(null)} disabled={receiving}>
                    Rescan
                  </Button>
                  <Button onClick={() => void handleConfirm()} loading={receiving} fullWidth size="lg" icon="check">
                    Open bundle
                  </Button>
                </div>
              </>
            )}
          </div>
        </Reveal>
      )}

      {bundle.retailerReceived && (
        <div style={{ marginBottom: 14 }}>
          <Note tone="ok">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon name="check" size={15} /> Received and ready for sale.
            </span>
          </Note>
        </div>
      )}

      {bundle.retailerReceived && bundle.itemQrId && (
        <Reveal delay={90}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Customer item QR" />
            <div className="hint" style={{ marginBottom: 10 }}>
              Static QR for the items inside this bundle. Customers scan it any number of
              times until expiry; it is never consumed.
            </div>
            <QrCard
              qrId={bundle.itemQrId}
              title="Item QR · static"
              hint="Customer scan only. Shows the trace and test analysis without participant details."
              size={150}
            />
          </div>
        </Reveal>
      )}

      <Reveal delay={120}>
        <div className="card card-pad">
          <SectionHeader title="Traceability" />
          <TraceTimeline events={trace} />
        </div>
      </Reveal>
    </div>
  );
}
