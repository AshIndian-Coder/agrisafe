/** Formatting helpers shared by every screen. */
import type { TraceEvent } from '../types';

/** Turn a SCREAMING_SNAKE status or event name into sentence case. */
export function humanize(value: string): string {
  const text = value.replace(/_/g, ' ').trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Event name from a raw trace entity (the backend sends `action`). */
export function traceLabel(event: TraceEvent, fallback = 'Event'): string {
  return humanize(event.action || event.eventType || event.event || event.type || fallback);
}

/** Human detail for a trace row. Never dumps raw metadata JSON. */
export function traceDetail(event: TraceEvent): string | undefined {
  const meta = parseMeta(event);
  // Manufacturer lot creation carries its merged inputs + farmers.
  if (meta && Array.isArray(meta.inputs)) {
    const inputs = meta.inputs as Array<{ inputId?: string; lotId?: string; farmerName?: string }>;
    if (inputs.length > 0) {
      const parts = inputs.map((i) => `${i.lotId ?? i.inputId ?? ''}${i.farmerName ? ` (${i.farmerName})` : ''}`);
      return `Merged ${inputs.length} input lot${inputs.length === 1 ? '' : 's'}: ${parts.join(', ')}`;
    }
  }
  // Blockchain anchor events carry {txHash, network, dataHash} — summarise.
  if (meta && (meta.txHash || meta.network)) {
    const network = typeof meta.network === 'string' ? meta.network : null;
    if (network && network.toUpperCase() !== 'MOCK') {
      const tx = typeof meta.txHash === 'string' ? meta.txHash : '';
      return tx ? `Anchored on-chain · tx ${tx.slice(0, 10)}…${tx.slice(-4)}` : 'Anchored on-chain';
    }
    // Mock anchors are an internal detail; the timeline shows the event itself.
    return undefined;
  }
  if (meta) {
    const parts: string[] = [];
    if (meta.result) parts.push(`Result: ${String(meta.result)}`);
    if (meta.measuredValue) {
      parts.push(`${meta.measuredValue}${meta.unit ? ` ${meta.unit}` : ''}${meta.standardName ? ` · ${meta.standardName}` : ''}`);
    }
    if (parts.length) return parts.join(' · ');
  }
  if (event.details) return event.details;
  const move = [event.previousState, event.newState]
    .filter(Boolean)
    .map((s) => humanize(s as string))
    .join(' → ');
  return move || undefined;
}

/** Parse metadataJson defensively (null when absent or not JSON). */
export function parseMeta(event: TraceEvent): Record<string, unknown> | null {
  const raw = event.metadataJson || event.metadata;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Coordinates as a short real-world label, e.g. "19.0760° N, 72.8777° E". */
export function formatCoords(lat?: number | null, lng?: number | null): string | null {
  if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) return null;
  const la = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
  const lo = `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
  return `${la}, ${lo}`;
}

/** When the trace event happened. */
export function traceTimestamp(event: TraceEvent): string | undefined {
  return event.eventTimestamp || event.createdAt || event.occurredAt;
}

function parse(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 11 Dec 2026 */
export function formatDate(value?: string | null): string {
  const date = parse(value);
  if (!date) return 'Not set';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** 11 Dec 2026, 4:30 pm */
export function formatDateTime(value?: string | null): string {
  const date = parse(value);
  if (!date) return 'Not set';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** 120 kg, or 120 units when no unit was recorded. */
export function formatQuantity(quantity?: number | string | null, unit?: string | null): string {
  if (quantity === undefined || quantity === null || quantity === '') return 'Quantity not set';
  return `${quantity} ${unit || 'units'}`;
}
