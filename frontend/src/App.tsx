/**
 * Main application with role-based routing.
 * Route guards enforce: authentication + role + permission.
 * Frontend routing is NOT security — backend independently rejects unauthorized requests.
 */
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore, stageRole } from './core/auth-store';

// Layout
import { AppLayout } from './layouts/AppLayout';

// Auth
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

// Farmer
import { FarmerDashboard } from './pages/farmer/FarmerDashboard';
import { FarmerLotsPage } from './pages/farmer/FarmerLotsPage';
import { FarmerCreateLotPage } from './pages/farmer/FarmerCreateLotPage';
import { FarmerLotDetailPage } from './pages/farmer/FarmerLotDetailPage';
import { FarmerComplaintsPage } from './pages/farmer/FarmerComplaintsPage';

// Agent
import { AgentDashboard } from './pages/agent/AgentDashboard';
import { AgentLotDetailPage } from './pages/agent/AgentLotDetailPage';
import { AgentHistoryPage } from './pages/agent/AgentHistoryPage';

// Nodal
import { NodalDashboard } from './pages/nodal/NodalDashboard';
import { NodalLotDetailPage } from './pages/nodal/NodalLotDetailPage';
import { NodalPackagesPage } from './pages/nodal/NodalPackagesPage';

// Testing
import { TestingDashboard } from './pages/testing/TestingDashboard';
import { TestingHistoryPage } from './pages/testing/TestingHistoryPage';

// Manufacturer
import { ManufacturerDashboard } from './pages/manufacturer/ManufacturerDashboard';
import { ManufacturerLotsPage } from './pages/manufacturer/ManufacturerLotsPage';
import { ManufacturerCreateLotPage } from './pages/manufacturer/ManufacturerCreateLotPage';
import { ManufacturerLotDetailPage } from './pages/manufacturer/ManufacturerLotDetailPage';

// Distributor
import { DistributorDashboard } from './pages/distributor/DistributorDashboard';
import { DistributorBundlesPage } from './pages/distributor/DistributorBundlesPage';

// Retailer
import { RetailerDashboard } from './pages/retailer/RetailerDashboard';
import { RetailerInventoryPage } from './pages/retailer/RetailerInventoryPage';
import { RetailerComplaintsPage } from './pages/retailer/RetailerComplaintsPage';

// Government
import { GovernmentDashboard } from './pages/government/GovernmentDashboard';
import { GovernmentFlagsPage } from './pages/government/GovernmentFlagsPage';
import { GovernmentComplaintsPage } from './pages/government/GovernmentComplaintsPage';

// Supplier
import { SupplierDashboard } from './pages/supplier/SupplierDashboard';

// Consumer (public, no auth)
import { ConsumerVerifyPage } from './pages/consumer/ConsumerVerifyPage';

// Wallet (any authenticated role)
import { WalletPage } from './pages/wallet/WalletPage';

// ─── Route Guard ───

function RequireAuth({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const { signedIn, userType } = useAuthStore();
  const location = useLocation();
  const role = stageRole(userType);

  if (!signedIn) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}

// ─── Home Redirect ───

function HomeRedirect() {
  const { signedIn, userType } = useAuthStore();
  const role = stageRole(userType);

  if (!signedIn) return <Navigate to="/login" replace />;

  const ROLE_HOME: Record<string, string> = {
    farmer: '/farmer',
    agent: '/agent',
    nodal: '/nodal',
    testing: '/testing',
    manufacturer: '/manufacturer',
    distributor: '/distributor',
    retailer: '/retailer',
    government: '/government',
    supplier: '/supplier',
  };

  return <Navigate to={ROLE_HOME[role] || '/login'} replace />;
}

// ─── Scroll restoration ───

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  return null;
}

// ─── App ───

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify/:qrToken" element={<ConsumerVerifyPage />} />
        <Route path="/verify" element={<ConsumerVerifyPage />} />

        {/* Home redirect */}
        <Route path="/" element={<HomeRedirect />} />

        {/* Farmer routes */}
        <Route path="/farmer" element={<RequireAuth><FarmerDashboard /></RequireAuth>} />
        <Route path="/farmer/lots" element={<RequireAuth><FarmerLotsPage /></RequireAuth>} />
        <Route path="/farmer/lots/new" element={<RequireAuth><FarmerCreateLotPage /></RequireAuth>} />
        <Route path="/farmer/lots/:lotId" element={<RequireAuth><FarmerLotDetailPage /></RequireAuth>} />
        <Route path="/farmer/complaints" element={<RequireAuth><FarmerComplaintsPage /></RequireAuth>} />

        {/* Agent routes */}
        <Route path="/agent" element={<RequireAuth><AgentDashboard /></RequireAuth>} />
        <Route path="/agent/lots" element={<RequireAuth><AgentDashboard /></RequireAuth>} />
        <Route path="/agent/lots/:lotId" element={<RequireAuth><AgentLotDetailPage /></RequireAuth>} />
        <Route path="/agent/history" element={<RequireAuth><AgentHistoryPage /></RequireAuth>} />

        {/* Nodal routes */}
        <Route path="/nodal" element={<RequireAuth><NodalDashboard /></RequireAuth>} />
        <Route path="/nodal/packages" element={<RequireAuth><NodalPackagesPage /></RequireAuth>} />
        <Route path="/nodal/lots/:lotId" element={<RequireAuth><NodalLotDetailPage /></RequireAuth>} />

        {/* Testing routes */}
        <Route path="/testing" element={<RequireAuth><TestingDashboard /></RequireAuth>} />
        <Route path="/testing/submit" element={<RequireAuth><TestingDashboard /></RequireAuth>} />
        <Route path="/testing/history" element={<RequireAuth><TestingHistoryPage /></RequireAuth>} />

        {/* Manufacturer routes */}
        <Route path="/manufacturer" element={<RequireAuth><ManufacturerDashboard /></RequireAuth>} />
        <Route path="/manufacturer/lots" element={<RequireAuth><ManufacturerLotsPage /></RequireAuth>} />
        <Route path="/manufacturer/lots/new" element={<RequireAuth><ManufacturerCreateLotPage /></RequireAuth>} />
        <Route path="/manufacturer/lots/:lotId" element={<RequireAuth><ManufacturerLotDetailPage /></RequireAuth>} />

        {/* Distributor routes */}
        <Route path="/distributor" element={<RequireAuth><DistributorDashboard /></RequireAuth>} />
        <Route path="/distributor/bundles" element={<RequireAuth><DistributorBundlesPage /></RequireAuth>} />

        {/* Retailer routes */}
        <Route path="/retailer" element={<RequireAuth><RetailerDashboard /></RequireAuth>} />
        <Route path="/retailer/inventory" element={<RequireAuth><RetailerInventoryPage /></RequireAuth>} />
        <Route path="/retailer/complaints" element={<RequireAuth><RetailerComplaintsPage /></RequireAuth>} />

        {/* Government routes */}
        <Route path="/government" element={<RequireAuth><GovernmentDashboard /></RequireAuth>} />
        <Route path="/government/flags" element={<RequireAuth><GovernmentFlagsPage /></RequireAuth>} />
        <Route path="/government/complaints" element={<RequireAuth><GovernmentComplaintsPage /></RequireAuth>} />

        {/* Supplier routes */}
        <Route path="/supplier" element={<RequireAuth><SupplierDashboard /></RequireAuth>} />
        <Route path="/supplier/assignments" element={<RequireAuth><SupplierDashboard /></RequireAuth>} />

        {/* Wallet — available to every role */}
        <Route path="/wallet" element={<RequireAuth><WalletPage /></RequireAuth>} />

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
