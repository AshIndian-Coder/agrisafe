/**
 * Nodal centre — look up the packages created from a lot.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Button, Field } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { QrThumb } from '../../components/qr/RotatingQr';
import type { Package } from '../../types';

export function NodalPackagesPage() {
  const navigate = useNavigate();
  const [lotId, setLotId] = useState('');
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const lookup = async () => {
    if (!lotId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<Package[]>(`/nodal-centers/lots/${lotId.trim()}/packages`);
      setPackages(data || []);
      setSearched(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load packages for that lot');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader title="Packages" subtitle="Find every package created from a single lot." back={() => navigate('/nodal')} />

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <Field label="Lot ID" hint="For example LOT-7F3A21C9">
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              className="input input-mono"
              value={lotId}
              onChange={(e) => setLotId(e.target.value)}
              placeholder="LOT-XXXXXXXX"
              onKeyDown={(e) => e.key === 'Enter' && lookup()}
            />
            <Button onClick={lookup} disabled={!lotId.trim() || loading} loading={loading}>
              Look up
            </Button>
          </div>
        </Field>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading packages…" />}
      {!loading && searched && packages.length === 0 && (
        <EmptyState title="No packages" description="This lot has not been split into packages yet." icon="blocks" />
      )}

      {packages.length > 0 && (
        <div className="stack">
          {packages.map((pkg, i) => (
            <Reveal key={pkg.packageId} delay={i * 60}>
              <div className="row">
                <div className="row-main">
                  <div className="row-id">{pkg.packageId}</div>
                  <div className="row-sub">
                    {pkg.quantity} {pkg.unit || 'units'} · {pkg.packageType || 'Standard'}
                  </div>
                  {pkg.qrId && <QrThumb qrId={pkg.qrId} size={44} />}
                </div>
                <div className="row-side">
                  <StatusBadge status={pkg.status} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
