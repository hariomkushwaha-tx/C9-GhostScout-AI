import React from 'react';

interface NavbarProps {
  activeView: 'landing' | 'warroom';
  onNavigateLanding: (sectionId?: string) => void;
  onLaunchWarRoom: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigateLanding,
  onLaunchWarRoom,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#070A0F]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
        <button
          type="button"
          onClick={() => onNavigateLanding()}
          className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white transition-colors hover:text-[#0099FF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099FF] rounded"
        >
          C9 GhostScout AI
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <button
            type="button"
            onClick={() => onNavigateLanding('overview')}
            className={`transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 ${
              activeView === 'landing' ? 'text-slate-950 dark:text-white font-semibold' : ''
            }`}
          >
            Command Deck
          </button>
          <button
            type="button"
            onClick={() => onNavigateLanding('demos')}
            className="transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Match Decks
          </button>
          <button
            type="button"
            onClick={() => onNavigateLanding('capabilities')}
            className="transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Jarvis Modules
          </button>
          <button
            type="button"
            onClick={onLaunchWarRoom}
            className={`transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 ${
              activeView === 'warroom' ? 'text-[#0099FF] font-semibold' : ''
            }`}
          >
            War Room
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={activeView === 'warroom' ? () => onNavigateLanding() : onLaunchWarRoom}
            className="rounded-lg bg-[#0088EE] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-[#0070C9] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099FF]"
          >
            {activeView === 'warroom' ? 'Back to Deck' : 'Launch War Room'}
          </button>
        </div>
      </div>
    </header>
  );
};
