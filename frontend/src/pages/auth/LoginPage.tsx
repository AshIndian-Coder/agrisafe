/**
 * Login: email OTP, then AgriSafe PIN.
 * The OTP is generated and verified by the AgriSafe backend:
 *   POST /auth/otp/send   → emails a 6-digit code (5-minute expiry)
 *   POST /auth/otp/verify → validates it and reports whether the account exists
 *   POST /auth/login      → email + PIN → session
 */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { Icon, Logo } from '../../components/icons';
import { Button } from '../../components/common/UI';
import { FarmToCityScene } from '../../components/auth/FarmToCityScene';
import type { AuthResponse } from '../../types';

type Step = 'email' | 'otp' | 'pin';

const STEPS: Step[] = ['email', 'otp', 'pin'];

export function LoginPage() {
  const navigate = useNavigate();
  const setFromResponse = useAuthStore((s) => s.setFromResponse);

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [adminPin, setAdminPin] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const adminSession = useAuthStore((s) => s.signedIn && s.userType === 'SYSTEM_ADMIN');

  /** Quick entry for the admin console: the admin account's PIN, no OTP step. */
  const openAdmin = async () => {
    if (adminSession) {
      navigate('/admin');
      return;
    }
    if (adminPin.length !== 6) return;
    setAdminBusy(true);
    setAdminError(null);
    try {
      const res = await api.post<AuthResponse>('/auth/login', {
        body: { email: 'admin.agrisafe@gmail.com', pin: adminPin },
        auth: false,
      });
      setFromResponse(res);
      navigate('/admin');
    } catch (err) {
      setAdminError(err instanceof ApiError ? err.message : 'Admin sign-in failed');
    } finally {
      setAdminBusy(false);
    }
  };

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const handleSendOtp = async () => {
    if (!email.includes('@')) return;
    setLoading(true);
    setError(null);
    setStatus(`Sending a code to ${email}…`);

    try {
      await api.post('/auth/otp/send', { body: { email }, auth: false });
      setStatus('Code sent. Check your inbox.');
      setResendIn(30);
      setStep('otp');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the code. Try again.');
      setStatus('');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) return;
    setLoading(true);
    setError(null);

    try {
      const res = await api.post<{ verified: boolean; userExists: boolean; email: string; emailVerifiedToken?: string }>(
        '/auth/otp/verify',
        { body: { email, otp }, auth: false },
      );
      setOtpToken(res?.emailVerifiedToken ?? null);

      if (res && res.userExists === false) {
        setError('No account found for this email. Create one first.');
        return;
      }

      setStatus('Email verified. Enter your PIN.');
      setStep('pin');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That code is not valid. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (pin.length !== 6) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<AuthResponse>('/auth/login', {
        body: { email, pin, ...(otpToken ? { otpToken } : {}) },
        auth: false,
      });
      setFromResponse(res);
      redirectToRole(res.user_type);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed. Check your PIN and try again.');
    } finally {
      setLoading(false);
    }
  };

  const redirectToRole = (userType: string) => {
    switch (userType) {
      case 'FARMER': navigate('/farmer'); break;
      case 'COLLECTING_AGENT': navigate('/agent'); break;
      case 'NODAL_CENTER_AGENT': navigate('/nodal'); break;
      case 'TESTING_AGENT': navigate('/testing'); break;
      case 'MANUFACTURER_EMPLOYEE': navigate('/manufacturer'); break;
      case 'DISTRIBUTOR_EMPLOYEE': navigate('/distributor'); break;
      case 'RETAILER': navigate('/retailer'); break;
      case 'GOVERNMENT_EMPLOYEE':
      case 'GOVERNMENT_INVESTIGATOR': navigate('/government'); break;
      case 'SUPPLIER': navigate('/supplier'); break;
      default: navigate('/');
    }
  };

  const stepIndex = STEPS.indexOf(step);

  return (
    <div className="auth-screen">
      <div className="admin-corner">
        <span className="admin-corner-label">
          <Icon name="shield" size={14} /> Admin
        </span>
        {adminSession ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void openAdmin()}>
            Open console
          </button>
        ) : (
          <>
            <input
              className="input input-mono admin-corner-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="PIN"
              aria-label="Admin PIN"
              value={adminPin}
              onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && void openAdmin()}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void openAdmin()}
              disabled={adminPin.length !== 6 || adminBusy}
            >
              {adminBusy ? 'Opening…' : 'Open'}
            </button>
          </>
        )}
        {adminError && <span className="admin-corner-error">{adminError}</span>}
      </div>

      <aside className="auth-side">
        <div className="auth-side-inner">
          <div>
            <div className="brand" style={{ padding: 0 }}>
              <span className="brand-mark">
                <Logo size={20} />
              </span>
              <div>
                <div className="brand-name">AgriSafe</div>
                <div className="brand-role">Supply chain traceability</div>
              </div>
            </div>

            <h1 className="auth-headline">
              Trace every lot from <em>farm to shelf</em>.
            </h1>
            <p className="auth-blurb">
              One account for your stage of the chain. Record custody, quality checks and handovers, each with GPS
              and a PIN.
            </p>

            <div className="auth-points">
              {[
                { icon: 'sprout' as const, text: 'Register lots and follow them downstream.' },
                { icon: 'scan' as const, text: 'Confirm collection with GPS and a PIN.' },
                { icon: 'flask' as const, text: 'Record lab results against FSSAI standards.' },
                { icon: 'shield' as const, text: 'Investigate fraud before products reach the shelf.' },
              ].map((point) => (
                <div key={point.text} className="auth-point">
                  <span className="auth-point-icon">
                    <Icon name={point.icon} size={13} />
                  </span>
                  {point.text}
                </div>
              ))}
            </div>
          </div>
        </div>
        <FarmToCityScene />
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-brand">
            <span className="brand-mark" style={{ width: 32, height: 32, borderRadius: 8 }}>
              <Logo size={17} />
            </span>
            <div>
              <div className="auth-title">Sign in</div>
              <div className="auth-sub">Use your email and 6-digit PIN</div>
            </div>
          </div>

          <div className="step-dots" aria-hidden="true" style={{ '--step': stepIndex } as CSSProperties}>
            {STEPS.map((s, i) => (
              <span key={s} className={`step-dot ${i < stepIndex ? 'done' : ''} ${i === stepIndex ? 'on' : ''}`} />
            ))}
          </div>

          {step === 'email' && (
            <div className="step-enter">
              <div className="field">
                <label className="label" htmlFor="login-email">
                  Email address
                </label>
                <input
                  id="login-email"
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleSendOtp()}
                />
                <div className="hint">We'll email you a 6-digit code.</div>
              </div>

              <Button onClick={handleSendOtp} disabled={!email.includes('@')} loading={loading} fullWidth size="lg">
                Send code
              </Button>
            </div>
          )}

          {step === 'otp' && (
            <div className="step-enter">
              <p className="hint" style={{ marginTop: 0, marginBottom: 12 }}>
                Enter the code sent to <strong style={{ color: 'var(--color-ink)' }}>{email}</strong>.
              </p>
              <div className="field">
                <label className="label" htmlFor="login-otp">
                  Verification code
                </label>
                <input
                  id="login-otp"
                  className="input input-center"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleVerifyOtp()}
                />
              </div>

              <Button onClick={handleVerifyOtp} disabled={otp.length !== 6} loading={loading} fullWidth size="lg">
                Verify code
              </Button>
              <Button
                variant="ghost"
                fullWidth
                style={{ marginTop: 6 }}
                disabled={resendIn > 0 || loading}
                onClick={handleSendOtp}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </Button>
              <Button
                variant="ghost"
                fullWidth
                onClick={() => { setOtpToken(null); setError(null); setStatus(''); setStep('pin'); }}
              >
                Use PIN instead
              </Button>
              <Button
                variant="ghost"
                fullWidth
                onClick={() => { setStep('email'); setOtp(''); setOtpToken(null); setError(null); setStatus(''); }}
              >
                Change email
              </Button>
            </div>
          )}

          {step === 'pin' && (
            <div className="step-enter">
              <p className="hint" style={{ marginTop: 0, marginBottom: 12 }}>
                Enter the PIN for <strong style={{ color: 'var(--color-ink)' }}>{email}</strong>.
              </p>
              <div className="field">
                <label className="label" htmlFor="login-pin">
                  6-digit PIN
                </label>
                <input
                  id="login-pin"
                  className="input input-center"
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                />
              </div>

              <Button onClick={handleLogin} disabled={pin.length !== 6} loading={loading} fullWidth size="lg">
                Sign in
              </Button>
              <Button variant="ghost" fullWidth style={{ marginTop: 6 }} onClick={() => { setStep('otp'); setPin(''); setError(null); }}>
                Use a code instead
              </Button>
            </div>
          )}

          {error && (
            <div className="note note-danger" style={{ marginTop: 16, marginBottom: 0 }}>
              <Icon name="alert" size={15} />
              <div>{error}</div>
            </div>
          )}

          {status && !error && (
            <div className="note note-ok" style={{ marginTop: 16, marginBottom: 0 }}>
              <Icon name="checkCircle" size={15} />
              <div>{status}</div>
            </div>
          )}

          <p className="auth-alt">
            New to AgriSafe? <Link to="/register">Create an account</Link>
          </p>
          <p className="auth-alt">
            Shopping? <Link to="/shop">Browse products and scan any pack</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
