/**
 * Quality testing bench.
 * Look up a package, submit a measured result, and see the full test history.
 */
import { useState } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, Button, Spinner, ErrorBanner, Field, SectionHeader, EmptyState } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { Icon } from '../../components/icons';
import type { TestResultResponse, TestSubmitRequest } from '../../types';

export function TestingDashboard() {
  const [packageId, setPackageId] = useState('');
  const [testHistory, setTestHistory] = useState<TestResultResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<Omit<TestSubmitRequest, 'packageId'>>({
    testProfileId: 1,
    measuredValue: '',
    unit: '',
  });

  const set = (key: string, val: string | number) => setForm((f) => ({ ...f, [key]: val }));

  const lookupTests = async () => {
    if (!packageId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<TestResultResponse[]>(`/testing/packages/${packageId.trim()}/results`);
      setTestHistory(data || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load test history');
    } finally {
      setLoading(false);
    }
  };

  const handlePinConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/testing/submit', {
        body: {
          packageId: packageId.trim(),
          testProfileId: form.testProfileId,
          measuredValue: form.measuredValue,
          unit: form.unit || undefined,
        },
      });
      setShowPin(false);
      const data = await api.get<TestResultResponse[]>(`/testing/packages/${packageId.trim()}/results`);
      setTestHistory(data || []);
      setForm({ testProfileId: 1, measuredValue: '', unit: '' });
    } catch (err) {
      setShowPin(false);
      setError(err instanceof ApiError ? err.message : 'Test submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader title="Quality testing" subtitle="Measure a package against its standard and record the result." />

      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <Field label="Package ID" hint="For example PKG-4D92B1">
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              className="input input-mono"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              placeholder="PKG-XXXXXXXX"
              onKeyDown={(e) => e.key === 'Enter' && lookupTests()}
            />
            <Button onClick={lookupTests} disabled={!packageId.trim() || loading} loading={loading}>
              Look up
            </Button>
          </div>
        </Field>
      </div>

      {error && <ErrorBanner message={error} />}

      {packageId.trim() && (
        <Reveal>
          <div className="card card-pad" style={{ marginBottom: 16 }}>
            <SectionHeader title="Submit a test result" />
            <Field label="Test profile ID" hint="The standard profile this measurement belongs to.">
              <input
                className="input"
                type="number"
                value={form.testProfileId}
                onChange={(e) => set('testProfileId', parseInt(e.target.value) || 1)}
              />
            </Field>

            <div className="grid-form">
              <Field label="Measured value" required>
                <input
                  className="input"
                  value={form.measuredValue}
                  onChange={(e) => set('measuredValue', e.target.value)}
                  placeholder="e.g. 3.5"
                />
              </Field>
              <Field label="Unit">
                <input className="input" value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="%, ppm" />
              </Field>
            </div>

            <Button onClick={() => setShowPin(true)} disabled={!form.measuredValue} fullWidth size="lg" icon="flask">
              Submit result · PIN required
            </Button>
          </div>
        </Reveal>
      )}

      {loading && <Spinner text="Loading test results…" />}

      {testHistory.length > 0 && (
        <Reveal delay={80}>
          <div className="card card-pad">
            <SectionHeader title={`Test history (${testHistory.length})`} />
            <div className="stack">
              {testHistory.map((t, i) => (
                <div key={t.testRecordId} className="row" style={{ animation: `fadeIn .2s ${Math.min(i, 8) * 30}ms both` }}>
                  <div className="row-main">
                    <div className="row-id">{t.testRecordId}</div>
                    <div className="row-sub">
                      {t.measuredValue} {t.unit || ''} · source {t.measurementSource}
                      {t.standardName ? ` · ${t.standardName}` : ''}
                    </div>
                    <div className="row-sub">{t.testedAt ? new Date(t.testedAt).toLocaleString('en-IN') : '—'}</div>
                  </div>
                  <div className="row-side">
                    <span className={`badge b-${t.result === 'PASS' ? 'success' : t.result === 'FAIL' ? 'danger' : 'warning'}`}>
                      {t.result}
                    </span>
                    {t.anomalyFlag && (
                      <span style={{ color: '#b3402f' }}>
                        <Icon name="alert" size={15} />
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      {!loading && testHistory.length === 0 && packageId.trim() && (
        <EmptyState title="No results yet" description="This package has not been tested. Submit the first measurement above." icon="flask" />
      )}

      <PinConfirm
        open={showPin}
        title="Submit test result"
        subtitle={`Record a measurement for package ${packageId}. Test results are permanent quality records.`}
        onConfirm={handlePinConfirm}
        onCancel={() => setShowPin(false)}
        loading={submitting}
      />
    </div>
  );
}
