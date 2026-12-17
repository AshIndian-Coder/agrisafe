/**
 * Completed tests — everything this tester has measured, newest first.
 * No manual lookups: the queue drives the work, this page is the record.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, Spinner, ErrorBanner, EmptyState } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { TestResultResponse } from '../../types';

export function TestingHistoryPage() {
  const navigate = useNavigate();
  const [tests, setTests] = useState<TestResultResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<TestResultResponse[]>('/testing/completed');
      setTests(data || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load completed tests');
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
        title="Completed tests"
        subtitle="Every measurement you have recorded."
        back={() => navigate('/testing')}
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <Spinner text="Loading completed tests…" />}

      {!loading && !error && tests.length === 0 && (
        <EmptyState
          title="No tests completed yet"
          description="Scan a package QR from the testing queue to record your first measurement."
          icon="flask"
        />
      )}

      {!loading && tests.length > 0 && (
        <div className="stack">
          {tests.map((t, i) => (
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
        </div>
      )}
    </div>
  );
}
