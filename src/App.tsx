import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { AlertCircle, LogIn } from 'lucide-react';
import { LanguageProvider } from './i18n/LanguageContext';
import { AuthRoleProvider, useAuthRole } from './context/AuthRoleContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { MobileNav } from './components/layout/MobileNav';
import { LandingPage } from './components/landing/LandingPage';
import { Toaster } from './components/common/Toaster';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ComponentSkeleton } from './components/common/LoadingStates';
import { traceService } from './services/traceService';
import { rememberTrace } from './lib/recentTraces';
import type { AppUser, Batch } from './types';
import {
  AdminDashboardView,
  AuthorityDashboardView,
  ConsumerDashboardView,
  DemoBatchesListView,
  FarmerDashboardView,
  MandiDashboardView,
  OfflineSyncDrawer,
  ProcessorDashboardView,
  PublicTraceView,
  QRScannerModal,
  RegisterModal,
  RetailerDashboardView,
  StakeholderLoginModal,
  TransporterDashboardView,
  WarehouseDashboardView,
  preloadViews,
} from './lib/views';

export type AppViewMode = 'landing' | 'trace' | 'batches' | 'dashboard';

const DEFAULT_BATCH = 'BIS-2026-092';
const STORAGE_ACTIVE_VIEW_KEY = 'farmtracer_active_view';
const STORAGE_ACTIVE_BATCH_KEY = 'farmtracer_active_batch_id';

const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private mode: the URL hash still carries the state.
    }
  },
};

/** The URL hash is the single source of truth for which screen is showing. */
function readHash(): { view: AppViewMode; batchId?: string } | null {
  const [view, rawBatchId] = window.location.hash.replace(/^#\/?/, '').split('/');
  if (view === 'trace') {
    let batchId = rawBatchId;
    try {
      batchId = rawBatchId && decodeURIComponent(rawBatchId);
    } catch {
      // Malformed escape: look it up as typed and let the not-found screen explain.
    }
    return { view, batchId: batchId || store.get(STORAGE_ACTIVE_BATCH_KEY) || DEFAULT_BATCH };
  }
  if (view === 'landing' || view === 'batches' || view === 'dashboard') return { view };
  return null;
}

function initialRoute(signedIn: boolean): { view: AppViewMode; batchId?: string } {
  const fromHash = readHash();
  if (fromHash) return fromHash;
  const saved = store.get(STORAGE_ACTIVE_VIEW_KEY);
  if (saved === 'batches') return { view: 'batches' };
  if (saved === 'trace') return { view: 'trace', batchId: store.get(STORAGE_ACTIVE_BATCH_KEY) || DEFAULT_BATCH };
  return { view: signedIn ? 'dashboard' : 'landing' };
}

const ViewSkeleton: React.FC = () => (
  <div role="status" aria-label="Loading" className="space-y-5">
    <div className="ft-sky h-56 rounded-[1.75rem]" />
    <ComponentSkeleton type="card" count={3} />
  </div>
);

const Dashboard: React.FC<{ user: AppUser; onSelectBatch: (batchId: string) => void }> = ({ user, onSelectBatch }) => {
  const props = { user, onSelectBatch };
  switch (user.role) {
    case 'FARMER':
      return <FarmerDashboardView {...props} />;
    case 'MANDI':
      return <MandiDashboardView {...props} />;
    case 'WAREHOUSE':
      return <WarehouseDashboardView {...props} />;
    case 'PROCESSOR':
    case 'FACTORY':
    case 'MANUFACTURER':
      return <ProcessorDashboardView {...props} />;
    case 'TRANSPORTER':
    case 'DISTRIBUTOR':
      return <TransporterDashboardView {...props} />;
    case 'RETAILER':
      return <RetailerDashboardView {...props} />;
    case 'AUTHORITY':
      return <AuthorityDashboardView {...props} />;
    case 'ADMIN':
      return <AdminDashboardView {...props} />;
    default:
      return <ConsumerDashboardView {...props} />;
  }
};

const Notice: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode; actions: React.ReactNode }> = ({
  icon,
  title,
  children,
  actions,
}) => (
  <div className="ft-surface mx-auto max-w-lg rounded-[1.75rem] p-8 text-center sm:p-10">
    <div className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-700">{icon}</div>
    <h1 className="mt-5 text-2xl font-normal">{title}</h1>
    <p className="mt-2 text-sm leading-relaxed text-slate-600">{children}</p>
    <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">{actions}</div>
  </div>
);

const primaryButton = 'h-12 rounded-full bg-emerald-600 px-6 text-sm font-medium text-white transition-colors hover:bg-emerald-700';
const secondaryButton = 'h-12 rounded-full bg-slate-100 px-6 text-sm font-medium transition-colors hover:bg-slate-200';

