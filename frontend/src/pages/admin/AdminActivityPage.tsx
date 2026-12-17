/**
 * Everything every participant did, newest first, straight from the trace log.
 */
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../core/api';
import { PageHeader, Spinner, ErrorBanner, EmptyState, Button } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { humanize } from '../../core/format';
import type { AdminActivity } from '../../types';

interface ActivityPage {
  content: AdminActivity[];
  totalElements: number;
  totalPages: number;
  number: number;
}

export function AdminActivityPage() {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ActivityPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (pageNumber: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<ActivityPage>('/admin/activity', {
        query: { page: String(pageNumber), size: '25' },
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load the activity feed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(page);
  }, [load, page]);

  return (
    <div>
      <PageHeader
        title="Activity"
        subtitle={data ? `${data.totalElements} recorded action${data.totalElements === 1 ? '' : 's'}` : 'Every action by every participant.'}
        back={undefined}
      />

      {loading && <Spinner text="Loading activity…" />}
      {error && <ErrorBanner message={error} onRetry={() => void load(page)} />}
      {!loading && !error && (data?.content ?? []).length === 0 && (
        <EmptyState title="No activity yet" description="Actions appear here as participants use the app." icon="clock" />
      )}

      <div className="stack">
        {(data?.content ?? []).map((a, i) => (
          <Reveal key={a.eventId} delay={Math.min(i, 8) * 25}>
            <div className="row">
              <div className="row-main">
                <div className="row-id">{humanize(a.action || 'ACTION')}</div>
                <div className="row-sub">
                  {a.actorName || a.actorRole || 'System'}
                  {a.actorRole ? ` · ${a.actorRole.replace(/_/g, ' ').toLowerCase()}` : ''}
                  {a.objectType ? ` · ${a.objectType} ${a.objectId ?? ''}` : ''}
                </div>
                <div className="row-sub">
                  {a.occurredAt ? new Date(a.occurredAt).toLocaleString('en-IN') : ''}
                  {a.locationName ? ` · ${a.locationName}` : ''}
                  {a.latitude != null && a.longitude != null
                    ? ` · ${a.latitude.toFixed(5)}, ${a.longitude.toFixed(5)}`
                    : ''}
                </div>
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      {data && data.totalPages > 1 && (
        <div className="flex-row" style={{ marginTop: 14, justifyContent: 'center' }}>
          <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="hint">
            Page {data.number + 1} of {data.totalPages}
          </span>
          <Button variant="secondary" size="sm" disabled={page + 1 >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
