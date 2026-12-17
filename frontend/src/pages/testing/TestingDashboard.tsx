/**
 * Quality testing bench.
 *
 * Packages appear here automatically: once the collecting agent accepts a
 * lot and the nodal centre splits it and pastes a fresh QR on each package,
 * that package lands in this queue. Scanning its QR opens the measurement
 * form — there is no manual package lookup and no separate "new test" step.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, Spinner, ErrorBanner, EmptyState, GpsPill, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { ScanQrButton } from '../../components/qr/ScanQrFlow';
import { useGps } from '../../hooks/useGps';
import type { Package, TestResultResponse } from '../../types';

export function TestingDashboard() {
  const navigate = useNavigate();
  const gps = useGps();
  const [queue, setQueue] = useState<Package[]>([]);
  const [completed, setCompleted] = useState<TestResultResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [q, c] = await Promise.all([
        api.get<Package[]>('/testing/queue'),
        api.get<TestResultResponse[]>('/testing/completed').catch(() => [] as TestResultResponse[]),
      ]);
      setQueue(q || []);
      setCompleted(c || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load the testing queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Testing queue"
        subtitle="Packages assigned for testing. Scan a package QR to start measuring it."
      />

      <div className="stat-grid">
        <Stat label="Awaiting test" value={queue.length} tone="gold" />
        <Stat label="Tests completed by you" value={completed.length} tone="success" />
      </div>

      <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <Spinner text="Loading assigned packages…" />}

      {!loading && (
        <>
          <div className="section-title" style={{ marginTop: 18 }}>
            Assigned packages ({queue.length})
          </div>
          {queue.length === 0 ? (
            <EmptyState
              title="Nothing waiting"
              description="When a collecting agent accepts a lot and the nodal centre splits it, the new packages appear here automatically."
              icon="flask"
            />
          ) : (
            <div className="stack">
              {queue.map((pkg, i) => (
                <Reveal key={pkg.packageId} delay={Math.min(i, 8) * 50}>
                  <div className="row">
                    <div className="row-main">
                      <div className="row-id">{pkg.packageId}</div>
                      <div className="row-sub">
                        {pkg.quantity} {pkg.unit || 'units'} · from lot {pkg.lotId}
                        {pkg.testingStatus && pkg.testingStatus !== 'NOT_TESTED'
                          ? ` · ${pkg.testingStatus.replace(/_/g, ' ').toLowerCase()}`
                          : ''}
                      </div>
                    </div>
                    <div className="row-side">
                      <StatusBadge status={pkg.status} />
                      {pkg.qrId && (
                        <ScanQrButton
                          gps={gps}
                          expectedQrId={pkg.qrId}
                          expectedLabel={`package ${pkg.packageId}`}
                          label="Scan QR"
                          size="sm"
                          onVerified={(v) =>
                            navigate(`/testing/packages/${pkg.packageId}`, {
                              state: { verification: v },
                            })
                          }
                        />
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}

          <div className="section-title" style={{ marginTop: 24 }}>
            Completed tests ({completed.length})
          </div>
          {completed.length === 0 ? (
            <EmptyState
              title="No tests yet"
              description="Completed measurements will be listed here with their location on the trace."
              icon="check"
            />
          ) : (
            <div className="stack">
              {completed.slice(0, 10).map((t, i) => (
                <Reveal key={t.testRecordId} delay={Math.min(i, 8) * 40}>
                  <div className="row">
                    <div className="row-main">
                      <div className="row-id">{t.objectId}</div>
                      <div className="row-sub">
                        {t.measuredValue} {t.unit || ''}
                        {t.standardName ? ` · ${t.standardName}` : ''} ·{' '}
                        {t.testedAt ? new Date(t.testedAt).toLocaleString('en-IN') : ''}
                      </div>
                    </div>
                    <div className="row-side">
                      <span
                        className={`badge b-${t.result === 'PASS' ? 'success' : t.result === 'FAIL' ? 'danger' : 'warning'}`}
                      >
                        {t.result}
                      </span>
                      {t.anomalyFlag && (
                        <span style={{ color: 'var(--color-danger)' }}>
                          <Icon name="alert" size={15} />
                        </span>
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
              {completed.length > 10 && (
                <div className="hint" style={{ textAlign: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => navigate('/testing/history')}
                  >
                    View all {completed.length} completed tests
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
