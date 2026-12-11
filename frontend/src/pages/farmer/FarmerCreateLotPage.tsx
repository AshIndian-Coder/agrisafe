/**
 * Farmer — register a new lot.
 * Crop first, then its variety; location is mandatory because a lot is a
 * physical quantity and every later custody check depends on where it started.
 * PIN confirmation is required before the lot is written to the ledger.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, Button, Spinner, Field, GpsPill } from '../../components/common/UI';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { useGps } from '../../hooks/useGps';
import type { Product, ProductVariety, Lot } from '../../types';

const MAX_VALUE = 500000;
const VALUE_STEP = 500;

export function FarmerCreateLotPage() {
  const navigate = useNavigate();
  const gps = useGps();
  const [products, setProducts] = useState<Product[]>([]);
  const [varieties, setVarieties] = useState<ProductVariety[]>([]);
  const [varietiesLoading, setVarietiesLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);

  const [form, setForm] = useState({
    productId: '',
    varietyId: '',
    quantity: '',
    unit: '',
    originAddress: '',
    estimatedValue: '0',
    notes: '',
  });

  useEffect(() => {
    api
      .get<Product[]>('/products', { auth: false })
      .then((list) => setProducts(list || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const set = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));

  const selectProduct = async (productId: string) => {
    const product = products.find((p) => String(p.id) === productId);
    setForm((f) => ({
      ...f,
      productId,
      varietyId: '',
      // The catalogue already knows the legal/default unit for each crop.
      unit: product?.defaultUnit || f.unit,
    }));
    setVarieties([]);
    if (!productId) return;
    setVarietiesLoading(true);
    try {
      const list = await api.get<ProductVariety[]>(`/products/${productId}/varieties`, { auth: false });
      setVarieties(list || []);
    } catch {
      setVarieties([]);
    } finally {
      setVarietiesLoading(false);
    }
  };

  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;
  const value = Number(form.estimatedValue || 0);
  const selectedProduct = products.find((p) => String(p.id) === form.productId);
  const selectedVariety = varieties.find((v) => String(v.id) === form.varietyId);

  const handleSubmit = () => {
    if (!form.productId || !form.quantity) return;
    if (varieties.length > 0 && !form.varietyId) return;
    if (!gpsReady) {
      setError('Location is required to register a lot. Turn on location access and try again.');
      gps.request();
      return;
    }
    setError(null);
    setShowPin(true);
  };

  const handlePinConfirm = async () => {
    if (!gpsReady) return;
    setSubmitting(true);
    setError(null);
    try {
      const lot = await api.post<Lot>('/farmer/lots', {
        body: {
          productId: parseInt(form.productId, 10),
          varietyId: form.varietyId ? parseInt(form.varietyId, 10) : undefined,
          quantity: parseFloat(form.quantity),
          unit: form.unit || undefined,
          latitude: gps.latitude as number,
          longitude: gps.longitude as number,
          originAddress: form.originAddress || undefined,
          estimatedValue: value > 0 ? value : undefined,
          notes: form.notes || undefined,
        },
      });
      setShowPin(false);
      navigate(`/farmer/lots/${lot.lotId}`);
    } catch (err) {
      setShowPin(false);
      setError(err instanceof ApiError ? err.message : 'Lot creation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Create a lot"
        subtitle="Register the produce you are sending into the chain."
        back={() => navigate('/farmer')}
      />

      {loading ? (
        <Spinner text="Loading crops" />
      ) : (
        <div className="card card-pad">
          <Field label="Crop" required>
            <select className="select" value={form.productId} onChange={(e) => selectProduct(e.target.value)}>
              <option value="">Select a crop</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.productName}
                  {p.category ? ` (${p.category})` : ''}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Variety"
            required={varieties.length > 0}
            hint={
              !form.productId
                ? 'Select a crop first.'
                : varietiesLoading
                  ? 'Loading varieties…'
                  : varieties.length === 0
                    ? 'No varieties are listed for this crop.'
                    : 'Pick the specific variety you are sending.'
            }
          >
            <select
              className="select"
              value={form.varietyId}
              onChange={(e) => set('varietyId', e.target.value)}
              disabled={!form.productId || varietiesLoading || varieties.length === 0}
            >
              <option value="">{varietiesLoading ? 'Loading…' : 'Select a variety'}</option>
              {varieties.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.varietyName}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid-form">
            <Field label="Quantity" required>
              <input className="input" type="number" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} placeholder="0" />
            </Field>
            <Field label="Unit">
              <input className="input" value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="kg, tonnes" />
            </Field>
          </div>

          <Field label="Origin address" hint="Where the produce was harvested. Shown to authorised downstream partners.">
            <input className="input" value={form.originAddress} onChange={(e) => set('originAddress', e.target.value)} placeholder="Village, district, state" />
          </Field>

          <Field label="Estimated value" hint="Slide to set the approximate value of this lot.">
            <div className="price-slider">
              <div className={`price-readout ${value === 0 ? 'is-empty' : ''}`}>
                {value === 0 ? 'No estimate' : `₹${value.toLocaleString('en-IN')}`}
              </div>
              <input
                className="price-range"
                type="range"
                min={0}
                max={MAX_VALUE}
                step={VALUE_STEP}
                value={value}
                onChange={(e) => set('estimatedValue', e.target.value)}
                aria-label="Estimated value in rupees"
              />
              <div className="price-scale" aria-hidden="true">
                <span>₹0</span>
                <span>₹{MAX_VALUE.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </Field>

          <Field label="Notes">
            <textarea className="textarea" value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Optional notes for the receiving agent" rows={2} />
          </Field>

          <GpsPill status={gps.status} accuracy={gps.accuracy} error={gps.error} />

          {!gpsReady && (
            <div className="note note-warn">
              <div>
                Location is required to register a lot. Turn on location access for this site.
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
            disabled={
              !form.productId ||
              !form.quantity ||
              varietiesLoading ||
              (varieties.length > 0 && !form.varietyId) ||
              !gpsReady
            }
            fullWidth
            size="lg"
            icon="plus"
          >
            Create lot
          </Button>
        </div>
      )}

      <PinConfirm
        open={showPin}
        title="Create lot"
        subtitle={`Register ${form.quantity || '0'} ${form.unit || 'units'}${selectedProduct ? ` of ${selectedProduct.productName}` : ''}${selectedVariety ? ` · ${selectedVariety.varietyName}` : ''} and write the first trace event.`}
        onConfirm={handlePinConfirm}
        onCancel={() => setShowPin(false)}
        loading={submitting}
      />
    </div>
  );
}
