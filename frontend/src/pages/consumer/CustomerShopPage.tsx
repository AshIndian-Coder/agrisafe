/**
 * Public customer shelf — no account, no login.
 *
 * Lists the static item QR of every bundle that actually reached a retailer.
 * Opening one shows the same privacy-safe trace a customer gets by scanning
 * the pack: journey, quality analysis and the certified-batch stamp, with no
 * participant names or exact locations.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { Icon, Logo } from '../../components/icons';
import { Spinner } from '../../components/common/UI';
import { QrThumb } from '../../components/qr/RotatingQr';

interface PublicItem {
  itemQrId: string;
  productName?: string;
  batchId?: string;
  manufacturingDate?: string;
  expiryDate?: string;
}

export function CustomerShopPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<PublicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<PublicItem[]>('/public/items', { auth: false })
      .then((list) => setItems(list || []))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load the shelf'))
      .finally(() => setLoading(false));
  }, []);

  const date = (v?: string) => (v ? new Date(v).toLocaleDateString('en-IN') : '—');

  return (
    <div className="verify-screen">
      <div className="verify-wrap">
        <div className="verify-hero">
          <span className="verify-logo">
            <Logo size={26} />
          </span>
          <h1 className="verify-title">AgriSafe shelf</h1>
          <p className="verify-sub">
            Every pack here is traceable. Tap one to see its journey, quality
            checks and certification.
          </p>
        </div>

        {loading && <Spinner text="Loading products" />}

        {error && (
          <div className="note note-danger">
            <Icon name="alert" size={16} />
            <div>{error}</div>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="card card-pad" style={{ textAlign: 'center' }}>
            <div className="seal-title" style={{ fontSize: 20 }}>
              The shelf is empty
            </div>
            <p className="verify-sub" style={{ marginTop: 8 }}>
              No products have reached a retailer yet.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ marginTop: 14 }}
              onClick={() => navigate('/verify')}
            >
              <Icon name="scan" size={16} />
              Scan a pack instead
            </button>
          </div>
        )}

        <div className="stack">
          {items.map((item) => (
            <div key={item.itemQrId} className="card card-pad" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <QrThumb qrId={item.itemQrId} size={84} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    {item.productName || 'AgriSafe product'}
                  </div>
                  {item.batchId && (
                    <div className="hint-mono" style={{ fontSize: 12 }}>
                      Batch {item.batchId}
                    </div>
                  )}
                  <div className="hint" style={{ fontSize: 12, marginTop: 2 }}>
                    Made {date(item.manufacturingDate)} · Best before {date(item.expiryDate)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-block"
                style={{ marginTop: 12 }}
                onClick={() => navigate(`/verify/${encodeURIComponent(item.itemQrId)}`)}
              >
                <Icon name="shield" size={16} />
                View full traceability
              </button>
            </div>
          ))}
        </div>

        <p className="verify-foot">
          Only public, non-personal information is shown. A pack can be scanned
          any number of times until its best-before date.
        </p>
      </div>
    </div>
  );
}
