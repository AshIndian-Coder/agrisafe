/**
 * TransferOtpGate — the carrier OTP step that runs before QR scanning.
 *
 * The carrier (supplier/distributor/manufacturer) issues a 6-digit OTP for
 * a batch; the receiver enters it here, the backend verifies it, and only
 * then is QR scanning for those items unlocked.
 */
import { useEffect, useState } from 'react';
import { api, ApiError, API_BASE_URL } from '../../core/api';
import { Button } from '../common/UI';
import { Icon } from '../icons';

interface OtpGateProps {
  objectId: string;
  onVerified: () => void;
}

interface OtpInfo {
  carrierName?: string;
  carrierEmail?: string;
  carrierRole?: string;
  receiverName?: string;
  verified?: boolean;
}

export function OtpGate({ objectId, onVerified }: OtpGateProps) {
  const [otp, setOtp] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [info, setInfo] = useState<OtpInfo | null>(null);

  // Name the sender so the handover is between people, not ids.
  useEffect(() => {
    api
      .get<OtpInfo>(`/transfers/otp/${objectId}`)
      .then((i) => setInfo(i))
      .catch(() => setInfo(null));
  }, [objectId]);

  if (done) {
    return (
      <div className="note note-ok" style={{ marginBottom: 12 }}>
        <Icon name="check" size={15} />
        <div>Transfer OTP verified. You can now scan the QR.</div>
      </div>
    );
  }

  const verify = async () => {
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit OTP from the carrier.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      await api.post('/transfers/verify-otp', { body: { otp, objectId } });
      setDone(true);
      onVerified();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'OTP verification failed');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div style={{ marginBottom: 12 }}>
      {info?.carrierName && (
        <div className="hint" style={{ marginBottom: 8 }}>
          <Icon name="user" size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
          Code sent by <strong>{info.carrierName}</strong>
          {info.carrierRole ? ` · ${info.carrierRole.replace(/_/g, ' ').toLowerCase()}` : ''}
          {info.carrierEmail ? ` · ${info.carrierEmail}` : ''}
        </div>
      )}
      <div className="hint" style={{ marginBottom: 8 }}>
        Enter the transfer OTP issued for <strong>{objectId}</strong>. Each item has its own code.
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input input-mono"
          inputMode="numeric"
          maxLength={6}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="6-digit OTP"
          aria-label="Transfer OTP"
          style={{ letterSpacing: '0.3em', fontWeight: 700, maxWidth: 180 }}
        />
        <Button onClick={() => void verify()} loading={checking} disabled={otp.length !== 6} icon="lock">
          Verify OTP
        </Button>
      </div>
      {error && (
        <div className="note note-danger" style={{ marginTop: 10, marginBottom: 0 }}>
          <Icon name="alert" size={15} />
          <div>{error}</div>
        </div>
      )}
    </div>
  );
}

/**
 * TripOtpGate — the ONE unified OTP for a collecting agent's whole load.
 *
 * The agent issues a single code for everything in the vehicle; the nodal
 * centre verifies it once here, then scan-receives each lot in the load.
 */
export function TripOtpGate({ tripId, onVerified }: { tripId: number; onVerified: () => void }) {
  const [otp, setOtp] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="note note-ok" style={{ marginBottom: 12 }}>
        <Icon name="check" size={15} />
        <div>Load OTP verified for the whole vehicle. You can now scan and receive each lot.</div>
      </div>
    );
  }

  const verify = async () => {
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit load OTP from the collecting agent.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      await api.post(`/agents/trips/${tripId}/verify-otp`, { body: { otp } });
      setDone(true);
      onVerified();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Load OTP verification failed');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div style={{ marginBottom: 12 }}>
      <div className="hint" style={{ marginBottom: 8 }}>
        One OTP covers this agent's entire load. Ask the collecting agent for the
        load OTP and enter it once — every lot in the vehicle is then unlocked.
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input input-mono"
          inputMode="numeric"
          maxLength={6}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="6-digit load OTP"
          aria-label="Load OTP"
          style={{ letterSpacing: '0.3em', fontWeight: 700, maxWidth: 200 }}
        />
        <Button onClick={() => void verify()} loading={checking} disabled={otp.length !== 6} icon="lock">
          Verify load OTP
        </Button>
      </div>
      {error && (
        <div className="note note-danger" style={{ marginTop: 10, marginBottom: 0 }}>
          <Icon name="alert" size={15} />
          <div>{error}</div>
        </div>
      )}
    </div>
  );
}

/** Download a load report (PDF or CSV) with the signed-in user's token. */
export async function downloadTripReport(tripId: number, format: 'pdf' | 'csv', token: string | null): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/agents/trips/${tripId}/report.${format}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(`Report download failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `agrisafe-load-${tripId}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Big display for a freshly issued carrier OTP, naming the person at the
 * next node who will verify it.
 */
export function IssuedOtpCard(
  otp: string,
  expiresAt?: string,
  receiverName?: string,
  receiverEmail?: string,
  receiverRole?: string,
) {
  return (
    <div className="scan-success" style={{ marginTop: 12 }}>
      <span className="scan-success-tick">
        <Icon name="lock" size={20} />
      </span>
      <div>
        <div className="scan-success-title">Transfer OTP: {otp}</div>
        {receiverName && (
          <div className="hint">
            For <strong>{receiverName}</strong>
            {receiverEmail ? ` (${receiverEmail})` : ''}
            {receiverRole ? ` · ${receiverRole.replace(/_/g, ' ').toLowerCase()}` : ''} - they verify it
            at the next node.
          </div>
        )}
        <div className="hint">
          {expiresAt ? `Valid until ${new Date(expiresAt).toLocaleTimeString('en-IN')}. ` : ''}
          Hand it to the receiver; they enter it before accepting the goods.
        </div>
      </div>
    </div>
  );
}
