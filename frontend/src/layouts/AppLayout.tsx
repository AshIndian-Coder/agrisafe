/**
 * Application shell.
 * Role-aware navigation — only the current role's tools are exposed.
 * Mobile: top bar + bottom tab bar. Desktop: persistent sidebar.
 */
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuthStore, stageRole } from '../core/auth-store';
import { Icon, Logo, type IconName } from '../components/icons';
import { ScanQrDialog } from '../components/qr/ScanQrDialog';

interface NavItem {
  label: string;
  path: string;
  icon: IconName;
}

const ROLE_NAV: Record<string, NavItem[]> = {
  farmer: [
    { label: 'Overview', path: '/farmer', icon: 'sprout' },
    { label: 'Lots', path: '/farmer/lots', icon: 'box' },
    { label: 'New lot', path: '/farmer/lots/new', icon: 'plus' },
    { label: 'Complaints', path: '/farmer/complaints', icon: 'chat' },
  ],
  agent: [
    { label: 'Overview', path: '/agent', icon: 'dashboard' },
    { label: 'Assigned', path: '/agent/lots', icon: 'scan' },
    { label: 'History', path: '/agent/history', icon: 'clock' },
  ],
  nodal: [
    { label: 'Overview', path: '/nodal', icon: 'dashboard' },
    { label: 'Packages', path: '/nodal/packages', icon: 'blocks' },
  ],
  testing: [
    { label: 'Overview', path: '/testing', icon: 'flask' },
    { label: 'New test', path: '/testing/submit', icon: 'plus' },
    { label: 'History', path: '/testing/history', icon: 'clock' },
  ],
  manufacturer: [
    { label: 'Overview', path: '/manufacturer', icon: 'factory' },
    { label: 'Lots', path: '/manufacturer/lots', icon: 'box' },
    { label: 'New lot', path: '/manufacturer/lots/new', icon: 'plus' },
  ],
  distributor: [
    { label: 'Overview', path: '/distributor', icon: 'truck' },
    { label: 'Bundles', path: '/distributor/bundles', icon: 'box' },
  ],
  retailer: [
    { label: 'Overview', path: '/retailer', icon: 'store' },
    { label: 'Inventory', path: '/retailer/inventory', icon: 'box' },
    { label: 'Complaints', path: '/retailer/complaints', icon: 'chat' },
  ],
  government: [
    { label: 'Overview', path: '/government', icon: 'landmark' },
    { label: 'Fraud flags', path: '/government/flags', icon: 'flag' },
    { label: 'Complaints', path: '/government/complaints', icon: 'chat' },
  ],
  supplier: [
    { label: 'Overview', path: '/supplier', icon: 'truck' },
    { label: 'Assignments', path: '/supplier/assignments', icon: 'box' },
  ],
};

/** Available to every role: the participant's own on-chain identity. */
const WALLET_NAV: NavItem = { label: 'Wallet', path: '/wallet', icon: 'blocks' };

const ROLE_LABEL: Record<string, string> = {
  farmer: 'Farmer',
  agent: 'Collection agent',
  nodal: 'Nodal centre',
  testing: 'Quality testing',
  manufacturer: 'Manufacturer',
  distributor: 'Distributor',
  retailer: 'Retailer',
  government: 'Government',
  supplier: 'Supplier',
};

function initials(name?: string | null): string {
  if (!name) return 'A';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function AppLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { userName, userType, logout } = useAuthStore();
  const role = stageRole(userType);
  const [scanOpen, setScanOpen] = useState(false);
  // The wallet desk is available to every role, so it is appended to the
  // role-specific tools rather than repeated nine times.
  const navItems = [...(ROLE_NAV[role] || []), WALLET_NAV];

  const isActive = (path: string) =>
    location.pathname === path || (path !== `/${role}` && location.pathname.startsWith(`${path}/`));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="agri-layout">
      {/* ─── Desktop sidebar ─── */}
      <aside className="agri-sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Logo size={21} />
          </span>
          <div>
            <div className="brand-name">AgriSafe</div>
            <div className="brand-role">{ROLE_LABEL[role] ?? role}</div>
          </div>
        </div>

        <nav className="side-nav" aria-label="Primary">
          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`nav-item ${active ? 'active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon name={item.icon} size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="side-foot">
          <div className="user-row">
            <button
              type="button"
              className="avatar"
              onClick={() => navigate('/wallet')}
              title="Link your Polygon wallet"
              aria-label="Link your Polygon wallet"
              style={{ border: 'none', cursor: 'pointer' }}
            >
              {initials(userName)}
            </button>
            <button
              type="button"
              onClick={() => navigate('/wallet')}
              title="Link your Polygon wallet"
              style={{ minWidth: 0, flex: 1, background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', padding: 0 }}
            >
              <div className="user-name">{userName ?? 'Signed in'}</div>
              <div className="user-role">{ROLE_LABEL[role] ?? role}</div>
            </button>
            <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Sign out" title="Sign out">
              <Icon name="logout" size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* ─── Main column ─── */}
      <main className="agri-main">
        <header className="agri-topbar">
          <div className="topbar-brand">
            <span className="brand-mark">
              <Logo size={17} />
            </span>
            AgriSafe
          </div>

          <div className="topbar-actions">
            <button type="button" className="verify-link" onClick={() => setScanOpen(true)}>
              <Icon name="scan" size={15} />
              Scan QR
            </button>
            <Link className="verify-link" to="/verify">
              <Icon name="scan" size={15} />
              Verify product
            </Link>
          </div>
        </header>

        <div className="agri-content">
          <div className="page" key={location.pathname}>
            {children}
          </div>
        </div>
      </main>

      {/* ─── Mobile bottom nav ─── */}
      <nav className="agri-bottomnav" aria-label="Primary mobile">
        {navItems.slice(0, 5).map((item) => {
          const active = location.pathname === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              className={`bnav-item ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon name={item.icon} size={19} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <ScanQrDialog open={scanOpen} onClose={() => setScanOpen(false)} />
    </div>
  );
}
