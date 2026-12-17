/**
 * Supplier desk — assigned packages waiting at nodal centres, plus what's
 * already in custody. Opening a package shows its parent lot lineage and a
 * Scan QR action; custody changes only after the package QR is scanned.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, GpsPill, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { useGps } from '../../hooks/useGps';
import type { Package, PagedResponse } from '../../types';

export function SupplierDashboard() {
  const navigate = useNavigate();
  const gps = useGps();
  const [available, setAvailable] = useState<Package[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [avail, mine] = await Promise.all([
        api.get<PagedResponse<Package>>('/suppliers/packages/available', { query: { page: '0', size: '20' } }),
        api.get<PagedResponse<Package>>('/suppliers/assignments', { query: { page: '0', size: '20' } }),
      ]);
      setAvailable(avail.content || []);
      setPackages(mine.content || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load packages');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const openPackage = (pkg: Package) => navigate(`/supplier/packages/${pkg.packageId}`);

  return (
    <div>
      <PageHeader title="Supply desk" subtitle="Open an assigned package to scan its QR and take custody." />

      <div className="stat-grid">
        <Stat label="Ready for pickup" value={available.length} tone="gold" />
        <Stat label="In your custody" value={packages.length} />
        <Stat label="Delivered" value={packages.filter((p) => p.status === 'PROCESSED').length} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {error && <ErrorBanner message={error} onRetry={fetchAll} />}
      {loading && <Spinner text="Loading packages…" />}

      {!loading && (
        <>
          <div className="section-title" style={{ marginTop: 18 }}>
            Ready for pickup
          </div>
          {available.length === 0 ? (
            <EmptyState title="Nothing waiting" description="No packages are waiting at a nodal centre right now." icon="truck" />
          ) : (
            <div className="stack">
              {available.map((pkg, i) => (
                <Reveal key={pkg.packageId} delay={Math.min(i, 8) * 50}>
                  <div
                    className="row row-hover"
                    role="button"
                    tabIndex={0}
                    onClick={() => openPackage(pkg)}
                    onKeyDown={(e) => e.key === 'Enter' && openPackage(pkg)}
                  >
                    <div className="row-main">
                      <div className="row-id">{pkg.packageId}</div>
                      <div className="row-sub">
                        {pkg.quantity} {pkg.unit || 'units'} · from lot {pkg.lotId}
                        {pkg.testingStatus ? ` · tested: ${pkg.testingStatus.replace(/_/g, ' ').toLowerCase()}` : ''}
                        {pkg.routeSummary ? ` · ${pkg.routeSummary}` : pkg.destinationCity ? ` · to ${pkg.destinationCity}` : ''}
                      </div>
                    </div>
                    <div className="row-side">
                      <StatusBadge status={pkg.status} />
                      <span className="btn btn-sm btn-primary" style={{ pointerEvents: 'none' }}>
                        <Icon name="scan" size={14} /> Open to scan
                      </span>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}

          <div className="section-title" style={{ marginTop: 22 }}>
            In your custody
          </div>
          {packages.length === 0 ? (
            <EmptyState title="No packages in custody" description="Packages you scan and take custody of will appear here." icon="box" />
          ) : (
            <div className="stack">
              {packages.map((pkg, i) => (
                <Reveal key={pkg.packageId} delay={Math.min(i, 8) * 50}>
                  <div
                    className="row row-hover"
                    role="button"
                    tabIndex={0}
                    onClick={() => openPackage(pkg)}
                    onKeyDown={(e) => e.key === 'Enter' && openPackage(pkg)}
                  >
                    <div className="row-main">
                      <div className="row-id">{pkg.packageId}</div>
                      <div className="row-sub">
                        {pkg.quantity} {pkg.unit || 'units'} · from lot {pkg.lotId}
                        {pkg.routeSummary ? ` · ${pkg.routeSummary}` : pkg.destinationCity ? ` · to ${pkg.destinationCity}` : ''}
                      </div>
                    </div>
                    <div className="row-side">
                      <StatusBadge status={pkg.status} />
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
