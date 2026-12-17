/**
 * Shared UI primitives.
 * Every screen is composed from these so the whole app speaks one language.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '../icons';
import { humanize } from '../../core/format';
import { CountUp } from './anim';

// ─── Status tones ───

type Tone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

const STATUS_TONE: Record<string, Tone> = {
  CREATED: 'info',
  ACCEPTED: 'success',
  AT_NODAL_CENTER: 'warning',
  PACKAGED: 'warning',
  IN_TRANSIT: 'info',
  AT_SUPPLIER: 'info',
  TESTING: 'info',
  TEST_PASSED: 'success',
  TEST_FAILED: 'danger',
  AT_MANUFACTURER: 'info',
  PROCESSED: 'info',
  MANUFACTURER_TEST_PASSED: 'success',
  MANUFACTURER_TEST_FAILED: 'danger',
  BUNDLED: 'warning',
  AT_DISTRIBUTOR: 'warning',
  DISTRIBUTOR_VERIFIED: 'success',
  AT_RETAILER: 'success',
  READY_FOR_SALE: 'success',
  RECEIVED: 'success',
  SOLD: 'success',
  QUARANTINED: 'danger',
  REJECTED: 'danger',
  RECALLED: 'danger',
  SUSPENDED: 'danger',
  OPEN: 'warning',
  RESOLVED: 'success',
  VERIFIED: 'success',
  NOT_VERIFIED: 'danger',
  ACTIVE: 'success',
  CONSUMED: 'neutral',
  EXPIRED: 'danger',
  PASS: 'success',
  PASSED: 'success',
  FAIL: 'danger',
  HOLD: 'warning',
  PENDING: 'warning',
  NOT_TESTED: 'neutral',
  HIGH: 'danger',
  CRITICAL: 'danger',
  MEDIUM: 'warning',
  LOW: 'info',
};

function toneOf(status: string): Tone {
  return STATUS_TONE[status?.toUpperCase?.() ?? ''] ?? 'neutral';
}

// ─── Status badge ───

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge b-${toneOf(status)}`}>{humanize(status)}</span>;
}

// ─── Page header ───

export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: string;
  subtitle?: string;
  back?: () => void;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      {back && (
        <button type="button" className="back-btn" onClick={back}>
          <Icon name="arrowLeft" size={14} />
          Back
        </button>
      )}
      <div className="flex-between">
        <div>
          <h1 className="ph-title">{title}</h1>
          {subtitle && <p className="ph-sub">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}

// ─── Section header ───

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <h2 className="section-title">{title}</h2>
      {action}
    </div>
  );
}

// ─── Card ───

export function Card({
  children,
  className = '',
  style,
  onClick,
  title,
  action,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  title?: string;
  action?: ReactNode;
}) {
  const interactive = Boolean(onClick);
  return (
    <div
      className={`card ${interactive ? 'row-hover' : ''} ${className}`.trim()}
      style={style}
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
    >
      {title && (
        <div className="card-head">
          <h3>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

// ─── Data row ───

export function DataRow({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="data-row">
      <span className="data-label">{label}</span>
      <span className={`data-value ${mono ? 'mono' : ''}`}>{value || 'Not set'}</span>
    </div>
  );
}

// ─── Button ───

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'ghost-danger';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  disabled,
  onClick,
  fullWidth,
  type = 'button',
  loading,
  style: customStyle,
  icon,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  onClick?: () => void;
  fullWidth?: boolean;
  type?: 'button' | 'submit';
  loading?: boolean;
  style?: CSSProperties;
  icon?: IconName;
}) {
  const classes = [
    'btn',
    `btn-${variant}`,
    size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '',
    fullWidth ? 'btn-block' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={classes}
      style={customStyle}
      data-loading={loading ? '' : undefined}
      aria-busy={loading || undefined}
    >
      {loading && <span className="btn-spin" aria-hidden="true" />}
      {!loading && icon && <Icon name={icon} size={15} />}
      {children}
      {loading && (
        <span className="btn-progress" aria-hidden="true">
          <span />
        </span>
      )}
    </button>
  );
}

// ─── Toggle ───

/** The iOS switch: squashes under the press, glides the thumb to its state. */
export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="switch"
      data-on={checked}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-thumb" />
    </button>
  );
}