function AppContent() {
  const {
    setActiveBatchId,
    isScannerOpen,
    setScannerOpen,
    currentUser,
    isAuthenticated,
    isLoginModalOpen,
    setLoginModalOpen,
    isRegisterModalOpen,
  } = useAuthRole();

  const [route, setRoute] = useState(() => initialRoute(isAuthenticated));
  const [currentBatch, setCurrentBatch] = useState<Batch | null>(null);
  const [lookup, setLookup] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading');
  const [offlineOpen, setOfflineOpen] = useState(false);
  const activeView = route.view;

  const navigate = useCallback((view: AppViewMode, batchId?: string) => {
    const next = view === 'trace' ? { view, batchId: batchId || store.get(STORAGE_ACTIVE_BATCH_KEY) || DEFAULT_BATCH } : { view };
    setRoute(next);
    const hash = view === 'trace' ? `#trace/${encodeURIComponent(next.batchId!)}` : `#${view}`;
    if (window.location.hash !== hash) window.location.hash = hash;
  }, []);

  const selectBatch = useCallback((batchId: string) => navigate('trace', batchId), [navigate]);

  // Back/forward buttons and pasted links.
  useEffect(() => {
    const onHashChange = () => {
      const next = readHash();
      if (next) setRoute((prev) => (prev.view === next.view && prev.batchId === next.batchId ? prev : next));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Start each screen at the top. The first run is skipped so a refresh keeps its place.
  const firstRoute = useRef(true);
  useEffect(() => {
    store.set(STORAGE_ACTIVE_VIEW_KEY, route.view);
    if (route.batchId) {
      store.set(STORAGE_ACTIVE_BATCH_KEY, route.batchId);
      setActiveBatchId(route.batchId);
    }
    if (firstRoute.current) firstRoute.current = false;
    else window.scrollTo(0, 0);
  }, [route.view, route.batchId]);

  // Signing in or switching role opens that workspace; signing out leaves it.
  // A page refresh does neither, so it no longer throws you off the page you were on.
  const lastRole = useRef(currentUser?.role);
  useEffect(() => {
    const role = currentUser?.role;
    if (role === lastRole.current) return;
    lastRole.current = role;
    if (role) navigate('dashboard');
    else if (activeView === 'dashboard') navigate('landing');
  }, [currentUser?.role, activeView, navigate]);

  useEffect(() => {
    if (activeView !== 'trace' || !route.batchId) return;
    let stale = false;
    setLookup('loading');
    traceService
      .getBatchById(route.batchId)
      .then((batch) => {
        if (stale) return;
        setCurrentBatch(batch);
        setLookup(batch ? 'ready' : 'missing');
        if (batch) rememberTrace(batch.batchId);
      })
      .catch(() => !stale && setLookup('failed'));
    return () => {
      stale = true;
    };
  }, [activeView, route.batchId]);

  useEffect(preloadViews, []);

  const viewKey = activeView === 'trace' ? `trace-${route.batchId}` : activeView === 'dashboard' ? `dashboard-${currentUser?.role}` : activeView;

  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar
        activeView={activeView}
        onNavigate={navigate}
        onSearchBatch={selectBatch}
        onOpenOfflineSync={() => setOfflineOpen(true)}
      />

      <main className={`mx-auto w-full max-w-[84rem] flex-1 px-3 pb-6 sm:px-5 ${activeView === 'landing' ? '' : 'pt-4 sm:pt-6'}`}>
        <ErrorBoundary resetKey={viewKey}>
          <Suspense fallback={<ViewSkeleton />}>
            <motion.div
              key={viewKey}
              initial={activeView === 'landing' ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeView === 'landing' && <LandingPage onSelectBatch={selectBatch} onViewAllBatches={() => navigate('batches')} onOpenOffline={() => setOfflineOpen(true)} />}

              {activeView === 'batches' && <DemoBatchesListView onSelectBatch={selectBatch} />}

              {activeView === 'dashboard' &&
                (currentUser ? (
                  <Dashboard user={currentUser} onSelectBatch={selectBatch} />
                ) : (
                  <Notice
                    icon={<LogIn className="size-6" />}
                    title="Sign in to open your workspace"
                    actions={
                      <>
                        <button onClick={() => setLoginModalOpen(true)} className={primaryButton}>
                          Stakeholder login
                        </button>
                        <button onClick={() => navigate('batches')} className={secondaryButton}>
                          Browse sample batches
                        </button>
                      </>
                    }
                  >
                    Workspaces are for people who handle the food. Tracing a product doesn't need an account.
                  </Notice>
                ))}

              {activeView === 'trace' &&
                (lookup === 'ready' && currentBatch ? (
                  <PublicTraceView batch={currentBatch} onSelectBatch={selectBatch} />
                ) : lookup === 'missing' || lookup === 'failed' ? (
                  <Notice
                    icon={<AlertCircle className="size-6" />}
                    title={lookup === 'missing' ? `No record for ${route.batchId}` : "Couldn't reach the ledger"}
                    actions={
                      <>
                        <button onClick={() => selectBatch(DEFAULT_BATCH)} className={primaryButton}>
                          Open a sample batch
                        </button>
                        <button onClick={() => setScannerOpen(true)} className={secondaryButton}>
                          Scan a QR code
                        </button>
                      </>
                    }
                  >
                    {lookup === 'missing'
                      ? 'Check the ID printed under the QR code. It looks like BIS-2026-092.'
                      : 'Check your connection, then search for the batch again.'}
                  </Notice>
                ) : (
                  <ViewSkeleton />
                ))}
            </motion.div>
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer onSelectBatch={selectBatch} />
      <MobileNav activeView={activeView} onNavigate={navigate} />

      <Toaster />

      <Suspense fallback={null}>
        {isScannerOpen && <QRScannerModal onScanComplete={selectBatch} />}
        {isLoginModalOpen && <StakeholderLoginModal />}
        {isRegisterModalOpen && <RegisterModal />}
        {offlineOpen && <OfflineSyncDrawer isOpen onClose={() => setOfflineOpen(false)} />}
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <AuthRoleProvider>
          <AppContent />
        </AuthRoleProvider>
      </LanguageProvider>
    </MotionConfig>
  );
}
