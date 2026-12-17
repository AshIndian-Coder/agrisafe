/**
 * Reverse-geocodes a GPS fix to a street-level place name (road/area/city)
 * via OpenStreetMap Nominatim. Cached per coordinate pair; returns null
 * when offline/unavailable so callers can fall back to raw coordinates.
 */
import { useEffect, useState } from 'react';

const cache = new Map<string, string>();

export function usePlaceName(lat?: number | null, lng?: number | null): string | null {
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (lat == null || lng == null) {
      setName(null);
      return;
    }
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    const cached = cache.get(key);
    if (cached) {
      setName(cached);
      return;
    }
    let cancelled = false;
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
        const value = short || display;
        cache.set(key, value);
        setName(value);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [lat, lng]);

  return name;
}
