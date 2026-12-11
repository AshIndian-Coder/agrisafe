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

/** Human detail for a trace row: explicit detail first, then the state move. */
export function traceDetail(event: TraceEvent): string | undefined {
  if (event.details) return event.details;
  if (event.metadata) return event.metadata;
  if (event.metadataJson) return event.metadataJson;
  const move = [event.previousState, event.newState].filter(Boolean).join(' → ');
  return move || undefined;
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
