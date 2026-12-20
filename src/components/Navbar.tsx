import React from 'react';
import { motion } from 'motion/react';

export type TabType = 'inicio' | 'inventario' | 'agente' | 'mas';

interface NavbarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  variant?: 'sidebar' | 'bottom';
}

const tabs: { id: TabType; label: string; icon: string }[] = [
  { id: 'inicio', label: 'Inicio', icon: 'dashboard' },
  { id: 'inventario', label: 'Inventario', icon: 'inventory_2' },
  { id: 'agente', label: 'Agente', icon: 'auto_awesome' },
  { id: 'mas', label: 'Más', icon: 'more_horiz' },
];

const NAV_SPRING = { type: 'spring', stiffness: 480, damping: 38, mass: 0.8 } as const;

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, variant }) => {
  const isSidebar = variant === 'sidebar';
  return (
    <>
      {/* Sidebar en desktop (lg+) */}
      <nav className={`${isSidebar ? 'hidden lg:flex' : 'hidden'} lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 z-40 bg-surface border-r border-outline-variant/30 p-4 gap-1`}>
        <div className="px-2 pb-4 mb-2 border-b border-outline-variant/30">
          <span className="text-lg font-extrabold text-primary">Margen</span>
        </div>
        {tabs.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 ${
                isActive
                  ? 'text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="margen-sidebar-indicator"
                  transition={NAV_SPRING}
                  className="absolute inset-0 rounded-xl bg-primary/10 border border-primary/15 pointer-events-none"
                />
              )}
              <span className="relative z-10 material-symbols-outlined text-[20px]">{t.icon}</span>
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Barra inferior en móvil/tablet */}
      <nav className={`sticky bottom-0 w-full z-40 bg-surface/95 backdrop-blur-xl border-t border-outline-variant/30 shadow-[0_-4px_20px_rgba(0,0,0,0.5)] ${isSidebar ? 'hidden' : 'lg:hidden'}`}>
        <div className="h-16 flex items-center justify-around px-2">
          {tabs.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`relative flex flex-col items-center justify-center flex-1 h-12 rounded-xl gap-1 transition-colors duration-150 active:scale-[0.96] ${
                  isActive ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="margen-bottom-indicator"
                    transition={NAV_SPRING}
                    className="absolute top-0 w-8 h-[2px] rounded-full bg-primary pointer-events-none"
                  />
                )}
                <span className="material-symbols-outlined text-[22px]">{t.icon}</span>
                <span className="text-[10px] font-medium">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
