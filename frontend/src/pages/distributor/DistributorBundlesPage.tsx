/**
 * Bundles at the distribution centre.
 *
 * Receive an incoming load (one OTP, one loader scan), then group any bundles
 * into a load for a retailer: the supplier carrier moves it, the retailer
 * accepts the load and scans each bundle. The manifest downloads as PDF/CSV.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, API_BASE_URL } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, Field, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { IssuedOtpCard } from '../../components/qr/TransferOtp';
import { useGps } from '../../hooks/useGps';
import type { Bundle, BundleLoad, IssuedOtp } from '../../types';

interface RetailerOption {
  uuid: string;
  name: string;
  email: string;
}

export function DistributorBundlesPage() {
  const navigate = useNavigate();
  const gps = useGps();
  const token = useAuthStore((s) => s.accessToken);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loads, setLoads] = useState<BundleLoad[]>([]);
  const [retailers, setRetailers] = useState<RetailerOption[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [targetRetailer, setTargetRetailer] = useState('');
  const [issuedOtp, setIssuedOtp] = useState<IssuedOtp | null>(null);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState<'pdf' | 'csv' | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bs, ls, rs] = await Promise.all([
        api.get<Bundle[]>('/distributors/bundles/available'),
        api.get<BundleLoad[]>('/distributors/loads').catch(() => [] as BundleLoad[]),
        api.get<RetailerOption[]>('/distributors/retailers').catch(() => [] as RetailerOption[]),
      ]);
      setBundles(bs || []);
      setLoads(ls || []);
      setRetailers(rs || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load bundles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const eligible = bundles.filter((b) => b.status === 'AT_DISTRIBUTOR');

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  /** Group the selected bundles into one load for a retailer and hand it to the carrier. */
  const sendAsLoad = async () => {
    if (!targetRetailer || selected.size === 0) return;
    setSending(true);
    setError(null);
    setIssuedOtp(null);
    try {
      const load = await api.post<BundleLoad>('/distributors/loads/send', {
        body: { bundleIds: [...selected], retailerUuid: targetRetailer },
        query: {
          ...(gps.latitude != null ? { latitude: String(gps.latitude) } : {}),
          ...(gps.longitude != null ? { longitude: String(gps.longitude) } : {}),
        },
      });
      // The retailer receives the load directly: issue their OTP now.
      if (load.receiverUuid) {
        const res = await api.post<{ otp: string; expiresAt: string }>('/transfers/otp', {
          body: { receiverUuid: load.receiverUuid, objectType: 'BUNDLE_LOAD', objectIds: [load.loadId] },
        });
        setIssuedOtp(res);
      }
      setSelected(new Set());
      setTargetRetailer('');
      await fetchAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the load');
    } finally {
      setSending(false);
    }
  };

  /** Download the bundle load report (PDF for printing, CSV for Excel). */
  const downloadReport = async (format: 'pdf' | 'csv') => {
    setReporting(format);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/distributors/bundles/report?format=${format}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Report download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agrisafe-bundles.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download the report');
    } finally {
      setReporting(null);
    }
  };

  return (
    <div>
      <PageHeader title="Bundles" subtitle="Every bundle assigned to your distribution centre. Open one to scan and receive it." />

      <div className="flex-row" style={{ marginBottom: 14 }}>
        <Button variant="secondary" size="sm" icon="box" loading={reporting === 'pdf'} onClick={() => void downloadReport('pdf')}>
          Bundle report · PDF
        </Button>
        <Button variant="ghost" size="sm" icon="blocks" loading={reporting === 'csv'} onClick={() => void downloadReport('csv')}>
          Bundle report · Excel (CSV)
        </Button>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading bundles…" />}

      {!loading && eligible.length > 0 && (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <SectionHeader title={`Send bundles as a load (${selected.size} selected)`} />
          <div className="hint" style={{ marginBottom: 10 }}>
            Select bundles below, choose the retailer, and one load QR + one OTP covers the
            whole group. The retailer accepts the load and scans each bundle.
          </div>
          <Field label="Retailer" required>
            <select className="select" value={targetRetailer} onChange={(e) => setTargetRetailer(e.target.value)}>
              <option value="">Select a retailer</option>
              {retailers.map((r) => (
                <option key={r.uuid} value={r.uuid}>{r.name || r.email || r.uuid}</option>
              ))}
            </select>
          </Field>
          <Button
            onClick={() => void sendAsLoad()}
            loading={sending}
            disabled={selected.size === 0 || !targetRetailer}
            fullWidth
            size="lg"
            icon="truck"
            style={{ marginTop: 12 }}
          >
            Send {selected.size || ''} bundle{selected.size === 1 ? '' : 's'} to retailer
          </Button>
        </div>
      )}

      {issuedOtp && (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          {IssuedOtpCard(issuedOtp.otp, issuedOtp.expiresAt, issuedOtp.receiverName, issuedOtp.receiverEmail, issuedOtp.receiverRole)}
        </div>
      )}

      {!loading && bundles.length === 0 && (
        <EmptyState title="No bundles" description="No bundles are available right now." icon="truck" />
      )}

      {!loading && bundles.length > 0 && (
        <div className="stack">
          {bundles.map((b, i) => (
            <Reveal key={b.bundleId} delay={Math.min(i, 8) * 50}>
              <div
                className="row row-hover"
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/distributor/bundles/${b.bundleId}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/distributor/bundles/${b.bundleId}`)}
              >
                {b.status === 'AT_DISTRIBUTOR' && (
                  <input
                    type="checkbox"
                    checked={selected.has(b.bundleId)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggle(b.bundleId)}
                    aria-label={`Select bundle ${b.bundleId}`}
                    style={{ width: 18, height: 18, flex: 'none' }}
                  />
                )}
                <div className="row-main">
                  <div className="row-id">{b.bundleId}</div>
                  <div className="row-sub">
                    {b.bundleType} · {b.quantity} {b.unit} · from manufacturing lot {b.manufacturerLotId}
                  </div>
                </div>
                <div className="row-side">
                  <StatusBadge status={b.status} />
                  {b.distributorVerified && (
                    <span style={{ color: 'var(--color-success)' }}>
                      <Icon name="shield" size={15} />
                    </span>
                  )}
                  <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}

      <div className="section-title" style={{ marginTop: 22 }}>
        Loads
      </div>
      {loads.length === 0 ? (
        <EmptyState title="No loads" description="Loads you send or receive appear here." icon="truck" />
      ) : (
        <div className="stack">
          {loads.map((l, i) => (
            <Reveal key={l.loadId} delay={Math.min(i, 8) * 50}>
              <div
                className="row row-hover"
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/loads/${l.loadId}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/loads/${l.loadId}`)}
              >
                <div className="row-main">
                  <div className="row-id">{l.loadId}</div>
                  <div className="row-sub">
                    {l.totalBundles} bundle{l.totalBundles === 1 ? '' : 's'} ·{' '}
                    {l.leg === 'SUPPLIER_TO_DISTRIBUTOR' ? 'from supplier' : 'to retailer'}
                  </div>
                </div>
                <div className="row-side">
                  <StatusBadge status={l.status} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
