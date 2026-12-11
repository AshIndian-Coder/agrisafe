/**
 * Testing history — every result recorded against a package.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, Spinner, ErrorBanner, Button, Field, EmptyState } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import type { TestResultResponse } from '../../types';

export function TestingHistoryPage() {
  const navigate = useNavigate();
  const [packageId, setPackageId] = useState('');
  const [tests, setTests] = useState<TestResultResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const lookup = async () => {
    if (!packageId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<TestResultResponse[]>(`/testing/packages/${packageId.trim()}/results`);
      setTests(data || []);
      setSearched(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load test results');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader title="Test history" subtitle="All measurements recorded for a package." back={() => navigate('/testing')} />

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <Field label="Package ID">
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              className="input input-mono"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              placeholder="PKG-XXXXXXXX"
              onKeyDown={(e) => e.key === 'Enter' && lookup()}
            />
            <Button onClick={lookup} disabled={!packageId.trim() || loading} loading={loading}>
              Look up
            </Button>
          </div>
        </Field>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading results…" />}
      {!loading && searched && tests.length === 0 && (
        <EmptyState title="No results" description="No measurements have been recorded for this package." icon="flask" />
      )}

      {tests.length > 0 && (
        <div className="stack">
          {tests.map((t, i) => (
            <Reveal key={t.testRecordId} delay={i * 60}>
              <div className="row">
                <div className="row-main">
                  <div className="row-id">{t.testRecordId}</div>
                  <div className="row-sub">
                    {t.measuredValue} {t.unit || ''} · {t.standardName || 'No standard recorded'}
                  </div>
                  <div className="row-sub">{t.testedAt ? new Date(t.testedAt).toLocaleString('en-IN') : '—'}</div>
                </div>
                <div className="row-side">
                  <StatusBadge status={t.result} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