// ─── Stat ───

export function Stat({
  label,
  value,
  tone = 'forest',
  suffix = '',
}: {
  label: string;
  value: number;
  tone?: 'forest' | 'gold' | 'danger' | 'success' | 'info';
  suffix?: string;
}) {
  return (
    <div className={`stat t-${tone}`}>
      <div className="stat-value">
        <CountUp value={value} suffix={suffix} />
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

// ─── Empty state ───

export function EmptyState({
  title,
  description,
  icon = 'box',
  action,
}: {
  title: string;
  description: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={26} />
      </div>
      <div className="empty-title">{title}</div>
      <div className="empty-desc">{description}</div>
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

// ─── Loading ───

export function Spinner({ text }: { text?: string }) {
  return (
    <div className="spinner-wrap">
      <div className="spinner" />
      {text && <div className="spinner-text">{text}</div>}
    </div>
  );
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden="true" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skel-row">
          <div className="skel-avatar" />
          <div className="skel-lines">
            <div className="skel-line" />
            <div className="skel-line short" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Feedback ───

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-banner" role="alert">
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Icon name="alert" size={15} />
        {message}
      </span>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Note({
  children,
  tone = 'info',
  icon,
}: {
  children: ReactNode;
  tone?: 'ok' | 'warn' | 'danger' | 'info';
  icon?: IconName;
}) {
  const fallback: Record<string, IconName> = {
    ok: 'checkCircle',
    warn: 'alert',
    danger: 'xCircle',
    info: 'info',
  };
  return (
    <div className={`note note-${tone}`}>
      <Icon name={icon ?? fallback[tone]} size={15} />
      <div>{children}</div>
    </div>
  );
}

// ─── GPS status pill ───

export function GpsPill({
  status,
  accuracy,
  error,
}: {
  status: string;
  accuracy?: number | null;
  error?: string | null;
}) {
  if (status === 'idle') return null;

  const ready = status === 'ready';
  const label = ready
    ? `Location ready, ±${Math.round(accuracy ?? 0)} m`
    : status === 'requesting'
      ? 'Getting your location…'
      : status === 'denied'
        ? 'Location permission denied'
        : status === 'unavailable'
          ? 'Location unavailable'
          : error || 'Location unavailable';

  return (
    <div className={`gps-pill ${ready ? 'gps-ok' : 'gps-warn'}`}>
      <span className="gps-dot" />
      {label}
    </div>
  );
}

// ─── Field ───

export function Field({
  label,
  hint,
  children,
  required,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="field">
      <label className="label">
        {label}
        {required && <span className="req">*</span>}
      </label>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

// ─── Timeline / traceability ───

interface TimelineStep {
  label: string;
  status: 'completed' | 'current' | 'upcoming' | 'skipped';
  detail?: string;
  /** Secondary line: actor · time. */
  meta?: string;
  /** Location line with pin icon. */
  location?: string;
}

export function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <div className="timeline">
      {steps.map((step, i) => (
        <div key={`${step.label}-${i}`} className={`tl-item ${step.status === 'skipped' ? 'skipped' : ''}`}>
          <div className="tl-rail">
            <div className={`tl-dot ${step.status}`} />
            {i < steps.length - 1 && <div className={`tl-line ${step.status === 'completed' ? 'done' : ''}`} />}
          </div>
          <div className="tl-body">
            <div className="tl-label">{step.label}</div>
            {step.location && (
              <div className="tl-location">
                <Icon name="pin" size={12} />
                {step.location}
              </div>
            )}
            {step.detail && <div className="tl-detail">{step.detail}</div>}
            {step.meta && <div className="tl-meta">{step.meta}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
