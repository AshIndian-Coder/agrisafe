/**
 * QrCard — the holder-facing QR.
 *
 * Only the printed QR image is ever shown. Each stage allows a limited number
 * of scans by a limited set of roles (the scan-life model); the backend
 * enforces it at the handover endpoint and reports any other scanner.
 */
import { useEffect, useState } from 'react';
import { api, API_BASE_URL } from '../../core/api';
import type { QrCredential } from '../../types';
import { Icon } from '../icons';

interface QrCardProps {
  qrId: string;
  /** Rendered width of the QR image in px. */
  size?: number;
  title?: string;
  hint?: string;
}

type Phase = 'loading' | 'active' | 'inactive' | 'error';

export function QrCard({ qrId, size = 200, title = 'QR code', hint }: QrCardProps) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [status, setStatus] = useState<string | null>(null);
  const [consumedAt, setConsumedAt] = useState<string | null>(null);
  const [scanLife, setScanLife] = useState<number | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setStatus(null);
    setConsumedAt(null);
    setScanLife(null);
    setScanCount(0);
    setImageFailed(false);

    api
      .get<QrCredential>(`/qr/${qrId}`)
      .then((qr) => {
        if (cancelled) return;
        setStatus(qr.status ?? null);
        setConsumedAt(qr.consumedAt ?? null);
        setScanLife(qr.scanLife ?? null);
        setScanCount(qr.scanCount ?? 0);
        setPhase(qr.status === 'ACTIVE' ? 'active' : 'inactive');
      })
      .catch(() => {
        if (!cancelled) setPhase('error');
      });

    return () => {
      cancelled = true;
    };
  }, [qrId]);

  const imageUrl = `${API_BASE_URL}/qr/${encodeURIComponent(qrId)}/image`;
  const consumed = phase === 'inactive' && status === 'CONSUMED';
  // The label is permanent; a stage's scan allowance is what runs out.
  const lifeUsed = scanLife != null && scanLife > 0 && scanCount >= scanLife;

  return (
    <div className="rq-card">
      <div className="rq-title">{title}</div>

      <div className={`rq-image-wrap${consumed ? ' rq-consumed' : ''}`} style={{ width: size + 24 }}>
        {imageFailed ? (
          <div className="rq-image-fallback" style={{ width: size, height: size }}>
            <Icon name="scan" size={28} />
            <span>QR image unavailable</span>
          </div>
        ) : (
          <img
            className="rq-image"
            style={{ width: size, height: size }}
            src={imageUrl}
            alt={`QR code for ${qrId}`}
            onError={() => setImageFailed(true)}
          />
        )}
        {consumed && <span className="rq-stamp">Consumed</span>}
      </div>

      {/* Never over the code itself: an overlay hides the modules a camera
          needs to decode. The stamp sits below the QR. */}
      {lifeUsed && !consumed && (
        <span className="rq-stamp rq-stamp-live">Scan life used</span>
      )}

      {phase === 'active' && (
        <div className="rq-status rq-status-active">
          <Icon name="check" size={14} />
          <span>
            {scanLife != null
              ? `Scan ${Math.min(scanCount, scanLife)} of ${scanLife} used this stage`
              : 'Active · ready to scan'}
          </span>
        </div>
      )}

      {consumed && (
        <div className="rq-status rq-status-muted">
          <Icon name="lock" size={14} />
          <span>
            QR consumed &amp; locked
            {consumedAt ? ` at ${new Date(consumedAt).toLocaleString('en-IN')}` : ''}
          </span>
        </div>
      )}

      {phase === 'inactive' && !consumed && (
        <div className="rq-status rq-status-muted">
          <Icon name="shield" size={14} />
          <span>{status ? `${status.replace(/_/g, ' ').toLowerCase()} · this QR has been used` : 'This QR is no longer active'}</span>
        </div>
      )}

      {phase === 'error' && (
        <div className="rq-status rq-status-error">
          <Icon name="alert" size={14} />
          <span>Could not read QR status</span>
        </div>
      )}

      {phase === 'loading' && <div className="rq-status">Reading QR status…</div>}

      {hint && <div className="hint rq-hint">{hint}</div>}
    </div>
  );
}

/** Backwards-compatible name used across the desks. */
export const RotatingQr = QrCard;

/**
 * Just the QR image for list rows (no requests beyond the image itself).
 */
export function QrThumb({ qrId, size = 52 }: { qrId: string; size?: number }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="qr-thumb-fallback" style={{ width: size, height: size }} aria-hidden="true">
        <Icon name="scan" size={18} />
      </span>
    );
  }

  return (
    <img
      className="qr-thumb"
      style={{ width: size, height: size }}
      src={`${API_BASE_URL}/qr/${encodeURIComponent(qrId)}/image`}
      alt={`QR code ${qrId}`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
