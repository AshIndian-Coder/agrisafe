/**
 * TraceTimeline — the custody trail with real-world locations.
 *
 * Each event shows its action, who did it (role), when, and where: the
 * place name recorded at handover when available, otherwise a
 * reverse-geocoded name for the GPS fix, otherwise the coordinates.
 * Raw metadata JSON is never rendered.
 */
import { useEffect, useState } from 'react';
import { Timeline } from '../common/UI';
import { formatCoords, formatDateTime, humanize, traceDetail, traceLabel } from '../../core/format';
import type { TraceEvent } from '../../types';

export function TraceTimeline({
  events,
  fallbackLocation,
}: {
  events: TraceEvent[];
  /** Shown for events that carry no GPS fix (e.g. the lot's origin address). */
  fallbackLocation?: string;
}) {
  const [places, setPlaces] = useState<Record<string, string>>({});

  // Reverse-geocode each distinct GPS fix once (best effort; coordinates
  // are always shown as the fallback).
  useEffect(() => {
    let cancelled = false;
    const wanted = new Map<string, { lat: number; lng: number }>();
    for (const e of events) {
      if (e.latitude == null || e.longitude == null || e.locationName) continue;
      wanted.set(`${e.latitude.toFixed(4)},${e.longitude.toFixed(4)}`, {
        lat: e.latitude,
        lng: e.longitude,
      });
    }
    wanted.forEach(({ lat, lng }, key) => {
      fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        { headers: { Accept: 'application/json' } },
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          let display: string | null =
            typeof data.display_name === 'string' ? data.display_name : null;
          if (!display && data.address) {
            const a = data.address;
            const parts = [a.road, a.suburb || a.neighbourhood || a.city_district, a.city || a.town || a.village]
              .filter(Boolean);
            display = parts.join(', ') || null;
          }
          if (!display) return;
          const short = display.split(',').slice(0, 3).join(',').trim();
          setPlaces((p) => ({ ...p, [key]: short || display }));
        })
        .catch(() => undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [events]);

  // Blockchain anchor events are internal bookkeeping, not custody movement:
  // the timeline shows who did what, where and when.
  const visible = events.filter((e) => {
    const a = (e.action || '').toUpperCase();
    return !a.startsWith('BLOCKCHAIN');
  });

  if (visible.length === 0) return null;

  const steps = visible.map((e) => {
    const when = e.eventTimestamp || e.createdAt || e.occurredAt;
    const actor = e.actorRole ? humanize(e.actorRole) : null;
    const key =
      e.latitude != null && e.longitude != null
        ? `${e.latitude.toFixed(4)},${e.longitude.toFixed(4)}`
        : null;
    const coords = formatCoords(e.latitude, e.longitude);
    const place =
      e.locationName || (key ? places[key] : undefined) || fallbackLocation || undefined;
    // Real-world address first, actual coordinates beside it.
    const location = [place, coords].filter(Boolean).join(' · ') || undefined;
    return {
      label: traceLabel(e),
      status: 'completed' as const,
      detail: traceDetail(e),
      location,
      meta: [e.actorName, actor, when ? formatDateTime(when) : null].filter(Boolean).join(' · ') || undefined,
    };
  });

  return <Timeline steps={steps} />;
}
