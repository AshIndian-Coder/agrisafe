/**
 * Farmer complaints — file and track grievances.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../core/api';
import { PageHeader, EmptyState, Spinner, ErrorBanner, Button, Field, SectionHeader } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { Complaint, PagedResponse } from '../../types';

export function FarmerComplaintsPage() {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const data = await api.get<PagedResponse<Complaint>>('/farmer/complaints');
      setComplaints(data.content || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load complaints');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, []);

  const submitComplaint = async () => {
    if (!category.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      await api.post('/farmer/complaints', { body: { category: category.trim(), description: description.trim() } });
      setShowForm(false);
      setCategory('');
      setDescription('');
      fetchComplaints();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not file the complaint');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Complaints"
        subtitle="Raise an issue with any lot and follow how it is handled."
        back={() => navigate('/farmer')}
        action={
          <Button size="sm" variant={showForm ? 'secondary' : 'primary'} onClick={() => setShowForm((v) => !v)} icon={showForm ? 'x' : 'plus'}>
            {showForm ? 'Cancel' : 'File complaint'}
          </Button>
        }
      />

      {showForm && (
        <div className="card card-pad" style={{ marginBottom: 16, animation: 'popIn .3s both' }}>
          <Field label="Category" required hint="For example: quality, payment, delivery, tampering.">
            <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="What is the issue about?" />
          </Field>
          <Field label="Description" required>
            <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Describe what happened, with lot or package details if you have them." />
          </Field>
          <Button onClick={submitComplaint} disabled={submitting || !category.trim() || !description.trim()} loading={submitting} fullWidth>
            Submit complaint
          </Button>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={fetchComplaints} />}
      {loading && <Spinner text="Loading complaints…" />}
      {!loading && complaints.length === 0 && (
        <EmptyState title="No complaints" description="Nothing raised so far. If something goes wrong, file it here." icon="chat" />
      )}

      {complaints.length > 0 && (
        <>
          <SectionHeader title={`Filed complaints (${complaints.length})`} />
          <div className="stack">
            {complaints.map((c, i) => (
              <Reveal key={c.complaintId} delay={i * 60}>
                <div className="card card-pad">
                  <div className="flex-between">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span style={{ color: 'var(--color-gold)' }}>
                        <Icon name="chat" size={16} />
                      </span>
                      <strong style={{ fontSize: 14 }}>{c.category || 'Complaint'}</strong>
                    </div>
                    <span className={`badge b-${c.status === 'RESOLVED' ? 'success' : 'warning'}`}>{c.status}</span>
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
        </>
      )}
    </div>
  );
}
