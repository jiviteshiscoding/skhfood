import React from 'react';
import { motion } from 'motion/react';
import { Home, Layers, QrCode, ShieldCheck, User } from 'lucide-react';
import type { AppViewMode } from '../../App';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { roleInfo } from '../../lib/roles';

interface MobileNavProps {
  activeView: AppViewMode;
  onNavigate: (view: AppViewMode) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ activeView, onNavigate }) => {
  const { setScannerOpen, setLoginModalOpen, isAuthenticated, currentUser } = useAuthRole();
  const { t } = useLanguage();

  const tabs = [
    { id: 'landing' as const, label: t.navHome, icon: Home, onClick: () => onNavigate('landing') },
    { id: 'trace' as const, label: t.dockTrace, icon: ShieldCheck, onClick: () => onNavigate('trace') },
    null,
    { id: 'batches' as const, label: t.dockBatches, icon: Layers, onClick: () => onNavigate('batches') },
    isAuthenticated
      ? { id: 'dashboard' as const, label: t.navWorkspace, icon: roleInfo(currentUser?.role)?.icon ?? User, onClick: () => onNavigate('dashboard') }
      : { id: 'dashboard' as const, label: t.dockLogin, icon: User, onClick: () => setLoginModalOpen(true) },
  ];

  return (
    <nav
      id="mobile-bottom-navigation"
      aria-label="Quick navigation"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto grid h-16 max-w-md grid-cols-5 items-center rounded-full bg-white/95 px-1.5 shadow-xl lg:hidden"
    >
      {tabs.map((tab) => {
        if (!tab) {
          return (
            <button
              key="scan"
              id="mobile-nav-scan-btn"
              onClick={() => setScannerOpen(true)}
              aria-label={t.navScan}
              className="mx-auto grid size-14 -translate-y-3 place-items-center rounded-full bg-sun-400 text-slate-900 shadow-lg ring-4 ring-white transition-transform active:scale-90"
            >
              <QrCode className="size-6" />
            </button>
          );
        }
        const { id, label, icon: Icon, onClick } = tab;
        const active = activeView === id;
        return (
          <button
            key={id}
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={`relative flex h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
              active ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            {active && (
              <motion.span
                layoutId="dock-active"
                className="absolute inset-0 rounded-full bg-emerald-50"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <Icon className="relative size-5" />
            <span className="relative max-w-full truncate px-1 text-[11px]">{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
