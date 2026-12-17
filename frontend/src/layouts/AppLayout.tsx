/**
 * Application shell.
 * Role-aware navigation - only the current role's tools are exposed.
 * Mobile: top bar + bottom tab bar. Desktop: persistent sidebar.
 *
 * Motion lives here because the shell owns its surfaces:
 * - the tap-pill indicator glides to the active item instead of blinking;
 * - the nav search expands out of its icon and anchors its panel to it;
 * - the account menu grows from the corner of the control that opened it.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuthStore, stageRole } from '../core/auth-store';
import { Icon, Logo, type IconName } from '../components/icons';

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
    { label: 'Packed lots', path: '/nodal/packed', icon: 'box' },
    { label: 'Packages', path: '/nodal/packages', icon: 'blocks' },
  ],
  testing: [
    { label: 'Testing queue', path: '/testing', icon: 'flask' },
    { label: 'Completed tests', path: '/testing/history', icon: 'check' },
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
    { label: 'Allotted', path: '/retailer', icon: 'store' },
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
  admin: [
    { label: 'Overview', path: '/admin', icon: 'dashboard' },
    { label: 'Participants', path: '/admin/users', icon: 'user' },
    { label: 'Activity', path: '/admin/activity', icon: 'clock' },
    { label: 'Settings', path: '/admin/settings', icon: 'blocks' },
    { label: 'Customer QR', path: '/admin/customer-qr', icon: 'scan' },
  ],
};

/** Available to every role: the participant's own on-chain identity. */
const WALLET_NAV: NavItem = { label: 'Wallet', path: '/wallet', icon: 'blocks' };

/** Available to every role: basic account settings. */
const SETTINGS_NAV: NavItem = { label: 'Settings', path: '/settings', icon: 'user' };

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
  admin: 'Admin',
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

/**
 * One pill indicator per nav, measured to the active item. CSS owns the
 * glide; this only writes the destination. Hidden when the nav is not
 * rendered (bottom bar on desktop) or nothing is active.
 */
