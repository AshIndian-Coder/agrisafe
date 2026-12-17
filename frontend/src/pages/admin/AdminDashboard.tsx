/**
 * Admin console overview: who is in the network, what is on the shelf and
 * which anchoring mode the app is running.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../core/api';
import { PageHeader, Stat, Spinner, ErrorBanner } from '../../components/common/UI';
import { Reveal } from '../../components/common/anim';
import { Icon } from '../../components/icons';
import type { AdminSettings, AdminUser } from '../../types';

interface PublicItem {
  itemQrId: string;
}

export function AdminDashboard() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [shelf, setShelf] = useState<PublicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<AdminUser[]>('/admin/users'),
      api.get<AdminSettings>('/admin/settings'),
      api.get<PublicItem[]>('/public/items', { auth: false }).catch(() => [] as PublicItem[]),
    ])
      .then(([u, s, items]) => {
        setUsers(u || []);
        setSettings(s);
        setShelf(items || []);
      })
      .catch((err) => setError(err.message || 'Could not load the admin overview'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner text="Loading the console…" />;

  const active = users.filter((u) => u.active).length;

  return (
    <div>
      <PageHeader title="Admin console" subtitle="Participants, app activity and runtime settings." />
      {error && <ErrorBanner message={error} />}

      <div className="stat-grid">
        <Stat label="Participants" value={users.length} />
        <Stat label="Active" value={active} tone="success" />
        <Stat label="Customer QRs on shelf" value={shelf.length} tone="gold" />
      </div>

      <div className="hint" style={{ marginTop: 10 }}>
        Blockchain anchoring: <strong>{settings?.blockchainAnchoringEnabled ? 'On' : 'Off'}</strong>
        {settings && !settings.chainWired ? ' · this server has no chain wiring' : ''}
      </div>

      <div className="stack" style={{ marginTop: 18 }}>
        {[
          { title: 'Participants', note: 'Add a role player by gmail and role type, or remove one.', path: '/admin/users', icon: 'user' as const },
          { title: 'Activity', note: 'Every action recorded by every participant.', path: '/admin/activity', icon: 'clock' as const },
          { title: 'Settings', note: 'Switch between blockchain anchoring and database + email verification.', path: '/admin/settings', icon: 'blocks' as const },
          { title: 'Customer QR', note: 'Item QRs on retailer shelves that customers can scan.', path: '/admin/customer-qr', icon: 'scan' as const },
        ].map((card, i) => (
          <Reveal key={card.path} delay={i * 40}>
            <div className="row row-hover" role="button" tabIndex={0}
              onClick={() => navigate(card.path)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(card.path)}>
              <div className="row-main">
                <div className="row-id">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Icon name={card.icon} size={16} /> {card.title}
                  </span>
                </div>
                <div className="row-sub">{card.note}</div>
              </div>
              <div className="row-side">
                <Icon name="arrowRight" size={16} style={{ color: 'var(--color-faint)' }} />
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      {settings && !settings.chainWired && (
        <div className="hint" style={{ marginTop: 16 }}>
          This server is running without chain credentials. The anchoring switch controls the
          policy, but real on-chain transactions require starting the backend with blockchain
          configuration.
        </div>
      )}
    </div>
  );
}
