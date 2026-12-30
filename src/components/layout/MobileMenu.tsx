import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Home, Layers, LayoutDashboard, LogOut, QrCode, Search, ShieldCheck, Wifi, WifiOff, X } from 'lucide-react';
import type { AppViewMode } from '../../App';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Language } from '../../i18n/translations';
import { ROLES } from '../../lib/roles';
import { useOfflineStatus } from '../../lib/useOfflineStatus';
import { FarmTracerLogo } from '../brand/FarmTracerLogo';

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  activeView: AppViewMode;
  onNavigate: (view: AppViewMode) => void;
  onSearchBatch: (batchId: string) => void;
  onOpenOfflineSync: () => void;
}

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

const item = {
  hidden: { opacity: 0, x: 36 },
  shown: { opacity: 1, x: 0, transition: { type: 'spring' as const, stiffness: 320, damping: 32 } },
};

/** The phone and tablet sidebar: everything the desktop bar holds, plus role switching. */
export const MobileMenu: React.FC<MobileMenuProps> = ({
  open,
  onClose,
  activeView,
  onNavigate,
  onSearchBatch,
  onOpenOfflineSync,
}) => {
  const { currentUser, isAuthenticated, loginAsRole, logout, setLoginModalOpen, setRegisterModalOpen, setScannerOpen } =
    useAuthRole();
  const { language, setLanguage, t } = useLanguage();
  const { isOffline, pending } = useOfflineStatus();
  const [query, setQuery] = useState('');
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    // Rotating to a desktop width hides the trigger, so close rather than strand the panel.
    const wide = window.matchMedia('(min-width: 1024px)');
    const onWide = () => wide.matches && onClose();
    document.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
      previous?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  const go = (action: () => void) => {
    onClose();
    action();
  };

  const links: { view: AppViewMode; label: string; icon: typeof Home }[] = [
    { view: 'landing', label: t.navHome, icon: Home },
    { view: 'trace', label: t.navTrace, icon: ShieldCheck },
    { view: 'batches', label: t.navBatches, icon: Layers },
    ...(isAuthenticated ? [{ view: 'dashboard' as const, label: t.navWorkspace, icon: LayoutDashboard }] : []),
  ];

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <motion.div
            className="absolute inset-0 bg-emerald-950/35"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="ft-sky absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col rounded-l-[1.75rem] shadow-2xl"
            style={{ position: 'absolute' }}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 38 }}
            drag="x"
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 0.8 }}
            onDragEnd={(_, info) => (info.offset.x > 90 || info.velocity.x > 500) && onClose()}
          >
            <div className="flex items-center justify-between px-5 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
              <FarmTracerLogo variant="compact" size="sm" />
              <button
                ref={closeRef}
                onClick={onClose}
                aria-label="Close menu"
                className="grid size-11 place-items-center rounded-full bg-white/70 active:scale-95"
              >
                <X className="size-5" />
              </button>
            </div>

            <motion.div
              className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-6"
              initial="hidden"
              animate="shown"
              transition={{ staggerChildren: 0.045, delayChildren: 0.08 }}
            >
              <motion.form
                variants={item}
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = query.trim().toUpperCase();
                  if (!id) return;
                  setQuery('');
                  go(() => onSearchBatch(id));
                }}
                className="flex items-center rounded-full bg-white/80 pl-4 pr-1"
              >
                <Search className="size-4 shrink-0 text-slate-500" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Batch ID"
                  placeholder="Batch ID"
                  autoCapitalize="characters"
                  enterKeyHint="search"
                  className="h-12 min-w-0 flex-1 bg-transparent px-3 uppercase placeholder:normal-case placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  aria-label="Trace this batch"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"
                >
                  <ArrowRight className="size-4" />
                </button>
              </motion.form>

              <nav className="space-y-1">
                {links.map(({ view, label, icon: Icon }) => {
                  const active = activeView === view;
                  return (
                    <motion.button
                      variants={item}
                      key={view}
                      onClick={() => go(() => onNavigate(view))}
                      aria-current={active ? 'page' : undefined}
                      className={`flex h-14 w-full items-center gap-4 rounded-2xl px-4 text-left text-lg ${
                        active ? 'bg-white text-emerald-700' : 'active:bg-white/50'
                      }`}
                    >
                      <Icon className="size-5" />
                      {label}
                    </motion.button>
                  );
                })}
                <motion.button
                  variants={item}
                  onClick={() => go(() => setScannerOpen(true))}
                  className="flex h-14 w-full items-center gap-4 rounded-2xl px-4 text-left text-lg active:bg-white/50"
                >
                  <QrCode className="size-5" />
                  {t.navScan}
                </motion.button>
              </nav>

              {isAuthenticated && currentUser && (
                <motion.section variants={item}>
                  <p className="mb-2 px-1 text-sm text-slate-700">Switch workspace</p>
                  <div className="grid grid-cols-2 gap-2">
                    {ROLES.map(({ role, title, icon: Icon }) => {
                      const active = currentUser.role === role;
                      return (
                        <button
                          key={role}
                          disabled={switchingTo !== null}
                          onClick={async () => {
                            if (active) return go(() => onNavigate('dashboard'));
                            setSwitchingTo(role);
                            const result = await loginAsRole(role);
                            setSwitchingTo(null);
                            if (result.success) onClose();
                          }}
                          className={`flex min-h-12 items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm leading-tight ${
                            active ? 'bg-emerald-600 text-white' : 'bg-white/60 active:bg-white'
                          } ${switchingTo === role ? 'animate-pulse' : ''}`}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span className="flex-1">{title}</span>
                          {active && <Check className="size-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </motion.section>
              )}

              <motion.div variants={item} className="grid grid-cols-3 rounded-full bg-white/55 p-1" role="group" aria-label="Language">
                {LANGUAGES.map(({ code, label }) => (
                  <button
                    key={code}
                    onClick={() => setLanguage(code)}
                    aria-pressed={language === code}
                    className={`h-10 rounded-full text-sm ${language === code ? 'bg-white text-emerald-700 shadow-xs' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </motion.div>

              <motion.button
                variants={item}
                onClick={() => go(onOpenOfflineSync)}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/55 px-4 py-3 text-left"
              >
                {isOffline ? <WifiOff className="size-5 text-amber-700" /> : <Wifi className="size-5 text-emerald-700" />}
                <span className="flex-1 text-sm">
                  {isOffline ? 'Working offline' : 'Online'}
                  <span className="block text-slate-700">
                    {pending > 0 ? `${pending} records waiting to sync` : 'Everything is synced'}
                  </span>
                </span>
                <ArrowRight className="size-4" />
              </motion.button>
            </motion.div>

            <div className="border-t border-white/60 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
              {isAuthenticated && currentUser ? (
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-600 text-sm font-medium text-white">
                    {currentUser.avatarInitials || currentUser.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-medium">{currentUser.name}</span>
                    <span className="block truncate text-slate-700">{currentUser.organizationName}</span>
                  </span>
                  <button
                    onClick={() => go(() => void logout())}
                    aria-label={t.navLogout}
                    className="grid size-11 place-items-center rounded-full bg-white/70"
                  >
                    <LogOut className="size-4" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => go(() => setLoginModalOpen(true))}
                    className="h-12 rounded-full bg-emerald-600 font-medium text-white"
                  >
                    {t.navLogin}
                  </button>
                  <button onClick={() => go(() => setRegisterModalOpen(true))} className="h-12 rounded-full bg-white font-medium">
                    Register
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
