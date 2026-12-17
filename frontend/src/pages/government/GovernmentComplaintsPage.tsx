/**
 * All complaints filed across the system.
 */
import { useState, useEffect } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, StatusBadge, EmptyState, Spinner, ErrorBanner, Stat } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { Complaint, PagedResponse } from '../../types';

export function GovernmentComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<PagedResponse<Complaint>>('/government/complaints')
      .then((data) => setComplaints(data.content || []))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load complaints'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Complaints" subtitle="Every complaint filed by farmers, retailers and the public." />

      <div className="stat-grid">
        <Stat label="Total" value={complaints.length} />
        <Stat label="Open" value={complaints.filter((c) => c.status !== 'RESOLVED').length} tone="gold" />
        <Stat label="Resolved" value={complaints.filter((c) => c.status === 'RESOLVED').length} tone="success" />
      </div>

      {error && <ErrorBanner message={error} />}
      {loading && <Spinner text="Loading complaints…" />}
      {!loading && complaints.length === 0 && (
        <EmptyState title="No complaints" description="No complaints have been filed." icon="chat" />
      )}

      {complaints.length > 0 && (
        <div className="stack">
          {complaints.map((c, i) => (
            <Reveal key={c.complaintId} delay={Math.min(i, 8) * 50}>
              <div className="card card-pad">
                <div className="flex-between">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <span style={{ color: 'var(--color-gold)' }}>
                      <Icon name="chat" size={16} />
                    </span>
                    <strong style={{ fontSize: 14 }}>{c.category || 'Complaint'}</strong>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
                <p style={{ marginTop: 8, fontSize: 13.5, color: 'var(--color-muted)' }}>{c.description}</p>
                {c.resolution && (
                  <div className="note note-ok" style={{ marginTop: 10, marginBottom: 0 }}>
                    <Icon name="checkCircle" size={15} />
                    <div>Resolution: {c.resolution}</div>
                  </div>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
