/**
 * Global QR entry point, available to every role from the app shell.
 *
 * Scans (or accepts) a code, resolves it against the backend and routes the
 * participant to the object it belongs to. Consumer product tokens fall
 * through to the public verification page.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { stageRole, useAuthStore } from '../../core/auth-store';
import type { QrCredential } from '../../types';
import { QrScanner } from './QrScanner';
import { Icon } from '../icons';

interface ScanQrDialogProps {
  open: boolean;
  onClose: () => void;
}

interface ParsedScan {
  qrId?: string;
  token?: string;
}

/** Pull a QR id, a verify token or a URL out of whatever the camera decoded. */
export function parseScan(raw: string): ParsedScan {
  const text = (raw || '').trim();
  if (!text) return {};

  const qrMatch = text.match(/QR-[A-Z0-9]{6,}/i);
  if (qrMatch) return { qrId: qrMatch[0].toUpperCase() };

  try {
    const url = new URL(text);
    const qrSeg = url.pathname.match(/\/qr\/([^/]+)/i);
    if (qrSeg) return { qrId: decodeURIComponent(qrSeg[1]).toUpperCase() };
    const verifySeg = url.pathname.match(/\/verify\/([^/]+)/i);
    if (verifySeg) return { token: decodeURIComponent(verifySeg[1]) };
    const last = url.pathname.split('/').filter(Boolean).pop();
    if (last) return { token: last };
  } catch {
    /* not a URL */
  }

  if (/^[0-9a-f-]{8,}$/i.test(text)) return { token: text };
  return {};
}

/** Where a resolved QR lives for the current role. */
function routeFor(role: string, qr: QrCredential): string | null {
  const id = qr.objectId;
  if (!id) return null;
  switch (qr.objectType) {
    case 'LOT':
      if (role === 'farmer') return `/farmer/lots/${id}`;
      if (role === 'agent') return `/agent/lots/${id}`;
      if (role === 'nodal') return `/nodal/lots/${id}`;
      return null;
    case 'MANUFACTURER_LOT':
      return role === 'manufacturer' ? `/manufacturer/lots/${id}` : null;
    case 'PACKAGE':
      if (role === 'nodal') return '/nodal/packages';
      if (role === 'supplier') return '/supplier/assignments';
      if (role === 'testing') return '/testing';
      return null;
    case 'BUNDLE':
      if (role === 'distributor') return '/distributor/bundles';
      if (role === 'retailer') return '/retailer/inventory';
      return null;
    default:
      return null;
  }
}

const OBJECT_LABEL: Record<string, string> = {
  LOT: 'Farm lot',
  PACKAGE: 'Package',
  MANUFACTURER_LOT: 'Production lot',
  BUNDLE: 'Bundle',
  PRODUCT_UNIT: 'Product unit',
};

export function ScanQrDialog({ open, onClose }: ScanQrDialogProps) {
  const navigate = useNavigate();
  const role = stageRole(useAuthStore((s) => s.userType));
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState<QrCredential | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const reset = () => {
    setScanning(false);
    setManual('');
    setResolving(false);
    setResolved(null);
    setError(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const handleRaw = async (raw: string) => {
    setScanning(false);
    setError(null);
    const parsed = parseScan(raw);
    if (parsed.qrId) {
      await resolveQrId(parsed.qrId);
      return;
    }
    if (parsed.token) {
      close();
      navigate(`/verify/${encodeURIComponent(parsed.token)}`);
      return;
    }
    setError('That code is not a recognised AgriSafe QR.');
  };

  const resolveQrId = async (qrId: string) => {
    setResolving(true);
    setError(null);
    try {
      const qr = await api.get<QrCredential>(`/qr/${qrId}`);
      setResolved(qr);
    } catch (err) {
      if (err instanceof ApiError && err.httpStatus === 404) {
        setError(`No QR credential found for ${qrId}.`);
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not resolve that QR.');
      }
    } finally {
      setResolving(false);
    }
  };

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manual.trim()) return;
    void handleRaw(manual);
  };

  const target = resolved ? routeFor(role, resolved) : null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Scan QR code" onClick={close}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-icon">
            <Icon name="scan" size={18} />
          </span>
          <div style={{ flex: 1 }}>
            <div className="modal-title">Scan a QR code</div>
            <div className="modal-sub">
              Lots, packages, bundles and consumer packs all work here.
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>

        {scanning ? (
          <>
            <QrScanner
              active
              onScan={handleRaw}
              onClose={() => setScanning(false)}
              onError={(m) => {
                setScanning(false);
                setError(m);
              }}
            />
          </>
        ) : resolved ? (
          <div style={{ textAlign: 'center', padding: '8px 0 4px' }}>
            <div className="modal-title" style={{ marginBottom: 4 }}>
              {OBJECT_LABEL[resolved.objectType ?? ''] ?? resolved.objectType}
            </div>
            <div className="hint-mono" style={{ marginBottom: 6 }}>{resolved.objectId}</div>
            <div className="hint" style={{ marginBottom: 14 }}>
              {resolved.status?.replace(/_/g, ' ').toLowerCase()} · {resolved.qrId}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setResolved(null)}>
                Scan another
              </button>
              {target ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    close();
                    navigate(target);
                  }}
                >
                  Open
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={close}>
                  Done
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => setScanning(true)}
              disabled={resolving}
            >
              <Icon name="scan" size={18} />
              Open camera
            </button>

            <div className="divider">or enter the code</div>

            <form onSubmit={submitManual}>
              <input
                className="input input-mono"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder="e.g. QR-06949612-56E"
                aria-label="QR code"
                autoFocus
              />
              <button
                type="submit"
                className="btn btn-secondary btn-block"
                style={{ marginTop: 10 }}
                disabled={!manual.trim() || resolving}
              >
                {resolving ? 'Looking up…' : 'Look up'}
              </button>
            </form>

            {error && (
              <div className="note note-danger" style={{ marginTop: 14, marginBottom: 0 }}>
                <Icon name="alert" size={16} />
                <div>{error}</div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
