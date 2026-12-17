/**
 * Create a manufacturing lot by merging upstream lot/package IDs.
 * PIN confirmation is required — production lineage is permanent.
 */
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, Button, Field, GpsPill } from '../../components/common/UI';
import { PinConfirm } from '../../components/pin/PinConfirm';
import { useGps } from '../../hooks/useGps';
import type { Lot, Package, Product } from '../../types';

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

  // Mixing guard: resolve every input's crop + variety. Dissimilar inputs
  // cannot be merged — the backend enforces the same rule, this just stops
  // the mistake before submission.
  type ResolvedInput = {
    productId?: number;
    varietyId?: number;
    label: string;
    available?: number;
    unit?: string;
    kind: 'PACKAGE' | 'LOT';
  };
  const [inputCrops, setInputCrops] = useState<Record<string, ResolvedInput>>({});
  const [cropError, setCropError] = useState<string | null>(null);
  // How much this batch takes from each input. Empty = the whole input.
  const [useQty, setUseQty] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const resolve = async () => {
      const out: Record<string, ResolvedInput> = {};
      for (const id of inputIds) {
        try {
          if (id.startsWith('PKG-')) {
            const pkg = await api.get<Package>(`/manufacturers/packages/${id}`);
            const lot = await api.get<Lot>(`/lots/${pkg.lotId}`);
            out[id] = {
              productId: lot.productId,
              varietyId: lot.varietyId,
              label: `${id} (from ${pkg.lotId})`,
              available: pkg.quantity,
              unit: pkg.unit,
              kind: 'PACKAGE',
            };
          } else if (id.startsWith('LOT-')) {
            const lot = await api.get<Lot>(`/lots/${id}`);
            out[id] = {
              productId: lot.productId,
              varietyId: lot.varietyId,
              label: id,
              available: lot.quantity,
              unit: lot.unit,
              kind: 'LOT',
            };
          }
        } catch {
          /* unresolved ids are reported by the backend on submit */
        }
        if (cancelled) return;
      }
      if (cancelled) return;
      setInputCrops(out);

      const entries = Object.values(out);
      const varieties = new Set(entries.map((e) => `${e.productId ?? '?'}/${e.varietyId ?? '?'}`));
      const productMismatch =
        form.productId !== '' &&
        entries.some((e) => e.productId != null && String(e.productId) !== form.productId);
      if (varieties.size > 1 || productMismatch) {
        setCropError(
          'Dissimilar things cannot be mixed together: only inputs of the same crop and variety can be merged into one production lot.',
        );
      } else {
        setCropError(null);
      }
    };
    if (inputIds.length > 0) void resolve();
    else setCropError(null);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.inputLotIds, form.productId]);

  const gpsReady = gps.status === 'ready' && gps.latitude != null && gps.longitude != null;

  // Per-input quantity checks, mirroring the backend rules: positive, within
  // what exists, and raw lots must be used in full (only packages can split).
  const qtyError = useMemo(() => {
    for (const [id, meta] of Object.entries(inputCrops)) {
      const raw = (useQty[id] ?? '').trim();
      if (!raw) continue;
      const val = parseFloat(raw);
      if (!Number.isFinite(val) || val <= 0) return `Quantity for ${id} must be greater than zero.`;
      if (meta.available != null && val > meta.available) {
        return `Only ${meta.available} ${meta.unit ?? ''} is available from ${id}.`;
      }
      if (meta.kind === 'LOT' && meta.available != null && val < meta.available) {
        return `Lot ${id} cannot be used partially — use its packages so the remainder keeps its QR.`;
      }
    }
    return null;
  }, [inputCrops, useQty]);

  const handleSubmit = () => {
    if (!form.productId || !inputIds.length || !form.productionQuantity) return;
    if (qtyError) {
      setError(qtyError);
      return;
    }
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
    const inputQuantities = Object.fromEntries(
      Object.entries(useQty)
        .filter(([id, raw]) => inputCrops[id] && raw.trim() !== '')
        .map(([id, raw]) => [id, parseFloat(raw)]),
    );
    try {
      await api.post('/manufacturers/lots', {
        query: {
          latitude: String(gps.latitude as number),
          longitude: String(gps.longitude as number),
        },
        body: {
          productId: parseInt(form.productId, 10),
          inputLotIds: inputIds,
          ...(Object.keys(inputQuantities).length > 0 ? { inputQuantities } : {}),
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
          hint={`${inputIds.length} input${inputIds.length === 1 ? '' : 's'} — comma separated, e.g. LOT-7F3A21C9, PKG-4D92B1. Same crop + variety only.`}
        >
          <input className="input input-mono" value={form.inputLotIds} onChange={(e) => set('inputLotIds', e.target.value)} placeholder="LOT-XXX, PKG-YYY" />
        </Field>

        {cropError && (
          <div className="note note-danger" style={{ marginBottom: 14 }}>
            {cropError}
          </div>
        )}
        {!cropError && Object.keys(inputCrops).length > 0 && (
          <div className="hint" style={{ marginBottom: 14 }}>
            Inputs checked: {Object.values(inputCrops).map((c) => c.label).join(', ')} — same crop &amp; variety.
          </div>
        )}

        {Object.keys(inputCrops).length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className="section-title" style={{ marginBottom: 8 }}>
              How much from each input
            </div>
            <div className="hint" style={{ marginBottom: 10 }}>
              A machine load often takes only part of a sub-lot. The unused remainder is
              split off with its own fresh QR and stays at the plant for a later batch.
            </div>
            <div className="grid-form">
              {Object.entries(inputCrops).map(([id, meta]) => (
                <Field
                  key={id}
                  label={id}
                  hint={`Available ${meta.available ?? '?'} ${meta.unit ?? ''}${
                    meta.kind === 'LOT' ? ' · raw lots must be used in full' : ' · empty = use all'
                  }`}
                >
                  <input
                    className="input"
                    type="number"
                    min="0"
                    value={useQty[id] ?? ''}
                    onChange={(e) => setUseQty((q) => ({ ...q, [id]: e.target.value }))}
                    placeholder={meta.available != null ? String(meta.available) : 'full'}
                  />
                </Field>
              ))}
            </div>
            {qtyError && (
              <div className="note note-danger" style={{ marginTop: 10 }}>
                {qtyError}
              </div>
            )}
          </div>
        )}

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
          disabled={!form.productId || !inputIds.length || !form.productionQuantity || !gpsReady || !!cropError || !!qtyError}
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
