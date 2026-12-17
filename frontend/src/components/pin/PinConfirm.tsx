/**
 * Reusable 6-digit PIN confirmation.
 * The PIN is never stored or logged. It is verified against the signed-in
 * user's hash by the backend ({@code POST /auth/verify-pin}) before the
 * protected action runs, so a wrong PIN never reaches the action endpoint.
 */
import { useState, useRef, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { Icon } from '../icons';
import { Portal } from '../common/Portal';

interface PinConfirmProps {
  open: boolean;
  title: string;
  subtitle: string;
  onConfirm: (pin: string) => Promise<void>;
  onCancel: () => void;
  error?: string | null;
  loading?: boolean;
}

const EMPTY_PIN = ['', '', '', '', '', ''];

export function PinConfirm({ open, title, subtitle, onConfirm, onCancel, error, loading }: PinConfirmProps) {
  const [digits, setDigits] = useState<string[]>(EMPTY_PIN);
  const [submitting, setSubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const inFlight = useRef(false);

  useEffect(() => {
    if (open) {
      setDigits(EMPTY_PIN);
      setSubmitting(false);
      setVerifyError(null);
      inFlight.current = false;
      const t = setTimeout(() => inputRefs.current[0]?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [open]);

  // A rejected action is cleared so the user can retype without hunting for
  // the field. Verification failures are handled inside submit().
  useEffect(() => {
    if (error) {
      setDigits(EMPTY_PIN);
      setSubmitting(false);
      const t = setTimeout(() => inputRefs.current[0]?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [error]);

  if (!open) return null;

  const displayError = error || verifyError;
  const isBusy = Boolean(loading) || submitting;

  const submit = async (pin: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setVerifyError(null);
    try {
      try {
        await api.post('/auth/verify-pin', {
          body: { pin },
          // A 401 here means "wrong PIN", not "expired session" — do not
          // refresh and retry, or one typo would burn two attempts.
          retryOnUnauthorized: false,
        });
      } catch (err) {
        setVerifyError(err instanceof ApiError ? err.message : 'Could not verify your PIN. Try again.');
        setDigits(EMPTY_PIN);
        setTimeout(() => inputRefs.current[0]?.focus(), 120);
        return;
      }
      try {
        await onConfirm(pin);
      } catch {
        // The parent page surfaces action errors through its own banner or
        // the `error` prop; the PIN itself was valid.
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...digits];
    next[index] = value.slice(-1);
    setDigits(next);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (next.every((d) => d !== '')) {
      submit(next.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'Escape' && !isBusy) {
      onCancel();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 0) return;
    const next = pasted.split('').concat(Array(6 - pasted.length).fill(''));
    setDigits(next.slice(0, 6));
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();

    if (pasted.length === 6) {
      submit(pasted);
    }
  };

  return (
    <Portal>
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onCancel();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <span className="modal-icon">
            <Icon name="lock" size={16} />
          </span>
          <div className="modal-title">{title}</div>
        </div>

        <p className="modal-sub">{subtitle}</p>

        <div className={`pin-row ${displayError ? 'invalid' : ''}`}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              className={`pin-box ${d ? 'filled' : ''}`}
              type="password"
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onPaste={i === 0 ? handlePaste : undefined}
              disabled={isBusy}
              aria-label={`PIN digit ${i + 1}`}
            />
          ))}
        </div>

        {displayError && (
          <div className="note note-danger" style={{ marginTop: 12, marginBottom: 0 }}>
            <Icon name="alert" size={16} />
            <div>{displayError}</div>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={isBusy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isBusy || digits.some((d) => !d)}
            onClick={() => submit(digits.join(''))}
          >
            {isBusy ? 'Confirming…' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
    </Portal>
  );
}
