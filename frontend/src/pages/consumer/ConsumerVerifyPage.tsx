/**
 * Consumer QR verification: the public face of AgriSafe.
 * No login, no registration, no PIN. Shows what happened, never who or where.
 * Reachable by scanning the QR on a pack, or by opening /verify directly.
 */
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { humanize } from '../../core/format';
import { Icon, Logo } from '../../components/icons';
import { QrScanner } from '../../components/qr/QrScanner';
import { Spinner, Note } from '../../components/common/UI';
import type { BlockchainStatus, ProductVerification } from '../../types';

/** Privacy-safe journey step returned by the public trace endpoint. */
interface PublicTraceStep {
  action: string;
  occurredAt?: string;
}

/** Quality measurement as exposed publicly: no tester identity. */
interface PublicTest {
  standardName?: string;
  measuredValue?: string;
  unit?: string;
  result?: string;
  minThreshold?: string;
  maxThreshold?: string;
  mandatory?: boolean;
  testedAt?: string;
}

/** Accepts either a raw token or a full URL that contains one. */
function extractToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Strip query string / fragment so "…/verify/QR-XXX?src=pack" stays clean.
  const clean = trimmed.split(/[?#]/)[0];
  if (clean.includes('/')) {
    const parts = clean.split('/').filter(Boolean);
    return parts[parts.length - 1] ?? '';
  }
  return clean;
}

/**
 * How each on-chain state is presented.
 * The wording never claims a Polygon anchor unless a real transaction exists.
 */
const BLOCKCHAIN_DISPLAY: Record<
  BlockchainStatus,
  { tone: 'ok' | 'warn' | 'bad' | 'muted'; icon: 'check' | 'info' | 'alert' | 'clock'; label: string }
> = {
  ANCHORED: { tone: 'ok', icon: 'check', label: 'Anchored on Polygon Amoy' },
  QUEUED: { tone: 'warn', icon: 'clock', label: 'Anchor queued, confirming shortly' },
  NOT_ANCHORED: { tone: 'warn', icon: 'info', label: 'Not anchored on-chain yet' },
  DISABLED: { tone: 'muted', icon: 'info', label: 'On-chain anchoring is off' },
};

/** Polygon Amoy explorer. The tx hash only appears for a real anchor. */
const AMOY_EXPLORER = 'https://amoy.polygonscan.com/tx/';

const JOURNEY = [
  { key: 'origin', label: 'Origin registered', match: () => true },
  { key: 'collection', label: 'Collected by an agent', match: (t: PublicTraceStep[]) => hasEvent(t, 'ACCEPTED') },
  { key: 'nodal', label: 'Processed at a nodal centre', match: (t: PublicTraceStep[]) => hasEvent(t, 'NODAL') || hasEvent(t, 'PACKAGE') },
  { key: 'testing', label: 'Quality tested', match: (t: PublicTraceStep[]) => hasEvent(t, 'TEST') },
  { key: 'manufacturing', label: 'Manufactured and batched', match: (t: PublicTraceStep[]) => hasEvent(t, 'MANUFACTURER') },
  { key: 'distribution', label: 'Moved through distribution', match: (t: PublicTraceStep[]) => hasEvent(t, 'DISTRIBUTOR') },
];

function hasEvent(trace: PublicTraceStep[], needle: string): boolean {
  return trace.some((t) => (t.action ?? '').toUpperCase().includes(needle));
}

export function ConsumerVerifyPage() {
  const { qrToken } = useParams<{ qrToken: string }>();
  const navigate = useNavigate();

  const [verification, setVerification] = useState<ProductVerification | null>(null);
  const [trace, setTrace] = useState<PublicTraceStep[]>([]);
  const [tests, setTests] = useState<PublicTest[]>([]);
  const [loading, setLoading] = useState(Boolean(qrToken));
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manualToken, setManualToken] = useState('');

  const load = useCallback((token: string) => {
    setLoading(true);
    setError(null);
    Promise.all([
      api.get<ProductVerification>(`/public/products/${token}`, { auth: false }),
      api.get<PublicTraceStep[]>(`/public/products/${token}/trace`, { auth: false }).catch(() => []),
      api.get<PublicTest[]>(`/public/products/${token}/tests`, { auth: false }).catch(() => []),
    ])
      .then(([v, t, ts]) => {
        setVerification(v);
        setTrace(t || []);
        setTests(ts || []);
      })
      .catch((err) =>
        setError(
          err instanceof ApiError
            ? 'No product matches this code. Check the code or scan the pack again.'
            : 'The verification service is unavailable. Try again shortly.',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!qrToken) {
      setLoading(false);
      return;
    }
    load(qrToken);
  }, [qrToken, load]);

  const handleScan = useCallback(
    (decoded: string) => {
      const token = extractToken(decoded);
      setScanning(false);
      if (!token) return;
      navigate(`/verify/${encodeURIComponent(token)}`);
    },
    [navigate],
  );

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractToken(manualToken);
    if (!token) return;
    navigate(`/verify/${encodeURIComponent(token)}`);
  };

  // Landing: no token yet
  if (!qrToken) {
    return (
      <div className="verify-screen">
        <div className="verify-wrap">
          <div className="verify-hero">
            <span className="verify-logo">
              <Logo size={26} />
            </span>
            <h1 className="verify-title">Verify an AgriSafe pack</h1>
            <p className="verify-sub">
              Scan the code to see where the product came from and how it was handled at each stage.
            </p>
          </div>

          <div className="card card-pad">
            {scanning ? (
              <>
                <QrScanner active onScan={handleScan} onClose={() => setScanning(false)} onError={(m) => { setScanning(false); setError(m); }} />
                <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 12 }} onClick={() => setScanning(false)}>
                  Enter the code manually
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setScanning(true)}>
                  <Icon name="scan" size={18} />
                  Scan QR code
                </button>

                <div className="divider">or enter the code</div>

                <form onSubmit={submitManual}>
                  <input
                    className="input input-mono"
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    placeholder="e.g. 8f3c1a90-dc21"
                    aria-label="Product code"
                  />
                  <button type="submit" className="btn btn-secondary btn-block" style={{ marginTop: 10 }} disabled={!manualToken.trim()}>
                    Verify product
                  </button>
                </form>

                <div className="divider">or browse the shelf</div>

                <button type="button" className="btn btn-ghost btn-block" onClick={() => navigate('/shop')}>
                  <Icon name="box" size={16} />
                  See products available near you
                </button>

                {error && (
                  <div className="note note-danger" style={{ marginTop: 14, marginBottom: 0 }}>
                    <Icon name="alert" size={16} />
                    <div>{error}</div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="card card-pad" style={{ marginTop: 14 }}>
            <div className="section-title" style={{ marginBottom: 8 }}>
              What you can check
            </div>
            {[
              { icon: 'sprout' as const, title: 'Origin', body: 'Where the lot was registered.' },
              { icon: 'shield' as const, title: 'Handling', body: 'Each custody transfer along the chain.' },
              { icon: 'flask' as const, title: 'Quality', body: 'Lab results against FSSAI limits.' },
              { icon: 'link' as const, title: 'Record', body: 'The full history kept for this product.' },
            ].map((item) => (
              <div key={item.title} className="check-row">
                <span className="check-icon muted">
                  <Icon name={item.icon} size={13} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="check-label">{item.title}</div>
                  <div className="check-note" style={{ marginLeft: 0, textAlign: 'left' }}>
                    {item.body}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p style={{ textAlign: 'center', marginTop: 22, fontSize: 12, color: 'var(--color-muted)' }}>
            AgriSafe · Supply chain traceability
          </p>
        </div>
      </div>
    );
  }

  // Loading
  if (loading) {
    return (
      <div className="verify-screen">
        <div className="verify-wrap">
          <div className="verify-hero">
            <span className="verify-logo">
              <Logo size={26} />
            </span>
            <h1 className="verify-title" style={{ fontSize: 26 }}>
              Checking the record
            </h1>
          </div>
          <Spinner text="Verifying this product" />
        </div>
      </div>
    );
  }

  // Not found
  if (error || !verification) {
    return (
      <div className="verify-screen">
        <div className="verify-wrap">
          <div className="card card-pad" style={{ textAlign: 'center' }}>
            <div className="seal seal-bad" style={{ marginBottom: 14 }}>
              <div className="seal-inner">
                <Icon name="x" size={40} strokeWidth={2.2} />
              </div>
            </div>
            <h1 className="seal-title" style={{ fontSize: 23 }}>
              No record found
            </h1>
            <p className="verify-sub" style={{ marginTop: 8 }}>
              {error || 'No product matches this code.'}
            </p>
            <div className="flex-row" style={{ justifyContent: 'center', marginTop: 20 }}>
              <button type="button" className="btn btn-primary" onClick={() => navigate('/verify')}>
                <Icon name="scan" size={16} />
                Scan another pack
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => load(qrToken)}>
                <Icon name="refresh" size={16} />
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Result
  const isVerified = verification.verificationStatus === 'VERIFIED';
  const isRecalled = verification.recalled;
  const tone = isVerified ? 'seal-ok' : isRecalled ? 'seal-bad' : 'seal-warn';

  const journey = JOURNEY.map((step) => ({
    key: step.key,
    label: step.label,
    status: step.match(trace) ? ('completed' as const) : ('upcoming' as const),
  }));

  const retailReached = verification.retailerReceived;
  const expired = verification.expiryDate
    ? new Date(verification.expiryDate).getTime() < Date.now()
    : false;
  const qualityAssured = verification.qualityStatus === 'PASSED' && !isRecalled;

  // The chain state is independent of the paper trail. When the chain is
  // switched off server-side the row is not shown at all — the record speaks
  // for itself and nothing is claimed about anchoring.
  const chainStatus: BlockchainStatus = verification.blockchainStatus ?? 'NOT_ANCHORED';
  const chainEnabled = chainStatus !== 'DISABLED';
  const blockchain = BLOCKCHAIN_DISPLAY[chainStatus] ?? BLOCKCHAIN_DISPLAY.NOT_ANCHORED;
  const chainTxHash =
    chainStatus === 'ANCHORED' && verification.blockchainTxHash ? verification.blockchainTxHash : null;

  return (
    <div className="verify-screen">
      <div className="verify-wrap">
        <div className="verify-hero">
          <div className="verify-brand">
            <span className="brand-mark">
              <Logo size={16} />
            </span>
            AgriSafe
          </div>

          <div className={`seal ${tone}`}>
            <div className="seal-inner">
              {isVerified ? (
                <svg className="seal-draw" width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              ) : isRecalled ? (
                <svg className="seal-draw" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M18 6L6 18" />
                  <path d="M6 6l12 12" />
                </svg>
              ) : (
                <svg className="seal-draw" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                  <circle className="seal-draw" cx="12" cy="12" r="9" />
                </svg>
              )}
            </div>
          </div>

          <h1 className="seal-title">{isVerified ? 'Product verified' : isRecalled ? 'Product recalled' : 'Not verified'}</h1>
          {verification.productName && <div className="seal-product">{verification.productName}</div>}
          {verification.manufacturer && <div className="seal-maker">{verification.manufacturer}</div>}
          {qualityAssured && (
            <div className="qa-stamp">
              <Icon name="shield" size={13} strokeWidth={2.6} />
              Certified safe · quality assured batch
            </div>
          )}
        </div>

        {verification.reason && (
          <Note tone="danger">
            <strong>Reason.</strong> {humanize(verification.reason)}
          </Note>
        )}

        {expired && verification.expiryDate && (
          <Note tone="danger">
            <strong>Best before date passed.</strong> This pack was best before{' '}
            {new Date(verification.expiryDate).toLocaleDateString('en-IN')}. Check the pack
            before use.
          </Note>
        )}

        <div className="card card-pad" style={{ marginBottom: 12 }}>
          <div className="section-title" style={{ marginBottom: 6 }}>
            Product checks
          </div>

          <div className="check-row">
            <span className={`check-icon ${isVerified ? 'ok' : 'bad'}`}>
              <Icon name={isVerified ? 'check' : 'x'} size={13} strokeWidth={2.4} />
            </span>
            <span className="check-label">Authenticity</span>
            <span className="check-note">{isVerified ? 'Confirmed in the AgriSafe record' : 'No matching record'}</span>
          </div>

          {verification.qualityStatus && (
            <div className="check-row">
              <span className={`check-icon ${verification.qualityStatus === 'PASSED' ? 'ok' : 'warn'}`}>
                <Icon name={verification.qualityStatus === 'PASSED' ? 'check' : 'alert'} size={13} strokeWidth={2.4} />
              </span>
              <span className="check-label">Quality testing</span>
              <span className="check-note">{humanize(verification.qualityStatus)}</span>
            </div>
          )}

          {chainEnabled && (
            <div className="check-row">
              <span className={`check-icon ${blockchain.tone}`}>
                <Icon name={blockchain.icon} size={13} strokeWidth={2.4} />
              </span>
              <span className="check-label">Blockchain record</span>
              <span className="check-note">
                {blockchain.label}
                {chainTxHash && (
                  <>
                    {' · '}
                    <a
                      className="hint-mono"
                      href={`${AMOY_EXPLORER}${chainTxHash}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {chainTxHash.slice(0, 10)}…
                    </a>
                  </>
                )}
              </span>
            </div>
          )}

          <div className="check-row" style={{ borderTop: '1px solid var(--color-line)', marginTop: 4, paddingTop: 12 }}>
            <span className={`check-icon ${retailReached ? 'ok' : 'warn'}`}>
              <Icon name={retailReached ? 'check' : 'info'} size={13} strokeWidth={2.4} />
            </span>
            <span className="check-label">Received at retail</span>
            <span className="check-note">{retailReached ? 'Yes' : 'Not yet'}</span>
          </div>

          <div className="hint" style={{ marginTop: 8 }}>
            {verification.traceEventCount} trace event{verification.traceEventCount === 1 ? '' : 's'} recorded.
          </div>

          {(verification.farmName || verification.farmState || verification.originPlaces?.length || verification.batchId || verification.manufacturingDate || verification.expiryDate || verification.purityPercent != null) && (
            <div style={{ marginTop: 14, borderTop: '1px solid var(--color-line)', paddingTop: 12 }}>
              <div className="section-title" style={{ marginBottom: 6 }}>
                Farm &amp; freshness
              </div>
              {verification.originPlaces && verification.originPlaces.length > 0 ? (
                <div className="check-row">
                  <span className="check-icon ok"><Icon name="sprout" size={13} strokeWidth={2.4} /></span>
                  <span className="check-label">
                    {verification.originPlaces.length === 1 ? 'Origin' : 'Origins'}
                  </span>
                  <span className="check-note">{verification.originPlaces.join(' · ')}</span>
                </div>
              ) : verification.farmName && (
                <div className="check-row">
                  <span className="check-icon ok"><Icon name="sprout" size={13} strokeWidth={2.4} /></span>
                  <span className="check-label">Farm</span>
                  <span className="check-note">
                    {verification.farmName}
                    {verification.farmState ? ` · ${verification.farmState}` : ''}
                  </span>
                </div>
              )}
              {verification.batchId && (
                <div className="check-row">
                  <span className="check-icon ok"><Icon name="factory" size={13} strokeWidth={2.4} /></span>
                  <span className="check-label">Production batch</span>
                  <span className="check-note">{verification.batchId}</span>
                </div>
              )}
              {verification.manufacturingDate && (
                <div className="check-row">
                  <span className="check-icon ok"><Icon name="factory" size={13} strokeWidth={2.4} /></span>
                  <span className="check-label">Manufactured</span>
                  <span className="check-note">{new Date(verification.manufacturingDate).toLocaleDateString('en-IN')}</span>
                </div>
              )}
              {verification.expiryDate && (
                <div className="check-row">
                  <span className="check-icon ok"><Icon name="clock" size={13} strokeWidth={2.4} /></span>
                  <span className="check-label">Best before</span>
                  <span className="check-note">{new Date(verification.expiryDate).toLocaleDateString('en-IN')}</span>
                </div>
              )}
              {verification.purityPercent != null && (
                <div className="check-row">
                  <span className="check-icon ok"><Icon name="shield" size={13} strokeWidth={2.4} /></span>
                  <span className="check-label">Purity</span>
                  <span className="check-note">{verification.purityPercent}% of tests passed</span>
                </div>
              )}
            </div>
          )}
        </div>

        {tests.length > 0 && (
          <div className="card card-pad" style={{ marginBottom: 12 }}>
            <div className="section-title" style={{ marginBottom: 12 }}>
              Tests on this product ({tests.length})
            </div>
            <div className="stack">
              {tests.map((t, i) => (
                <div key={`${t.standardName ?? 'test'}-${t.testedAt ?? i}-${i}`} className="row">
                  <div className="row-main">
                    <div className="row-id">{t.standardName || 'Quality test'}</div>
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
                    <span className={`badge b-${t.result === 'PASS' ? 'success' : t.result === 'FAIL' ? 'danger' : 'warning'}`}>
                      {t.result}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card card-pad" style={{ marginBottom: 12 }}>
          <div className="section-title" style={{ marginBottom: 12 }}>
            Trace
          </div>
          <div className="timeline">
            {journey.map((step, i) => (
              <div key={step.key} className="tl-item">
                <div className="tl-rail">
                  <div className={`tl-dot ${step.status}`} />
                  {i < journey.length - 1 && <div className={`tl-line ${step.status === 'completed' ? 'done' : ''}`} />}
                </div>
                <div className="tl-body">
                  <div className="tl-label">{step.label}</div>
                </div>
              </div>
            ))}
            <div className="tl-item">
              <div className="tl-rail">
                <div className={`tl-dot ${retailReached ? 'completed' : 'upcoming'}`} />
              </div>
              <div className="tl-body">
                <div className="tl-label">Received at retail</div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-row" style={{ justifyContent: 'center', marginTop: 18 }}>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/verify')}>
            <Icon name="scan" size={16} />
            Scan another pack
          </button>
        </div>

        <p style={{ textAlign: 'center', marginTop: 20, fontSize: 12, color: 'var(--color-muted)' }}>
          AgriSafe · Supply chain traceability
        </p>
      </div>
    </div>
  );
}
