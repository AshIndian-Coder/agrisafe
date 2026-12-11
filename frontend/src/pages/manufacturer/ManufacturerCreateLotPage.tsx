/**
 * Create a manufacturing lot by merging upstream lot/package IDs.
 * PIN confirmation is required — production lineage is permanent.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, Button, Field, GpsPill } from '../../components/common/UI';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { useGps } from '../../hooks/useGps';
import type { Product } from '../../types';

export function ManufacturerCreateLotPage() {
  const navigate = useNavigate();
  const gps = useGps();
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    api
      .get<Product[]>('/products', { auth: false })
      .then(setProducts)
      .catch(() => setProducts([]));
  }, []);

  const [form, setForm] = useState({
    productId: '',
    inputLotIds: '',
    productionQuantity: '',
    unit: '',
    facilityName: '',
    notes: '',
  });

  const set = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));

  const selectProduct = (productId: string) => {
    const product = products.find((p) => String(p.id) === productId);
    setForm((f) => ({ ...f, productId, unit: product?.defaultUnit || f.unit }));
  };

  const inputIds = form.inputLotIds
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;

  const handleSubmit = () => {
    if (!form.productId || !inputIds.length || !form.productionQuantity) return;
    if (!gpsReady) {
      setError('Location is required to merge inputs into a production lot. Turn on location access and try again.');
      gps.request();
      return;
    }
    setError(null);
    setShowPin(true);
  };

  const handlePinConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/manufacturers/lots', {
        query: {
          latitude: String(gps.latitude as number),
          longitude: String(gps.longitude as number),
        },
        body: {
          productId: parseInt(form.productId, 10),
          inputLotIds: inputIds,
          productionQuantity: parseFloat(form.productionQuantity),
          unit: form.unit || undefined,
          facilityName: form.facilityName || undefined,
          notes: form.notes || undefined,
        },
      });
      setShowPin(false);
      navigate('/manufacturer');
    } catch (err) {
      setShowPin(false);
      setError(err instanceof ApiError ? err.message : 'Could not create the production lot');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Create production lot"
        subtitle="Merge the tested inputs your plant received into one traceable production lot."
        back={() => navigate('/manufacturer')}
      />

      <div className="card card-pad" style={{ animation: 'popIn .24s both' }}>
        <Field label="Product" required>
          <select className="select" value={form.productId} onChange={(e) => selectProduct(e.target.value)}>
            <option value="">Select a product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.productName}
                {p.category ? ` (${p.category})` : ''}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Input lot / package IDs"
          required
          hint={`${inputIds.length} input${inputIds.length === 1 ? '' : 's'} — comma separated, e.g. LOT-7F3A21C9, PKG-4D92B1`}
        >
          <input className="input input-mono" value={form.inputLotIds} onChange={(e) => set('inputLotIds', e.target.value)} placeholder="LOT-XXX, PKG-YYY" />
        </Field>

        <div className="grid-form">
          <Field label="Production quantity" required>
            <input className="input" type="number" value={form.productionQuantity} onChange={(e) => set('productionQuantity', e.target.value)} placeholder="0" />
          </Field>
          <Field label="Unit">
            <input className="input" value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="kg" />
          </Field>
        </div>

        <Field label="Facility name">
          <input className="input" value={form.facilityName} onChange={(e) => set('facilityName', e.target.value)} placeholder="Plant name" />
        </Field>

        <Field label="Notes">
          <textarea className="textarea" value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Optional" rows={2} />
        </Field>

        <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

        {!gpsReady && (
          <div className="note note-warn">
            <div>
              Location is required to merge inputs into a production lot.
              <div style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-sm btn-secondary" onClick={gps.request}>
                  Enable location
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="note note-danger" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <Button
          onClick={handleSubmit}
          disabled={!form.productId || !inputIds.length || !form.productionQuantity || !gpsReady}
          fullWidth
          size="lg"
          icon="factory"
        >
          Create production lot
        </Button>
      </div>

      <PinConfirm
        open={showPin}
        title="Create production lot"
        subtitle="This merges the selected inputs into a new production lot and preserves their full upstream history."
        onConfirm={handlePinConfirm}
        onCancel={() => setShowPin(false)}
        loading={submitting}
        error={error}
      />
    </div>
  );
}
