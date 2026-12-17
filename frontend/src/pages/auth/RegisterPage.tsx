/**
 * Register: email OTP, then role, name and PIN.
 * The OTP is generated and verified by the AgriSafe backend:
 *   POST /auth/otp/send-signup   → emails a 6-digit code (5-minute expiry)
 *   POST /auth/otp/verify-signup → validates it
 *   POST /auth/signup            → email + name + userType + PIN → session
 */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { Icon, Logo, type IconName } from '../../components/icons';
import { Button } from '../../components/common/UI';
import { FarmToCityScene } from '../../components/auth/FarmToCityScene';
import type { AuthResponse } from '../../types';

type Step = 'email' | 'otp' | 'details';

const STEPS: Step[] = ['email', 'otp', 'details'];

/**
 * Roles the backend `/auth/signup` endpoint accepts.
 * NODAL_CENTER_AGENT is absent: nodal-centre staff are provisioned by an
 * administrator.
 */
const ROLES: { value: string; label: string; icon: IconName }[] = [
  { value: 'FARMER', label: 'Farmer', icon: 'sprout' },
  { value: 'COLLECTING_AGENT', label: 'Collection agent', icon: 'truck' },
  { value: 'TESTING_AGENT', label: 'Quality tester', icon: 'flask' },
  { value: 'SUPPLIER', label: 'Supplier', icon: 'truck' },
  { value: 'MANUFACTURER_EMPLOYEE', label: 'Manufacturer', icon: 'factory' },
  { value: 'DISTRIBUTOR_EMPLOYEE', label: 'Distributor', icon: 'truck' },
  { value: 'RETAILER', label: 'Retailer', icon: 'store' },
  { value: 'GOVERNMENT_EMPLOYEE', label: 'Government officer', icon: 'landmark' },
];

export function RegisterPage() {
  const navigate = useNavigate();
  const setFromResponse = useAuthStore((s) => s.setFromResponse);

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [userType, setUserType] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [resendIn, setResendIn] = useState(0);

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
      await api.post('/auth/otp/send-signup', { body: { email }, auth: false });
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
      await api.post('/auth/otp/verify-signup', { body: { email, otp }, auth: false });
      setStatus('Email verified. Add your details.');
      setStep('details');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That code is not valid. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    if (!name.trim() || !userType || pin.length !== 6 || pin !== pinConfirm) {
      if (pin !== pinConfirm) setError('The two PINs do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<AuthResponse>('/auth/signup', {
        body: { email, name: name.trim(), userType, pin, otp },
        auth: false,
      });
      setFromResponse(res);
      redirectToRole(res.user_type);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Try again.');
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
              Start your <em>traceability record</em>.
            </h1>
            <p className="auth-blurb">
              Your role decides which tools you get. Every custody transfer, test result and handover is tied to
              your account.
            </p>

            <div className="auth-points">
              {[
                { icon: 'lock' as const, text: 'Email OTP and a PIN protect every sensitive action.' },
                { icon: 'pin' as const, text: 'GPS and timestamps are attached to custody transfers.' },
                { icon: 'flag' as const, text: 'Failed tests and replay attempts raise flags automatically.' },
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
              <div className="auth-title">Create account</div>
              <div className="auth-sub">Verify your email, then choose your role</div>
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
                <label className="label" htmlFor="reg-email">
                  Email address
                </label>
                <input
                  id="reg-email"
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
                <label className="label" htmlFor="reg-otp">
                  Verification code
                </label>
                <input
                  id="reg-otp"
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
                onClick={() => { setStep('email'); setOtp(''); setError(null); setStatus(''); }}
              >
                Change email
              </Button>
            </div>
          )}

          {step === 'details' && (
            <div className="step-enter">
              <div className="field">
                <label className="label" htmlFor="reg-name">
                  Full name
                </label>
                <input
                  id="reg-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ravi Kumar"
                  autoFocus
                />
              </div>

              <div className="field">
                <label className="label">Your role</label>
                <div className="role-grid">
                  {ROLES.map((role) => (
                    <button
                      key={role.value}
                      type="button"
                      onClick={() => setUserType(role.value)}
                      className={`role-option ${userType === role.value ? 'selected' : ''}`}
                      aria-pressed={userType === role.value}
                    >
                      <Icon name={role.icon} size={14} />
                      {role.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid-form">
                <div className="field">
                  <label className="label" htmlFor="reg-pin">
                    6-digit PIN
                  </label>
                  <input
                    id="reg-pin"
                    className="input input-center"
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    inputMode="numeric"
                    maxLength={6}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="reg-pin-2">
                    Confirm PIN
                  </label>
                  <input
                    id="reg-pin-2"
                    className="input input-center"
                    type="password"
                    value={pinConfirm}
                    onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    inputMode="numeric"
                    maxLength={6}
                    onKeyDown={(e) => e.key === 'Enter' && handleSignup()}
                  />
                </div>
              </div>

              <Button
                onClick={handleSignup}
                disabled={!name.trim() || !userType || pin.length !== 6 || pin !== pinConfirm}
                loading={loading}
                fullWidth
                size="lg"
              >
                Create account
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
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
