/**
 * Test reports for a received package — every quality measurement recorded
 * against it (and its parent lot trace), opened from "View Reports".
 */
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, Spinner, ErrorBanner, EmptyState, SectionHeader, DataRow } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import type { Package, TestResultResponse, TraceEvent } from '../../types';

export function ManufacturerPackageReportsPage() {
  const navigate = useNavigate();
  const { packageId } = useParams<{ packageId: string }>();
  const [pkg, setPkg] = useState<Package | null>(null);
  const [tests, setTests] = useState<TestResultResponse[]>([]);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!packageId) return;
    setLoading(true);
    setError(null);
    try {
      const p = await api.get<Package>(`/manufacturers/packages/${packageId}`);
      setPkg(p);
      const [t, tr] = await Promise.all([
        api.get<TestResultResponse[]>(`/manufacturers/tests/${packageId}`).catch(() => [] as TestResultResponse[]),
        api.get<TraceEvent[]>(`/trace/PACKAGE/${packageId}`).catch(() => [] as TraceEvent[]),
      ]);
      setTests(t || []);
      setTrace(tr || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  if (loading) return <Spinner text="Loading test reports…" />;
  if (error)
    return (
      <div>
        <PageHeader title="Test reports" back={() => navigate('/manufacturer')} />
        <ErrorBanner message={error} onRetry={() => void load()} />
      </div>
    );
  if (!pkg) return null;

  return (
    <div>
      <PageHeader
        title={`${pkg.packageId} · reports`}
        subtitle={`Quality measurements for this package (from lot ${pkg.lotId})`}
        back={() => navigate('/manufacturer')}
      />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="data-list">
            <DataRow label="Quantity" value={`${pkg.quantity} ${pkg.unit || 'units'}`} />
            <DataRow label="Parent lot" value={pkg.lotId} mono />
            <DataRow label="Test status" value={(pkg.testingStatus ?? 'NOT_TESTED').replace(/_/g, ' ')} />
          </div>
        </div>
      </Reveal>

      <Reveal delay={60}>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <SectionHeader title={`Test reports (${tests.length})`} />
          {tests.length === 0 ? (
            <EmptyState
              title="No tests recorded"
              description="This package has no quality measurements yet. Tests done at the testing bench will appear here."
              icon="flask"
            />
          ) : (
            <div className="stack">
              {tests.map((t) => (
                <div key={t.testRecordId} className="row">
                  <div className="row-main">
                    <div className="row-id">{t.standardName || t.testRecordId}</div>
                    <div className="row-sub">
                      {t.measuredValue} {t.unit || ''}
                      {t.minThreshold || t.maxThreshold
                        ? ` · limit ${t.minThreshold ?? '—'}..${t.maxThreshold ?? '—'}`
                        : ''}
                      {' · '}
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
              ))}
            </div>
          )}
        </div>
      </Reveal>

      <Reveal delay={120}>
        <div className="card card-pad">
          <SectionHeader title="Traceability" />
          <TraceTimeline events={trace} />
        </div>
      </Reveal>
    </div>
  );
}
