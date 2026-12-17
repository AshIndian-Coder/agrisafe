/**
 * ScanQrButton — the receiving-side QR flow, used under every lot / package
 * / bundle the current role can take custody of.
 *
 * Flow: tap → if GPS is off, a popup asks the participant to switch location
 * on (scanning only starts once a real fix exists) → camera opens (no manual
 * code entry anywhere) → the scanned QR must match this item → the backend
 * checks the stage's scan life and who is allowed to spend it.
 */
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../core/api';
import { parseScan } from '../../core/qr';
import { QrScanner } from './QrScanner';
import { Icon } from '../icons';
import { Button } from '../common/UI';
import { Portal } from '../common/Portal';
import type { GpsStatus } from '../../hooks/useGps';
import type { QrCredential } from '../../types';

export interface GpsLike {
  status: GpsStatus;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  error: string | null;
  request: () => void;
}

export interface ScanVerification {
  qrId: string;
}

interface ScanQrButtonProps {
  gps: GpsLike;
  /** The QR credential this item expects. A different QR is rejected. */
  expectedQrId?: string;
  /** Human label for mismatch errors, e.g. "this lot". */
  expectedLabel?: string;
  onVerified: (v: ScanVerification) => void;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  disabled?: boolean;
}

export function ScanQrButton({
  gps,
  expectedQrId,
  expectedLabel = 'this item',
  onVerified,
  label = 'Scan QR',
  size = 'md',
  fullWidth = false,
  disabled = false,
}: ScanQrButtonProps) {
  const [phase, setPhase] = useState<'idle' | 'location' | 'scanning' | 'matching' | 'consumed'>('idle');
  const [error, setError] = useState<string | null>(null);
  const wantScanRef = useRef(false);

  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;

  // Once the location popup has been shown, start scanning automatically
  // as soon as a real fix arrives.
  useEffect(() => {
    if (wantScanRef.current && gpsReady) {
      wantScanRef.current = false;
      setPhase('scanning');
    }
  }, [gpsReady]);

  const openScanner = () => {
    setError(null);
    if (!gpsReady) {
      wantScanRef.current = true;
      setPhase('location');
      gps.request();
      return;
    }
    setPhase('scanning');
  };

  const closeAll = () => {
    wantScanRef.current = false;
    setPhase('idle');
    setError(null);
  };

  const handleScan = async (raw: string) => {
    setPhase('matching');
    setError(null);
    const parsed = parseScan(raw);
    const qrId = parsed.qrId;

    if (!qrId) {
      setError('That is not an AgriSafe QR code. Try again.');
      setPhase('scanning');
      return;
    }

    if (expectedQrId && qrId.toUpperCase() !== expectedQrId.toUpperCase()) {
      setError(`This QR belongs to a different item, not ${expectedLabel}. Scan the QR attached to ${expectedLabel}.`);
      setPhase('scanning');
      return;
    }

    try {
      // A consumed QR must never proceed: report the rescan as a malicious
      // replay attempt (critical flag for the government/police desk).
      const cred = await api.get<QrCredential>(`/qr/${qrId}`);
      if (cred.status && cred.status !== 'ACTIVE') {
        try {
          await api.post(`/qr/${qrId}/report-rescan`, {
            body: {
              latitude: gps.latitude ?? undefined,
              longitude: gps.longitude ?? undefined,
            },
          });
        } catch {
          /* reporting is best-effort; the backend also flags consume attempts */
        }
        setPhase('consumed');
        return;
      }

      // The scan-life check happens server-side at the handover endpoint.
      closeAll();
      onVerified({ qrId });
    } catch (err) {
      if (err instanceof ApiError && (err.httpStatus === 400 || err.httpStatus === 404)) {
        setError(err.message || 'This QR is no longer active.');
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not verify that QR. Try again.');
      }
      setPhase('scanning');
    }
  };

  const locDenied = gps.status === 'denied';

  return (
    <>
      <Button
        onClick={openScanner}
        disabled={disabled}
        size={size}
        fullWidth={fullWidth}
        icon="scan"
        variant="primary"
      >
        {label}
      </Button>

      {phase === 'idle' && error && (
        <div className="note note-danger" style={{ marginTop: 10, marginBottom: 0 }}>
          <Icon name="alert" size={15} />
          <div>{error}</div>
        </div>
      )}

      {phase === 'location' && (
        <Portal>
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Location required" onClick={closeAll}>
          <div className="modal" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-icon"><Icon name="pin" size={18} /></span>
              <div style={{ flex: 1 }}>
                <div className="modal-title">Switch on location first</div>
                <div className="modal-sub">
                  Your exact location is stamped on the custody trail, so scanning
                  only starts once a real GPS fix is available.
                </div>
              </div>
            </div>

            {locDenied ? (
              <div className="note note-danger" style={{ marginBottom: 14 }}>
                <Icon name="alert" size={16} />
                <div>
                  Location is blocked for this site. Allow it in your browser's
                  site settings, then come back and tap Scan QR again.
                </div>
              </div>
            ) : (
              <div className="hint" style={{ marginBottom: 14 }}>
                {gps.status === 'requesting'
                  ? 'Waiting for a location fix…'
                  : 'Location is currently off or unavailable.'}
                {gps.error ? ` ${gps.error}` : ''}
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={closeAll}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={gps.status === 'requesting'}
                onClick={() => gps.request()}
              >
                <Icon name="pin" size={15} />
                {gps.status === 'requesting' ? 'Finding location…' : 'Use my location'}
              </button>
            </div>
          </div>
        </div>
        </Portal>
      )}

      {phase === 'scanning' && (
        <Portal>
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Scan QR code" onClick={closeAll}>
          <div className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-icon"><Icon name="scan" size={18} /></span>
              <div style={{ flex: 1 }}>
                <div className="modal-title">Scan the QR</div>
                <div className="modal-sub">
                  Point the camera at the QR attached to {expectedLabel}. It must match exactly.
                </div>
              </div>
            </div>

            <QrScanner
              active
              onScan={handleScan}
              onClose={closeAll}
              onError={(m) => {
                setError(m);
                setPhase('idle');
              }}
            />

            {error && (
              <div className="note note-danger" style={{ marginTop: 12, marginBottom: 0 }}>
                <Icon name="alert" size={16} />
                <div>{error}</div>
              </div>
            )}
          </div>
        </div>
        </Portal>
      )}

      {phase === 'consumed' && (
        <Portal>
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="QR already consumed" onClick={closeAll}>
          <div className="modal" style={{ maxWidth: 430 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-icon" style={{ background: 'var(--color-danger-soft)', color: 'var(--color-danger)' }}>
                <Icon name="alert" size={18} />
              </span>
              <div style={{ flex: 1 }}>
                <div className="modal-title" style={{ color: 'var(--color-danger)' }}>QR already consumed</div>
                <div className="modal-sub">
                  This QR was already used for a completed handover. Re-scanning a
                  consumed QR is treated as a malicious replay attempt and has been
                  reported to the authorities (government/police desk) with your
                  location and device details.
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={closeAll}>
                Understood
              </button>
            </div>
          </div>
        </div>
        </Portal>
      )}

      {phase === 'matching' && (
        <Portal>
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Verifying QR">
          <div className="modal" style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <span className="modal-icon"><Icon name="shield" size={18} /></span>
              <div>
                <div className="modal-title">Verifying QR…</div>
                <div className="modal-sub">Checking the code with the backend.</div>
              </div>
            </div>
          </div>
        </div>
        </Portal>
      )}
    </>
  );
}
