import { Briefcase, Globe, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import type { AppRouteState } from '../types';

interface MobileBottomNavProps {
  activeTab: AppRouteState['tab'];
  onSelectTab: (tab: AppRouteState['tab']) => void;
  strongCount: number;
}

const ITEMS: Array<{
  id: AppRouteState['tab'];
  label: string;
  icon: typeof Briefcase;
}> = [
  { id: 'matches', label: 'Matches', icon: Briefcase },
  { id: 'sources', label: 'Sources', icon: Globe },
  { id: 'trainer', label: 'Trainer', icon: SlidersHorizontal },
  { id: 'permissions', label: 'Access', icon: ShieldCheck },
];

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  strongCount,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
    >
      <div className="grid grid-cols-4 h-16 items-stretch">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${
                isActive ? 'text-teal-700' : 'text-slate-500 active:text-slate-900'
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} />
                {id === 'matches' && strongCount > 0 && (
                  <span
                    className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-teal-700 text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums"
                    aria-label={`${strongCount} strong matches`}
                  >
                    {strongCount > 9 ? '9+' : strongCount}
                  </span>
                )}
              </span>
              <span className={`text-[11px] leading-none whitespace-nowrap ${isActive ? 'font-semibold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
