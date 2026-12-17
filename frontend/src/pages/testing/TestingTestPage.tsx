/**
 * Package test form.
 *
 * Reached by scanning the package QR (or directly, in which case scanning
 * is demanded first). The measurable properties come from the product's
 * FSSAI standard requirements — solid crops and liquid crops get different
 * property sets, with sensible fallbacks when a product has no seeded
 * standard yet. Every submission is stamped with the tester's real GPS
 * location, which then shows on the package trace.
 */
import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, Spinner, ErrorBanner, Button, Field, SectionHeader, DataRow, Note } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { ScanQrButton, type ScanVerification } from '../../components/qr/ScanQrFlow';
import { QrCard } from '../../components/qr/RotatingQr';
import { TraceTimeline } from '../../components/trace/TraceTimeline';
import { useGps } from '../../hooks/useGps';
import type { PackageTestContext, StandardRequirement, TestResultResponse, TraceEvent } from '../../types';

interface MeasureField {
  key: string;
  label: string;
  unit: string;
  hint?: string;
  mandatory: boolean;
  requirementId?: number;
}

const SOLID_FALLBACK: Array<Omit<MeasureField, 'key'>> = [
  { label: 'Moisture content', unit: '%', hint: 'FSSAI max 14% for cereals', mandatory: true },
  { label: 'Foreign matter', unit: '%', hint: 'FSSAI max 1% for cereals', mandatory: true },
  { label: 'Damaged / discoloured grains', unit: '%', hint: 'FSSAI max 5%', mandatory: false },
];

const LIQUID_FALLBACK: Array<Omit<MeasureField, 'key'>> = [
  { label: 'Density (specific gravity)', unit: 'g/mL', hint: 'e.g. milk 1.026–1.035', mandatory: true },
  { label: 'Fat / free fatty acids', unit: '%', hint: 'Product dependent', mandatory: true },
  { label: 'Moisture & volatile matter', unit: '%', hint: 'FSSAI max 0.10% for refined oils', mandatory: false },
  { label: 'Adulteration check', unit: '', hint: 'Negative / Positive', mandatory: false },
];

function isLiquid(ctx: PackageTestContext): boolean {
  const unit = (ctx.lotUnit || ctx.packageInfo.unit || '').toLowerCase();
  if (/litre|liter|ml|gallon/.test(unit)) return true;
  if (/kg|gram|quintal|tonne/.test(unit)) return false;
  const cat = `${ctx.category ?? ''} ${ctx.productName ?? ''} ${ctx.productCode ?? ''}`.toLowerCase();
  return /milk|oil|juice|ghee|honey|liquid|syrup/.test(cat);
}

