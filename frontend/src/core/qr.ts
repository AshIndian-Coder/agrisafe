/** Parsing helpers for scanned QR payloads. */

export interface ParsedScan {
  /** A supply-chain QR credential id, e.g. QR-BBDC2017-70D. */
  qrId?: string;
  /** A consumer verification token. */
  token?: string;
}

/**
 * Pull a QR id, a verify token or a URL out of whatever the camera decoded.
 * The printed QR encodes `https://agrotrace.gov.in/verify/<TOKEN>` where the
 * token is the QR id for supply-chain codes.
 */
export function parseScan(raw: string): ParsedScan {
  const text = (raw || '').trim();
  if (!text) return {};

  // QR ids contain a second dash (QR-XXXXXXXX-XXX) — capture the whole id,
  // not just up to the inner dash.
  const qrMatch = text.match(/QR-[A-Z0-9]+(?:-[A-Z0-9]+)*/i);
  if (qrMatch) return { qrId: qrMatch[0].toUpperCase() };

  try {
    const url = new URL(text);
    const qrSeg = url.pathname.match(/\/(?:qr|verify)\/([^/]+)/i);
    if (qrSeg) {
      const seg = decodeURIComponent(qrSeg[1]);
      return /^QR-/i.test(seg) ? { qrId: seg.toUpperCase() } : { token: seg };
    }
    const last = url.pathname.split('/').filter(Boolean).pop();
    if (last) return { token: last };
  } catch {
    /* not a URL */
  }

  if (/^[0-9a-f-]{8,}$/i.test(text)) return { token: text };
  return {};
}
