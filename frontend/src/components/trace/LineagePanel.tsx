/**
 * Origin lineage of a manufacturer lot: every input lot merged into it,
 * with the farmer each input came from at the very beginning of the chain.
 * (e.g. a 5000-litre machine lot filled by 500 litres from each of 8 lots)
 */
import { useState, useEffect } from 'react';
import { api } from '../../core/api';
import { SectionHeader } from '../common/UI';
import { Icon } from '../icons';
import { formatQuantity } from '../../core/format';
import type { ManufacturerLotLineage } from '../../types';

export function LineagePanel({ manufacturerLotId }: { manufacturerLotId?: string | null }) {
  const [lineage, setLineage] = useState<ManufacturerLotLineage | null>(null);

  useEffect(() => {
    if (!manufacturerLotId) return;
    let cancelled = false;
    api
      .get<ManufacturerLotLineage>(`/manufacturers/lots/${manufacturerLotId}/lineage`)
      .then((l) => {
        if (!cancelled) setLineage(l);
      })
      .catch(() => {
        if (!cancelled) setLineage(null);
      });
    return () => {
      cancelled = true;
    };
  }, [manufacturerLotId]);

  if (!manufacturerLotId || !lineage || lineage.inputs.length === 0) return null;

  return (
    <div className="card card-pad" style={{ marginBottom: 14 }}>
      <SectionHeader title={`Origin lineage · ${lineage.inputs.length} input lot${lineage.inputs.length === 1 ? '' : 's'}`} />
      <div className="hint" style={{ marginBottom: 10 }}>
        This production lot was made by merging {lineage.inputs.length} lot
        {lineage.inputs.length === 1 ? '' : 's'}. Each input below names the farmer it
        came from at the very beginning of the chain.
      </div>
      <div className="stack">
        {lineage.inputs.map((input) => (
          <div key={input.inputId} className="row">
            <div className="row-main">
              <div className="row-id">{input.parentLotId}</div>
              <div className="row-sub">
                {input.inputId !== input.parentLotId ? `via package ${input.inputId} · ` : ''}
                {formatQuantity(input.quantity, input.unit)}
                {input.originAddress ? ` · ${input.originAddress}` : ''}
              </div>
            </div>
            <div className="row-side">
              <span className="hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Icon name="user" size={13} />
                {input.farmerName ?? 'Farmer'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
