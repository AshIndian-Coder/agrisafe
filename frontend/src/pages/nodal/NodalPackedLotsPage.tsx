/**
 * Packed lots — every lot split into packages at a nodal centre.
 *
 * Each package (sack / can / drum) is a child sub-lot of its parent lot and
 * carries its own QR generated at packing time. The QR image shown here is
 * what the tester scans to start measuring, and what the supplier scans to
 * take custody — each package QR points back to its parent lot id.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { QrCard } from '../../components/qr/RotatingQr';
import type { DestinationOption, Package, PackedLot } from '../../types';

export function NodalPackedLotsPage() {
  const navigate = useNavigate();
  const [packed, setPacked] = useState<PackedLot[]>([]);
  const [blocked, setBlocked] = useState<Package[]>([]);
  const [destinations, setDestinations] = useState<DestinationOption[]>([]);
  const [destChoice, setDestChoice] = useState<Record<string, string>>({});
  const [destSavingId, setDestSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, dests, blockedPkgs] = await Promise.all([
        api.get<PackedLot[]>('/nodal-centers/packed-lots'),
        api.get<DestinationOption[]>('/nodal-centers/destinations').catch(() => [] as DestinationOption[]),
        api.get<Package[]>('/nodal-centers/blocked-packages').catch(() => [] as Package[]),
      ]);
      setPacked(data || []);
      setDestinations(dests || []);
      setBlocked(blockedPkgs || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load packed lots');
    } finally {
      setLoading(false);
    }
  };

  const setPackageDestination = async (packageId: string) => {
    const manufacturerUuid = destChoice[packageId];
    if (!manufacturerUuid) return;
    setDestSavingId(packageId);
    setError(null);
    try {
      await api.post(`/nodal-centers/packages/${packageId}/destination`, {
        query: { manufacturerUuid },
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not set destination');
    } finally {
      setDestSavingId(null);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Packed lots"
        subtitle="Packages generated from your lots. Each package QR is the child sub-lot of its parent lot — show it to the tester or supplier to scan."
        back={() => navigate('/nodal')}
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <Spinner text="Loading packed lots…" />}

      {!loading && blocked.length > 0 && (
        <Reveal>
          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <div className="section-title" style={{ marginBottom: 8 }}>
              Blocked at this centre ({blocked.length})
            </div>
            <div className="hint" style={{ marginBottom: 10 }}>
              These packages failed testing or are on hold and cannot move. They stay here
              until the government desk resolves them.
            </div>
            <div className="stack">
              {blocked.map((p) => (
                <div key={p.packageId} className="row">
                  <div className="row-main">
                    <div className="row-id">{p.packageId}</div>
                    <div className="row-sub">
                      {p.quantity} {p.unit || 'units'} · from lot {p.lotId}
                      {p.testingStatus ? ` · ${p.testingStatus.replace(/_/g, ' ').toLowerCase()}` : ''}
                      {p.nodalCenterId ? ` · ${p.nodalCenterId}` : ''}
                    </div>
                  </div>
                  <div className="row-side">
                    <span className="badge b-danger">
                      {p.quarantined ? 'QUARANTINED' : p.testingStatus}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      {!loading && !error && packed.length === 0 && (
        <EmptyState
          title="No packed lots yet"
          description="Receive a lot at the centre, then generate its packages — they will appear here with their QRs."
          icon="box"
        />
      )}

      {!loading && packed.map((lot, i) => (
        <Reveal key={lot.lotId} delay={Math.min(i, 6) * 50}>
          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <div>
                <span className="mono" style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-ink)' }}>
                  {lot.lotId}
                </span>
                <div className="hint">
                  {lot.quantity} {lot.unit || 'units'}
                  {lot.assignedCenterId ? ` · centre ${lot.assignedCenterId}` : ''}
                  {lot.packages.length ? ` · ${lot.packages.length} package${lot.packages.length === 1 ? '' : 's'}` : ''}
                </div>
              </div>
              <StatusBadge status={lot.status} />
            </div>

            <div className="grid-2">
              {lot.packages.map((pkg) => (
                <div key={pkg.packageId} className="card card-pad card-tight" style={{ textAlign: 'center' }}>
                  <div className="row-id">{pkg.packageId}</div>
                  <div className="row-sub" style={{ marginBottom: 10 }}>
                    {pkg.quantity} {pkg.unit || 'units'} · {pkg.packageType || 'Standard'}
                    {pkg.testingStatus ? ` · test: ${pkg.testingStatus.replace(/_/g, ' ').toLowerCase()}` : ''}
                  </div>
                  {pkg.destinationCity && (
                    <div className="hint" style={{ marginBottom: 8 }}>
                      Headed to {pkg.destinationCity}
                      {pkg.routeSummary ? ` · ${pkg.routeSummary}` : ''}
                    </div>
                  )}
                  {pkg.status === 'AT_NODAL_CENTER' && destinations.length > 0 && (
                    <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                      <select
                        className="select"
                        style={{ flex: 1 }}
                        value={destChoice[pkg.packageId] ?? pkg.destinationManufacturerUuid ?? ''}
                        onChange={(e) =>
                          setDestChoice((d) => ({ ...d, [pkg.packageId]: e.target.value }))
                        }
                        aria-label={`Destination for ${pkg.packageId}`}
                      >
                        <option value="">Destination plant…</option>
                        {destinations.map((d) => (
                          <option key={d.manufacturerUuid} value={d.manufacturerUuid}>
                            {d.name || d.email} — {d.city ?? 'unknown city'}
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={destSavingId === pkg.packageId}
                        disabled={
                          !(destChoice[pkg.packageId] ?? pkg.destinationManufacturerUuid) ||
                          (destChoice[pkg.packageId] ?? '') === (pkg.destinationManufacturerUuid ?? '')
                        }
                        onClick={() => void setPackageDestination(pkg.packageId)}
                      >
                        Set
                      </Button>
                    </div>
                  )}
                  {pkg.qrId ? (
                    <QrCard
                      qrId={pkg.qrId}
                      size={132}
                      title="Package QR"
                      hint={`Child sub-lot of ${lot.lotId}. Tester / supplier scans this QR.`}
                    />
                  ) : (
                    <div className="hint">QR not generated for this package yet.</div>
                  )}
                  <div style={{ marginTop: 10 }}>
                    <StatusBadge status={pkg.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  );
}
