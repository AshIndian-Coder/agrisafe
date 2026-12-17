/**
 * The customer-facing item QRs: every static item QR on a retailer shelf.
 * Anyone can scan one; it opens the privacy-safe trace and test analysis.
 */
import { useEffect, useState } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, Spinner, ErrorBanner, EmptyState } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { QrThumb } from '../../components/qr/RotatingQr';

interface PublicItem {
  itemQrId: string;
  productName?: string;
  batchId?: string;
  manufacturingDate?: string;
  expiryDate?: string;
}

export function AdminCustomerQrPage() {
  const [items, setItems] = useState<PublicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<PublicItem[]>('/public/items', { auth: false })
      .then((list) => setItems(list || []))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the item QRs'))
      .finally(() => setLoading(false));
  }, []);

  const date = (v?: string) => (v ? new Date(v).toLocaleDateString('en-IN') : '—');

  return (
    <div>
      <PageHeader
        title="Customer QR"
        subtitle="Item QRs on the shelf. A customer scans one any number of times until expiry."
      />

      {loading && <Spinner text="Loading item QRs…" />}
      {error && <ErrorBanner message={error} />}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="Nothing on the shelf"
          description="Item QRs appear here once a retailer has accepted the bundles."
          icon="scan"
        />
      )}

      <div className="stack">
        {items.map((item, i) => (
          <Reveal key={item.itemQrId} delay={Math.min(i, 8) * 40}>
            <div className="row">
              <QrThumb qrId={item.itemQrId} size={56} />
              <div className="row-main">
                <div className="row-id">{item.productName || 'AgriSafe product'}</div>
                <div className="row-sub">
                  {item.batchId ? `Batch ${item.batchId} · ` : ''}
                  Made {date(item.manufacturingDate)} · Best before {date(item.expiryDate)}
                </div>
                <div className="row-sub hint-mono" style={{ fontSize: 11 }}>{item.itemQrId}</div>
              </div>
              <div className="row-side">
                <button type="button" className="btn btn-sm btn-secondary"
                  onClick={() => window.open(`/verify/${encodeURIComponent(item.itemQrId)}`, '_blank', 'noopener')}>
                  <Icon name="scan" size={14} /> Open scan
                </button>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
