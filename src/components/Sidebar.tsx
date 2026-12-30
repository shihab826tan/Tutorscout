import { useState } from 'react';
import {
  Briefcase,
  Globe,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { AppRouteState } from '../types';
import { TUTOR_AVATAR_URL } from '../data/seedData';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeTab: AppRouteState['tab'];
  onSelectTab: (tab: AppRouteState['tab']) => void;
  strongCount: number;
  sourceCount: number;
  ruleCount: number;
  fbConnected: boolean;
  tutorName: string;
  locationCount: number;
  mobileOpen: boolean;
  onToggleMobile: (open: boolean) => void;
}

const NAV_ITEMS: Array<{
  id: AppRouteState['tab'];
  label: string;
  icon: typeof Briefcase;
}> = [
  { id: 'matches', label: 'Matches', icon: Briefcase },
  { id: 'sources', label: 'Sources', icon: Globe },
  { id: 'trainer', label: 'AI Trainer', icon: SlidersHorizontal },
  { id: 'permissions', label: 'Permissions', icon: ShieldCheck },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  strongCount,
  sourceCount,
  ruleCount,
  fbConnected,
  tutorName,
  locationCount,
  mobileOpen,
  onToggleMobile,
}: SidebarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = tutorName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'TS';

  const getCount = (id: AppRouteState['tab']): string | null => {
    if (id === 'matches') return strongCount > 0 ? String(strongCount) : null;
    if (id === 'sources') return sourceCount > 0 ? String(sourceCount) : null;
    if (id === 'trainer') return ruleCount > 0 ? String(ruleCount) : null;
    if (id === 'permissions') return fbConnected ? 'On' : null;
    return null;
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <button
            type="button"
            onClick={() => {
              onSelectTab('matches');
              onToggleMobile(false);
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
          >
            TutorScout
          </button>
          <button
            type="button"
            onClick={() => onToggleMobile(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            const count = getCount(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectTab(id);
                  onToggleMobile(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span>{label}</span>
                </span>
                {count && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-teal-700 font-medium' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="px-5 py-4 border-t border-slate-100 space-y-3">
        <PWAInstallButton variant="sidebar" />
        <div className="flex items-center gap-3">
          {imgFailed ? (
            <div
              className="h-9 w-9 shrink-0 rounded-full bg-teal-700 text-white text-xs font-semibold flex items-center justify-center"
              aria-hidden="true"
            >
              {initials}
            </div>
          ) : (
            <img
              src={TUTOR_AVATAR_URL}
              alt={tutorName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-9 w-9 shrink-0 rounded-full object-cover object-top border border-slate-200"
            />
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{tutorName}</p>
            <p className="text-xs text-slate-500 truncate tabular-nums">
              {locationCount} areas · {ruleCount} rules
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => onToggleMobile(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}

export function MobileMenuTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open navigation menu"
      className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}