function fieldsFor(ctx: PackageTestContext): MeasureField[] {
  if (ctx.requirements && ctx.requirements.length > 0) {
    return ctx.requirements.map((r: StandardRequirement) => ({
      key: `req-${r.id}`,
      label: r.testName,
      unit: r.unit ?? '',
      hint: [
        r.minimumValue != null ? `min ${r.minimumValue}` : null,
        r.maximumValue != null ? `max ${r.maximumValue}` : null,
        r.testMethodReference ?? null,
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
      mandatory: r.mandatory,
      requirementId: r.id,
    }));
  }
  const base = isLiquid(ctx) ? LIQUID_FALLBACK : SOLID_FALLBACK;
  return base.map((f, i) => ({ ...f, key: `fb-${i}` }));
}

export function TestingTestPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { packageId } = useParams<{ packageId: string }>();
  const gps = useGps();

  const [ctx, setCtx] = useState<PackageTestContext | null>(null);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<ScanVerification | null>(
    () => ((location.state as { verification?: ScanVerification } | null)?.verification ?? null),
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<TestResultResponse[]>([]);
  const [placeName, setPlaceName] = useState<string | null>(null);
  // The package QR for the next custodian. The printed label is permanent:
  // submission only rotates the secret behind it, so this is the same qrId
  // with a new code the next custodian (supplier/manufacturer) will scan.
  const [handoffQrId, setHandoffQrId] = useState<string | null>(null);

  const load = async (): Promise<PackageTestContext | null> => {
    if (!packageId) return null;
    setLoading(true);
    setError(null);
    try {
      const [c, tr] = await Promise.all([
        api.get<PackageTestContext>(`/testing/packages/${packageId}/context`),
        api.get<TraceEvent[]>(`/trace/PACKAGE/${packageId}`).catch(() => [] as TraceEvent[]),
      ]);
      setCtx(c);
      setTrace(tr || []);
      const hist = await api
        .get<TestResultResponse[]>(`/testing/packages/${packageId}/results`)
        .catch(() => [] as TestResultResponse[]);
      setResults(hist || []);
      return c;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load package');
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  // Reverse-geocode the bench location once, for the trace timeline.
  useEffect(() => {
    if (gps.status !== 'ready' || gps.latitude == null || gps.longitude == null || placeName) return;
    let cancelled = false;
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${gps.latitude}&lon=${gps.longitude}&zoom=10`,
      { headers: { Accept: 'application/json' } },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || typeof data.display_name !== 'string') return;
        setPlaceName(data.display_name.split(',').slice(0, 2).join(',').trim() || data.display_name);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [gps.status, gps.latitude, gps.longitude, placeName]);

  const fields = useMemo(() => (ctx ? fieldsFor(ctx) : []), [ctx]);
  const liquid = ctx ? isLiquid(ctx) : false;

  const handleSubmit = async () => {
    if (!ctx || !packageId) return;
    if (gps.latitude == null || gps.longitude == null) {
      setError('Location is required to record a test. Turn on location and try again.');
      return;
    }
    const filled = fields.filter((f) => (values[f.key] ?? '').trim() !== '');
    if (filled.length === 0) {
      setError('Enter at least one measurement.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const collected: TestResultResponse[] = [];
    try {
      for (let i = 0; i < filled.length; i++) {
        const f = filled[i];
        const first = i === 0;
        const res = await api.post<TestResultResponse>('/testing/submit', {
          body: {
            packageId,
            testProfileId: 1,
            standardRequirementId: f.requirementId,
            measuredValue: values[f.key].trim(),
            unit: f.unit || undefined,
            mandatory: f.mandatory,
            // The QR is consumed by the first measurement; later ones ride
            // on the same scan session without it. The rotating code is
            // re-fetched here: the scan happened minutes ago and its code
            // has long rotated away.
            qrId: first && verified ? verified.qrId : undefined,
            latitude: gps.latitude,
            longitude: gps.longitude,
            locationName: placeName ?? undefined,
          },
        });
        collected.push(res);
      }
      setResults((prev) => [...collected, ...prev]);
      setValues({});
      // The first measurement rotated the secret behind the printed QR.
      // Forget the old scan so a second submission can never re-use the
      // accepted code (that is a flagged replay), then show the same label
      // for the next custodian.
      setVerified(null);
      const updated = await load();
      setHandoffQrId(updated?.packageInfo.qrId ?? null);
    } catch (err) {
      if (collected.length > 0) {
        // The first measurement already consumed the scanned QR, even though
        // a later one failed. Never let the old QR be submitted again.
        setResults((prev) => [...collected, ...prev]);
        setVerified(null);
        const updated = await load();
        setHandoffQrId(updated?.packageInfo.qrId ?? null);
      }
      setError(err instanceof ApiError ? err.message : 'Test submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner text="Loading package…" />;
  if (error && !ctx)
    return (
      <div>
        <PageHeader title="Test package" back={() => navigate(-1)} />
        <ErrorBanner message={error} onRetry={() => void load()} />
      </div>
    );
  if (!ctx) return null;

  const pkg = ctx.packageInfo;
  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;
  const alreadyTested = pkg.testingStatus === 'PASSED' || pkg.testingStatus === 'FAILED';

  return (
    <div>
      <PageHeader
        title={pkg.packageId}
        subtitle={`${ctx.productName ?? 'Package'} · from lot ${ctx.lotId} · ${liquid ? 'Liquid' : 'Solid'} crop`}
        back={() => navigate('/testing')}
        action={<StatusBadge status={pkg.status} />}
      />

      <Reveal>
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="data-list">
            <DataRow label="Quantity" value={`${pkg.quantity} ${pkg.unit || 'units'}`} />
            <DataRow label="Parent lot" value={ctx.lotId} mono />
            {ctx.productCode && <DataRow label="Product code" value={ctx.productCode} mono />}
            {ctx.category && <DataRow label="Category" value={ctx.category} />}
            <DataRow label="Test status" value={(pkg.testingStatus ?? 'NOT_TESTED').replace(/_/g, ' ')} />
          </div>
        </div>
      </Reveal>

      {error && <ErrorBanner message={error} />}

      {handoffQrId && (
        <Reveal delay={30}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Hand-off QR · next custodian" />
            <div className="hint" style={{ marginBottom: 10 }}>
              The test is recorded. The printed QR stays the same, but the secret
              behind it has rotated, so the code you just used can never be accepted
              again. Show this same QR to the supplier who collects the package.
            </div>
            <QrCard
              qrId={handoffQrId}
              title="Package QR · active"
              hint="Only the QR image is shown. The rotating code is verified server-side when the next custodian scans."
            />
          </div>
        </Reveal>
      )}

      {!verified ? (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title="Scan to begin testing" />
            <div className="hint" style={{ marginBottom: 12 }}>
              Scan the QR pasted on this package by the nodal centre. The measurement
              form opens only after a successful scan.
            </div>
            <ScanQrButton
              gps={gps}
              expectedQrId={pkg.qrId}
              expectedLabel={`package ${pkg.packageId}`}
              label="Scan package QR"
              fullWidth
              size="lg"
              onVerified={(v) => {
                setHandoffQrId(null);
                setVerified(v);
              }}
            />
          </div>
        </Reveal>
      ) : (
        <Reveal delay={60}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title={`Measure · ${liquid ? 'liquid' : 'solid'} properties`} />
            <div style={{ marginBottom: 14 }}>
              <Note tone="ok">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="check" size={15} />
                  QR verified. Record each reading against its FSSAI limit
                  {placeName ? ` · ${placeName}` : ''}.
                </span>
              </Note>
            </div>

            <div className="grid-form">
              {fields.map((f) => (
                <Field key={f.key} label={f.label} required={f.mandatory} hint={f.hint}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      className="input"
                      value={values[f.key] ?? ''}
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                      placeholder={f.unit ? `e.g. value in ${f.unit}` : 'e.g. Negative'}
                      inputMode="decimal"
                    />
                    {f.unit && <span className="hint" style={{ flex: 'none' }}>{f.unit}</span>}
                  </div>
                </Field>
              ))}
            </div>

            {!gpsReady && (
              <div className="note note-warn" style={{ marginTop: 12 }}>
                <Icon name="pin" size={15} />
                <div>
                  Location is required — the test is stamped where you measure it.{' '}
                  <button type="button" className="btn btn-sm btn-secondary" onClick={gps.request}>
                    Enable location
                  </button>
                </div>
              </div>
            )}

            <Button
              onClick={() => void handleSubmit()}
              loading={submitting}
              disabled={!gpsReady}
              fullWidth
              size="lg"
              icon="flask"
              style={{ marginTop: 14 }}
            >
              Record measurements
            </Button>

            {alreadyTested && (
              <div className="hint" style={{ marginTop: 10 }}>
                This package already has a{couldBeArticle(pkg.testingStatus)} {pkg.testingStatus?.toLowerCase()} verdict.
                Recording again appends a new measurement to its history.
              </div>
            )}
          </div>
        </Reveal>
      )}

      {results.length > 0 && (
        <Reveal delay={100}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <SectionHeader title={`Results (${results.length})`} />
            <div className="stack">
              {results.map((t) => (
                <div key={t.testRecordId} className="row">
                  <div className="row-main">
                    <div className="row-id">{t.testRecordId}</div>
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
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      )}

      <Reveal delay={140}>
        <div className="card card-pad">
          <SectionHeader title="Traceability" />
          <TraceTimeline events={trace} fallbackLocation={undefined} />
        </div>
      </Reveal>
    </div>
  );
}

function couldBeArticle(status?: string): string {
  return status && /^[AEIOU]/.test(status) ? 'n' : '';
}