function useGlide(key: string) {
  const containerRef = useRef<HTMLElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);

  const place = useCallback((instant = false) => {
    const container = containerRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return;

    const item = container.querySelector<HTMLElement>('.nav-item.active, .bnav-item.active');
    if (!item || item.offsetParent === null) {
      pill.style.opacity = '0';
      return;
    }

    const c = container.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (!r.width || !r.height) {
      pill.style.opacity = '0';
      return;
    }

    if (instant) pill.classList.add('is-instant');
    pill.style.opacity = '1';
    pill.style.width = `${r.width}px`;
    pill.style.height = `${r.height}px`;
    pill.style.transform = `translate(${r.left - c.left - container.clientLeft}px, ${r.top - c.top - container.clientTop}px)`;
    if (instant) requestAnimationFrame(() => pill.classList.remove('is-instant'));
  }, []);

  useLayoutEffect(() => {
    place();
  }, [key, place]);

  useEffect(() => {
    const onResize = () => place(true);
    window.addEventListener('resize', onResize);
    // Web fonts land after first paint and change item widths.
    void document.fonts?.ready.then(() => place(true));
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  return { containerRef, pillRef };
}

/** Point a popover's transform-origin at the control that opened it. */
function alignOrigin(trigger: HTMLElement | null, panel: HTMLElement | null) {
  if (!trigger || !panel) return;
  const t = trigger.getBoundingClientRect();
  const p = panel.getBoundingClientRect();
  if (!p.width || !p.height) return;
  const clamp = (n: number) => Math.min(100, Math.max(0, n));
  panel.style.setProperty('--origin-x', `${clamp(((t.left + t.width / 2 - p.left) / p.width) * 100)}%`);
  panel.style.setProperty('--origin-y', `${clamp(((t.top + t.height / 2 - p.top) / p.height) * 100)}%`);
}

export function AppLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { userName, userType, logout } = useAuthStore();
  const role = stageRole(userType);
  // The wallet desk is available to every role, so it is appended to the
  // role-specific tools rather than repeated nine times.
  const roleNav = ROLE_NAV[role] || [];
  const accountNav = [WALLET_NAV, SETTINGS_NAV];
  const navItems = [...roleNav, ...accountNav];

  // Longest matching path wins, so /farmer/lots/new never lights both
  // "Lots" and "New lot"; deepest route only.
  const activePath = navItems
    .map((item) => item.path)
    .filter(
      (path) =>
        location.pathname === path ||
        (path !== `/${role}` && location.pathname.startsWith(`${path}/`)),
    )
    .sort((a, b) => b.length - a.length)[0];
  const isActive = (path: string) => path === activePath;

  const side = useGlide(activePath ?? 'none');
  const bottom = useGlide(activePath ?? 'none');

  // ─── Nav search ───
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchIndex, setSearchIndex] = useState(0);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const searchToggleRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchPanelRef = useRef<HTMLDivElement | null>(null);

  const searchable = navItems.filter((item, i) => navItems.findIndex((n) => n.path === item.path) === i);
  const matches = searchQuery.trim()
    ? searchable.filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : [];

  // ─── Account menu ───
  const [menuOpen, setMenuOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const accountBtnRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchIndex(0);
  }, []);

  const go = (path: string) => {
    navigate(path);
    closeSearch();
    setMenuOpen(false);
  };

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
  }, [searchOpen]);

  // A route change closes anything transient.
  useEffect(() => {
    setMenuOpen(false);
    closeSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuOpen && !accountRef.current?.contains(target)) setMenuOpen(false);
      if (searchOpen && !searchRef.current?.contains(target)) closeSearch();
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [menuOpen, searchOpen, closeSearch]);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    alignOrigin(accountBtnRef.current, accountMenuRef.current);
  }, [menuOpen]);

  useLayoutEffect(() => {
    if (!searchPanelRef.current) return;
    alignOrigin(searchToggleRef.current, searchPanelRef.current);
  }, [searchOpen, searchQuery]);

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      closeSearch();
      searchToggleRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchIndex((i) => Math.min(matches.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      const target = matches[searchIndex] ?? matches[0];
      if (target) go(target.path);
    }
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

        <nav className="side-nav" aria-label="Primary" ref={side.containerRef} data-glide>
          <span ref={side.pillRef} className="nav-glide" aria-hidden="true" />
          {roleNav.map((item) => {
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

          <div className="nav-group-label">Account</div>
          {accountNav.map((item) => {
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
              className="avatar squash"
              onClick={() => navigate('/wallet')}
              title="Link your Polygon wallet"
              aria-label="Link your Polygon wallet"
            >
              {initials(userName)}
            </button>
            <button
              type="button"
              className="user-id"
              onClick={() => navigate('/wallet')}
              title="Link your Polygon wallet"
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

          <div className="topbar-context">
            <span className="topbar-context-dot" />
            {ROLE_LABEL[role] ?? role} workspace
          </div>

          <div className="topbar-actions">
            {/* Product verification inside the app is limited to manufacturer
                and retailer (consumers use the public /verify page). QR
                scanning lives on each lot/package itself. */}
            {(role === 'manufacturer' || role === 'retailer') && (
              <Link className="verify-link" to="/verify">
                <Icon name="scan" size={15} />
                Verify product
              </Link>
            )}

            {/* Search expands out of its icon; the panel anchors to it. */}
            <div className="nav-search" data-open={searchOpen} ref={searchRef}>
              <button
                type="button"
                ref={searchToggleRef}
                className="nav-search-toggle"
                aria-label="Search pages"
                aria-expanded={searchOpen}
                onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
              >
                <Icon name="search" size={16} />
              </button>
              <input
                ref={searchInputRef}
                className="nav-search-input"
                placeholder="Jump to…"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchIndex(0);
                }}
                onKeyDown={onSearchKey}
                aria-label="Search pages"
                tabIndex={searchOpen ? 0 : -1}
              />
              {searchOpen && searchQuery.trim() !== '' && (
                <div className="nav-search-panel" role="listbox" ref={searchPanelRef}>
                  {matches.length ? (
                    matches.map((item, i) => (
                      <button
                        key={item.path}
                        type="button"
                        role="option"
                        aria-selected={i === searchIndex}
                        className="nav-search-item"
                        onClick={() => go(item.path)}
                        onPointerEnter={() => setSearchIndex(i)}
                      >
                        <Icon name={item.icon} size={15} />
                        {item.label}
                      </button>
                    ))
                  ) : (
                    <div className="nav-search-empty">No page matches “{searchQuery}”.</div>
                  )}
                </div>
              )}
            </div>

            {/* The account menu is the mobile counterpart of the sidebar's
                user row; on desktop the sidebar owns it. */}
            <div className="topbar-account" ref={accountRef}>
              <button
                type="button"
                ref={accountBtnRef}
                className="topbar-avatar squash"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                {initials(userName)}
              </button>
              {menuOpen && (
                <div className="account-menu" role="menu" ref={accountMenuRef}>
                  <button type="button" role="menuitem" className="account-menu-item" onClick={() => go('/wallet')}>
                    <Icon name="blocks" size={16} /> Wallet
                  </button>
                  <button type="button" role="menuitem" className="account-menu-item" onClick={() => go('/settings')}>
                    <Icon name="user" size={16} /> Settings
                  </button>
                  <div className="account-menu-sep" />
                  <button type="button" role="menuitem" className="account-menu-item" onClick={handleLogout}>
                    <Icon name="logout" size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="agri-content">
          <div className="page" key={location.pathname}>
            {children}
          </div>
        </div>
      </main>

      {/* ─── Mobile bottom nav ─── */}
      <nav className="agri-bottomnav" aria-label="Primary mobile" ref={bottom.containerRef}>
        <span ref={bottom.pillRef} className="bnav-glide" aria-hidden="true" />
        {navItems.slice(0, 5).map((item) => {
          const active = isActive(item.path);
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
    </div>
  );
}
