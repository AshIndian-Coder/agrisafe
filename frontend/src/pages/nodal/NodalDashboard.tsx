/**
 * Nodal centre dashboard — incoming vehicle loads and lots at the centre.
 *
 * Collecting agents arrive with a whole load in the vehicle. The desk
 * groups lots by load: verify the agent's single unified OTP once, then
 * open each lot to scan-receive it. The load report (accepted + rejected
 * lots) downloads as PDF/CSV from each load card.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { useAuthStore } from '../../core/auth-store';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Stat, SectionHeader, Button, Note } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import { TripOtpGate, downloadTripReport } from '../../components/qr/TransferOtp';
import type { Lot, TripSummary, TripLotLine } from '../../types';

function fmtQty(v?: number): string {
  return v == null ? '—' : String(v);
}

function LotLine({ line, onOpen }: { line: TripLotLine; onOpen: (lotId: string) => void }) {
  return (
    <div className="row row-hover" onClick={() => onOpen(line.lotId)}>
      <div className="row-main">
        <div className="row-id">{line.lotId}</div>
        <div className="row-sub">
          {line.farmerName || 'Farmer'}
          {line.farmName && line.farmName !== line.farmerName ? ` · ${line.farmName}` : ''}
          {' · '}{fmtQty(line.quantity)} {line.unit || ''}
          {line.dateTime ? ` · ${new Date(line.dateTime).toLocaleString('en-IN')}` : ''}
          {line.location ? ` · ${line.location}` : ''}
        </div>
      </div>
      <div className="row-side">
        <StatusBadge status={line.status || 'ACCEPTED'} />
        <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
      </div>
    </div>
  );
}

export function NodalDashboard() {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.accessToken);
  const [lots, setLots] = useState<Lot[]>([]);
  const [loads, setLoads] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verifiedLoads, setVerifiedLoads] = useState<Record<number, boolean>>({});
  const [reportError, setReportError] = useState<string | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [lotData, loadData] = await Promise.all([
        api.get<Lot[]>('/lots/nodal-incoming'),
        api.get<TripSummary[]>('/agents/trips/incoming').catch(() => [] as TripSummary[]),
      ]);
      setLots(lotData || []);
      setLoads(loadData || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lots');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAll();
  }, []);

  const openLot = (lotId: string) => navigate(`/nodal/lots/${lotId}`);

  const download = async (tripId: number, format: 'pdf' | 'csv') => {
    setReportError(null);
    try {
      await downloadTripReport(tripId, format, token);
    } catch {
      setReportError('Could not download the load report. Try again.');
    }
  };

  const atCentre = lots.filter((l) => l.status === 'AT_NODAL_CENTER' || l.status === 'PACKAGED');
  const legacyIncoming = lots.filter(
    (l) => l.status === 'ACCEPTED' && !loads.some((t) => t.accepted.some((a) => a.lotId === l.lotId)),
  );

  return (
    <div>
      <PageHeader
        title="Nodal centre"
        subtitle="Incoming vehicle loads and lots at your centre, ready to be packed into traceable packages."
      />

      <div className="stat-grid">
        <Stat label="Incoming lots" value={loads.reduce((n, t) => n + t.accepted.length, 0) + legacyIncoming.length} />
        <Stat label="At centre" value={lots.filter((l) => l.status === 'AT_NODAL_CENTER').length} tone="gold" />
        <Stat label="Packaged" value={lots.filter((l) => l.status === 'PACKAGED').length} tone="success" />
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void fetchAll()} />}
      {reportError && <ErrorBanner message={reportError} />}
      {loading && <Spinner text="Loading incoming loads…" />}

      {!loading && loads.length === 0 && legacyIncoming.length === 0 && atCentre.length === 0 && (
        <EmptyState title="No incoming loads" description="Nothing is waiting at the centre right now." icon="blocks" />
      )}

      {!loading && loads.map((trip, i) => (
        <Reveal key={trip.tripId} delay={Math.min(i, 6) * 50}>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <div className="flex-between" style={{ marginBottom: 6 }}>
              <div>
                <div className="section-title">
                  Load by {trip.agentName || 'Collecting agent'}
                </div>
                <div className="hint">
                  {fmtQty(trip.totalKg)} kg in vehicle (capacity {fmtQty(trip.capacityKg)} kg)
                  {trip.nodalCenterId ? ` · ${trip.nodalCenterId}` : ''}
                  {' · '}{trip.accepted.length} lot{trip.accepted.length === 1 ? '' : 's'}
                  {trip.rejected.length > 0 ? ` · ${trip.rejected.length} rejected` : ''}
                </div>
              </div>
              <StatusBadge status={trip.status} />
            </div>

            {trip.otpVerified || verifiedLoads[trip.tripId] ? (
              <Note tone="ok">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="check" size={15} />
                  Unified load OTP verified — scan-receive each lot below.
                </span>
              </Note>
            ) : (
              <TripOtpGate
                tripId={trip.tripId}
                onVerified={() => setVerifiedLoads((d) => ({ ...d, [trip.tripId]: true }))}
              />
            )}

            <div className="stack" style={{ marginTop: 4 }}>
              {trip.accepted.map((line) => (
                <LotLine key={line.lotId} line={line} onOpen={openLot} />
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" icon="blocks" onClick={() => void download(trip.tripId, 'pdf')}>
                Download load report (PDF)
              </Button>
              <Button variant="ghost" size="sm" icon="blocks" onClick={() => void download(trip.tripId, 'csv')}>
                Excel (CSV)
              </Button>
            </div>
            <div className="hint">
              The report lists every lot in this load — accepted and rejected — with farmer, farm,
              quantity, date/time and location.
            </div>
          </div>
        </Reveal>
      ))}

      {!loading && legacyIncoming.length > 0 && (
        <>
          <SectionHeader title={`Incoming lots (${legacyIncoming.length})`} />
          <div className="stack" style={{ marginBottom: 14 }}>
            {legacyIncoming.map((lot, i) => (
              <Reveal key={lot.lotId} delay={Math.min(i, 8) * 50}>
                <div className="row row-hover" onClick={() => openLot(lot.lotId)}>
                  <div className="row-main">
                    <div className="row-id">{lot.lotId}</div>
                    <div className="row-sub">
                      {lot.quantity} {lot.unit || 'units'}
                      {lot.originAddress ? ` · ${lot.originAddress}` : ''}
                      {lot.assignedCenterId ? ` · centre ${lot.assignedCenterId}` : ''}
                    </div>
                  </div>
                  <div className="row-side">
                    <StatusBadge status={lot.status} />
                    <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </>
      )}

      {!loading && atCentre.length > 0 && (
        <>
          <SectionHeader title={`At your centre (${atCentre.length})`} />
          <div className="stack">
            {atCentre.map((lot, i) => (
              <Reveal key={lot.lotId} delay={Math.min(i, 8) * 50}>
                <div className="row row-hover" onClick={() => openLot(lot.lotId)}>
                  <div className="row-main">
                    <div className="row-id">{lot.lotId}</div>
                    <div className="row-sub">
                      {lot.quantity} {lot.unit || 'units'}
                      {lot.originAddress ? ` · ${lot.originAddress}` : ''}
                      {lot.assignedCenterId ? ` · centre ${lot.assignedCenterId}` : ''}
                    </div>
                  </div>
                  <div className="row-side">
                    <StatusBadge status={lot.status} />
                    <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
