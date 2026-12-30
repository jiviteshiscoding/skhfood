import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Globe, LogOut, Menu, QrCode, Search, Wifi, WifiOff } from 'lucide-react';
import type { AppViewMode } from '../../App';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Language } from '../../i18n/translations';
import type { StakeholderRole } from '../../types';
import { ROLES, roleInfo } from '../../lib/roles';
import { useOfflineStatus } from '../../lib/useOfflineStatus';
import { FarmTracerLogo } from '../brand/FarmTracerLogo';
import { MobileMenu } from './MobileMenu';

interface NavbarProps {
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

const popover = {
  initial: { opacity: 0, y: -8, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -6, scale: 0.98 },
  transition: { type: 'spring' as const, stiffness: 480, damping: 34 },
};

export const Navbar: React.FC<NavbarProps> = ({ activeView, onNavigate, onSearchBatch, onOpenOfflineSync }) => {
  const { currentUser, isAuthenticated, logout, loginAsRole, setLoginModalOpen, setScannerOpen } = useAuthRole();
  const { language, setLanguage, t } = useLanguage();
  const { isOffline, pending } = useOfflineStatus();
  const [query, setQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [popup, setPopup] = useState<'language' | 'role' | null>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!popup) return;
    const onDown = (e: PointerEvent) => !controlsRef.current?.contains(e.target as Node) && setPopup(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPopup(null);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [popup]);

  const links: { view: AppViewMode; label: string }[] = [
    { view: 'landing', label: t.navHome },
    { view: 'trace', label: t.navTrace },
    { view: 'batches', label: t.navBatches },
    ...(isAuthenticated ? [{ view: 'dashboard' as const, label: t.navWorkspace }] : []),
  ];

  const switchRole = async (role: StakeholderRole) => {
    setPopup(null);
    await loginAsRole(role);
  };

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
      <div
        className={`mx-auto flex h-16 max-w-[81.5rem] items-center justify-between gap-3 rounded-full pl-4 pr-2 transition-[background-color,box-shadow] duration-300 sm:pl-6 ${
          scrolled ? 'bg-white/95 shadow-lg' : ''
        }`}
      >
        <button id="navbar-brand-logo-btn" onClick={() => onNavigate('landing')} aria-label="FarmTracer home" className="shrink-0">
          <FarmTracerLogo variant="compact" size="sm" />
        </button>

        <nav className="hidden items-center lg:flex" aria-label="Main">
          {links.map(({ view, label }) => {
            const active = activeView === view;
            return (
              <button
                key={view}
                onClick={() => onNavigate(view)}
                aria-current={active ? 'page' : undefined}
                className={`relative whitespace-nowrap rounded-full px-4 py-2 text-sm transition-colors ${
                  active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-full border border-white bg-white/55"
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  />
                )}
                <span className="relative">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5" ref={controlsRef}>
          {/* The landing hero has its own, larger search. */}
          {activeView !== 'landing' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const id = query.trim().toUpperCase();
                if (!id) return;
                onSearchBatch(id);
                setQuery('');
              }}
              className="relative hidden xl:block"
            >
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
              <input
                id="navbar-quick-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search by batch ID"
                placeholder="Batch ID"
                className="h-10 w-40 rounded-full border border-white bg-white/60 pl-10 pr-3 text-sm uppercase transition-[width,background-color] duration-300 placeholder:normal-case placeholder:text-slate-500 focus:w-56 focus:bg-white focus:outline-none"
              />
            </form>
          )}

          <button
            id="navbar-scan-qr-btn"
            onClick={() => setScannerOpen(true)}
            title={t.navScan}
            aria-label={t.navScan}
            className="hidden size-11 place-items-center rounded-full text-slate-700 transition-colors hover:bg-white/70 lg:grid"
          >
            <QrCode className="size-[1.15rem]" />
          </button>

          <button
            id="navbar-offline-sync-btn"
            onClick={onOpenOfflineSync}
            title={isOffline ? 'Offline. Open the sync queue' : 'Online. Open the sync queue'}
            aria-label={`${isOffline ? 'Offline' : 'Online'}, ${pending} records waiting to sync`}
            className={`relative hidden size-11 place-items-center rounded-full transition-colors sm:grid ${
              isOffline ? 'bg-amber-100 text-amber-800' : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            {isOffline ? <WifiOff className="size-[1.15rem]" /> : <Wifi className="size-[1.15rem]" />}
            {pending > 0 && (
              <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber-700 px-1 text-[11px] leading-none text-white">
                {pending}
              </span>
            )}
          </button>

          <div className="relative hidden lg:block">
            <button
              id="language-selector-btn"
              onClick={() => setPopup(popup === 'language' ? null : 'language')}
              aria-expanded={popup === 'language'}
              aria-label="Language"
              className="flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-slate-700 transition-colors hover:bg-white/70"
            >
              <Globe className="size-[1.15rem]" />
              <span className="uppercase">{language}</span>
            </button>
            <AnimatePresence>
              {popup === 'language' && (
                <motion.div {...popover} className="absolute right-0 mt-2 w-40 origin-top-right rounded-2xl bg-white p-1.5 shadow-xl">
                  {LANGUAGES.map(({ code, label }) => (
                    <button
                      key={code}
                      onClick={() => {
                        setLanguage(code);
                        setPopup(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-slate-100 ${
                        language === code ? 'text-emerald-700' : ''
                      }`}
                    >
                      {label}
                      {language === code && <Check className="size-4" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {isAuthenticated && currentUser ? (
            <div className="relative hidden lg:block">
              <button
                id="navbar-role-menu-trigger"
                onClick={() => setPopup(popup === 'role' ? null : 'role')}
                aria-expanded={popup === 'role'}
                className="flex h-12 items-center gap-2.5 rounded-full bg-white pl-1.5 pr-3.5 text-left"
              >
                <span className="grid size-9 place-items-center rounded-full bg-emerald-600 text-xs font-medium text-white">
                  {currentUser.avatarInitials || currentUser.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="max-w-32 text-sm leading-tight">
                  <span className="block truncate font-medium">{currentUser.name}</span>
                  <span className="block truncate text-xs text-slate-500">{roleInfo(currentUser.role)?.title ?? currentUser.role}</span>
                </span>
                <ChevronDown className={`size-4 text-slate-500 transition-transform ${popup === 'role' ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence>
                {popup === 'role' && (
                  <motion.div {...popover} className="absolute right-0 mt-2 w-72 origin-top-right rounded-3xl bg-white p-2 shadow-xl">
                    <p className="truncate px-3 pb-2 pt-1.5 text-sm text-slate-500">
                      {currentUser.organizationName || 'Switch workspace'}
                    </p>
                    {ROLES.map(({ role, title, icon: Icon }) => {
                      const active = currentUser.role === role;
                      return (
                        <button
                          key={role}
                          onClick={() => switchRole(role)}
                          className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm transition-colors ${
                            active ? 'bg-emerald-50 text-emerald-800' : 'hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="size-4" />
                          <span className="flex-1">{title}</span>
                          {active && <Check className="size-4" />}
                        </button>
                      );
                    })}
                    <div className="mt-1 border-t border-slate-100 pt-1">
                      <button
                        onClick={() => {
                          setPopup(null);
                          setLoginModalOpen(true);
                        }}
                        className="w-full rounded-2xl px-3 py-2 text-left text-sm hover:bg-slate-100"
                      >
                        Use another account
                      </button>
                      <button
                        id="navbar-logout-btn"
                        onClick={() => {
                          setPopup(null);
                          void logout();
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"
                      >
                        <LogOut className="size-4" />
                        {t.navLogout}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              id="navbar-login-btn"
              onClick={() => setLoginModalOpen(true)}
              className={`hidden h-12 whitespace-nowrap rounded-full px-5 text-sm font-medium transition-colors hover:bg-emerald-700 hover:text-white lg:block ${
                scrolled ? 'bg-emerald-600 text-white' : 'bg-white'
              }`}
            >
              {t.navLogin}
            </button>
          )}

          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="relative grid size-12 place-items-center rounded-full bg-white active:scale-95 lg:hidden"
          >
            <Menu className="size-5" />
            {(pending > 0 || isOffline) && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-amber-600 sm:hidden" />}
          </button>
        </div>
      </div>

      <MobileMenu
        open={menuOpen}
        onClose={closeMenu}
        activeView={activeView}
        onNavigate={onNavigate}
        onSearchBatch={onSearchBatch}
        onOpenOfflineSync={onOpenOfflineSync}
      />
    </header>
  );
};
