/**
 * RotatingQr
 *
 * The printed QR image never changes. The 6-character code underneath it
 * rotates every two seconds: the backend derives it with
 * HMAC-SHA256(dynamicSecret, `${qrId}:${timeWindow}`) and accepts only the
 * current window (plus a small tolerance for clock skew).
 *
 * The countdown ring is driven straight from the server-provided
 * `windowEndsAt`, so it stays in phase even if the device clock is wrong.
 */
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, API_BASE_URL } from '../../core/api';
import type { QrCredential, RotatingCode } from '../../types';
import { Icon } from '../icons';

interface RotatingQrProps {
  qrId: string;
  /** Rendered width of the QR image in px. */
  size?: number;
  title?: string;
  hint?: string;
  /** Smaller layout for list rows: QR thumbnail + code on one line. */
  compact?: boolean;
  /** Hide the QR image and show only the rotating code (e.g. in a modal). */
  codeOnly?: boolean;
}

type Phase = 'loading' | 'active' | 'inactive' | 'error';

export function RotatingQr({
  qrId,
  size = 180,
  title = 'Rotating QR',
  hint,
  compact = false,
  codeOnly = false,
}: RotatingQrProps) {  const [phase, setPhase] = useState<Phase>('loading');
  const [code, setCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [credential, setCredential] = useState<QrCredential | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const deadlineRef = useRef(0);
  const windowMsRef = useRef(2000);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    setPhase('loading');
    setCode(null);
    setMessage(null);
    setCredential(null);
    setImageFailed(false);

    const paintRing = () => {
      const el = ringRef.current;
      if (!el) return;
      const windowMs = windowMsRef.current || 2000;
      const remaining = deadlineRef.current - Date.now();
      const pct = Math.max(0, Math.min(1, remaining / windowMs));
      el.style.background =
        `conic-gradient(var(--color-forest) ${pct * 360}deg, var(--color-line-soft) 0deg)`;
      if (remaining > -250) requestAnimationFrame(paintRing);
    };

    const load = async () => {
      try {
        const res = await api.get<RotatingCode>(`/qr/${qrId}/current-code`);
        if (cancelled) return;

        const windowMs = (res.windowSeconds || 2) * 1000;
        windowMsRef.current = windowMs;

        // windowEndsAt is a multiple of the window on the server clock. The
        // midpoint of the window is the best estimate of "server now", which
        // gives us the server-vs-device clock skew without trusting either.
        const receivedAt = Date.now();
        const estimatedServerNow = res.windowEndsAt - windowMs / 2;
        const skew = estimatedServerNow - receivedAt;
        const localDeadline = res.windowEndsAt - skew;
        deadlineRef.current = localDeadline;

        setCode(res.code);
        setPhase('active');
        requestAnimationFrame(paintRing);

        const delay = Math.min(Math.max(localDeadline - Date.now(), 250), windowMs) + 120;
        timer = window.setTimeout(load, delay);
      } catch (err) {
        if (cancelled) return;
        const status = err instanceof ApiError ? err.httpStatus : 0;
        if (status === 400 || status === 404) {
          setPhase('inactive');
          setMessage(
            err instanceof ApiError ? err.message : 'This QR is no longer active.',
          );
          // Show what state it is in (consumed, expired, revoked…).
          try {
            const qr = await api.get<QrCredential>(`/qr/${qrId}`);
            if (!cancelled) setCredential(qr);
          } catch {
            /* status is best effort */
          }
        } else {
          setPhase('error');
          setMessage(err instanceof ApiError ? err.message : 'Could not read the rotating code.');
        }
      }
    };

    load();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [qrId]);

  const imageUrl = `${API_BASE_URL}/qr/${encodeURIComponent(qrId)}/image`;
  const statusLabel = credential?.status ?? (phase === 'inactive' ? 'INACTIVE' : null);

  if (compact) {
    return (
      <div className="rq-compact">
        {!codeOnly && !imageFailed && (
          <img
            className="rq-compact-img"
            src={imageUrl}
            alt={`QR code for ${qrId}`}
            onError={() => setImageFailed(true)}
          />
        )}
        <div className="rq-compact-body">
          <div className="hint-mono">{qrId}</div>
          {phase === 'active' && code ? (
            <div className="rq-compact-code">
              <span key={code} className="rq-code-pop">{code}</span>
              <span className="rq-window">rotates every 2s</span>
            </div>
          ) : (
            <div className="rq-window">{message ?? statusLabel ?? 'Reading…'}</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rq-card">
      <div className="rq-title">{title}</div>

      {!codeOnly && (
        <div className="rq-image-wrap" style={{ width: size + 24 }}>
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
        </div>
      )}

      {phase === 'active' && code && (
        <div className="rq-code-row">
          <div className="rq-ring" ref={ringRef} aria-hidden="true">
            <span key={code} className="rq-ring-code rq-code-pop">{code}</span>
          </div>
          <div className="rq-code-meta">
            <span className="rq-code-big" key={`big-${code}`}>{code}</span>
            <span className="rq-window">new code every 2s</span>
          </div>
        </div>
      )}

      {phase === 'loading' && <div className="rq-status">Reading rotating code…</div>}

      {phase !== 'active' && phase !== 'loading' && (
        <div className={`rq-status ${phase === 'inactive' ? 'rq-status-muted' : 'rq-status-error'}`}>
          <Icon name={phase === 'inactive' ? 'check' : 'alert'} size={15} />
          <span>
            {statusLabel ? `${statusLabel.replace(/_/g, ' ').toLowerCase()} · ` : ''}
            {message ?? 'Rotating code unavailable'}
          </span>
        </div>
      )}

      <div className="hint-mono rq-id">{qrId}</div>
      {hint && <div className="hint rq-hint">{hint}</div>}
    </div>
  );
}

/**
 * Just the QR image (no polling) for list rows, so the code stays scannable
 * without one rotating-code request per row every two seconds.
 */
export function QrThumb({ qrId, size = 52 }: { qrId: string; size?: number }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <div className="hint-mono">{qrId}</div>;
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
