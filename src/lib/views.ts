import { lazy } from 'react';

/**
 * Every screen except the landing page is its own chunk. `preloadViews` fetches
 * them once the browser is idle, which also puts them in the service worker
 * cache, so the app still works offline on screens you haven't opened yet.
 */
const loaders = {
  trace: () => import('../components/trace/PublicTraceView'),
  batches: () => import('../components/batches/DemoBatchesListView'),
  farmer: () => import('../components/dashboard/FarmerDashboardView'),
  mandi: () => import('../components/dashboard/MandiDashboardView'),
  warehouse: () => import('../components/dashboard/WarehouseDashboardView'),
  processor: () => import('../components/dashboard/ProcessorDashboardView'),
  transporter: () => import('../components/dashboard/TransporterDashboardView'),
  retailer: () => import('../components/dashboard/RetailerDashboardView'),
  authority: () => import('../components/dashboard/AuthorityDashboardView'),
  admin: () => import('../components/dashboard/AdminDashboardView'),
  consumer: () => import('../components/dashboard/ConsumerDashboardView'),
  scanner: () => import('../components/scanner/QRScannerModal'),
  login: () => import('../components/auth/StakeholderLoginModal'),
  register: () => import('../components/auth/RegisterModal'),
  offline: () => import('../components/offline/OfflineSyncDrawer'),
  map: () => import('../components/trace/SupplyChainRouteMap'),
};

export const PublicTraceView = lazy(() => loaders.trace().then((m) => ({ default: m.PublicTraceView })));
export const DemoBatchesListView = lazy(() => loaders.batches().then((m) => ({ default: m.DemoBatchesListView })));
export const FarmerDashboardView = lazy(() => loaders.farmer().then((m) => ({ default: m.FarmerDashboardView })));
export const MandiDashboardView = lazy(() => loaders.mandi().then((m) => ({ default: m.MandiDashboardView })));
export const WarehouseDashboardView = lazy(() => loaders.warehouse().then((m) => ({ default: m.WarehouseDashboardView })));
export const ProcessorDashboardView = lazy(() => loaders.processor().then((m) => ({ default: m.ProcessorDashboardView })));
export const TransporterDashboardView = lazy(() => loaders.transporter().then((m) => ({ default: m.TransporterDashboardView })));
export const RetailerDashboardView = lazy(() => loaders.retailer().then((m) => ({ default: m.RetailerDashboardView })));
export const AuthorityDashboardView = lazy(() => loaders.authority().then((m) => ({ default: m.AuthorityDashboardView })));
export const AdminDashboardView = lazy(() => loaders.admin().then((m) => ({ default: m.AdminDashboardView })));
export const ConsumerDashboardView = lazy(() => loaders.consumer().then((m) => ({ default: m.ConsumerDashboardView })));
export const QRScannerModal = lazy(() => loaders.scanner().then((m) => ({ default: m.QRScannerModal })));
export const StakeholderLoginModal = lazy(() => loaders.login().then((m) => ({ default: m.StakeholderLoginModal })));
export const RegisterModal = lazy(() => loaders.register().then((m) => ({ default: m.RegisterModal })));
export const OfflineSyncDrawer = lazy(() => loaders.offline().then((m) => ({ default: m.OfflineSyncDrawer })));
export const SupplyChainRouteMap = lazy(() => loaders.map().then((m) => ({ default: m.SupplyChainRouteMap })));

export function preloadViews() {
  const queue = Object.values(loaders);
  const idle: (cb: () => void) => void =
    'requestIdleCallback' in window ? (cb) => window.requestIdleCallback(cb, { timeout: 4000 }) : (cb) => setTimeout(cb, 300);
  const next = () => {
    const load = queue.shift();
    if (load) load().catch(() => {}).finally(() => idle(next));
  };
  // Leave the opening animation alone.
  const timer = setTimeout(() => idle(next), 2600);
  return () => {
    clearTimeout(timer);
    queue.length = 0;
  };
}
