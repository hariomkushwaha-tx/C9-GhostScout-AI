import { useEffect, useState } from 'react';
import { MATCH_SCENARIOS } from './data/matchScenarios';
import { MatchScenario } from './types/scouting';
import { Navbar } from './components/Navbar';
import { HeroLanding } from './components/HeroLanding';
import { WarRoom } from './components/WarRoom';
import { ImportMatchModal } from './components/ImportMatchModal';

export default function App() {
  const [scenarios, setScenarios] = useState<MatchScenario[]>(MATCH_SCENARIOS);
  const [activeView, setActiveView] = useState<'landing' | 'warroom'>('landing');
  const [activeScenarioId, setActiveScenarioId] = useState<string>(MATCH_SCENARIOS[0].id);
  const [autoDemoTrigger, setAutoDemoTrigger] = useState<number>(0);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [isImportOpen, setIsImportOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetch('/api/workspace')
      .then((r) => r.json())
      .then((data) => {
        if (!active || !Array.isArray(data?.customScenarios) || data.customScenarios.length === 0) {
          return;
        }
        const saved = data.customScenarios as MatchScenario[];
        setScenarios((prev) => {
          const existingIds = new Set(prev.map((s) => s.id));
          const uniqueSaved = saved.filter((s) => s && s.id && !existingIds.has(s.id));
          return [...uniqueSaved, ...prev];
        });
      })
      .catch(() => {
        // Offline / local fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleNavigateLanding = (sectionId?: string) => {
    setActiveView('landing');
    if (sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLaunchWarRoom = (scenarioId?: string) => {
    if (scenarioId) {
      setActiveScenarioId(scenarioId);
    }
    setActiveView('warroom');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRunOneClickDemo = (scenarioId?: string) => {
    setActiveScenarioId(scenarioId || scenarios[0].id);
    setActiveView('warroom');
    setAutoDemoTrigger((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImportScenario = (imported: MatchScenario) => {
    setScenarios((prev) => [imported, ...prev]);
    setActiveScenarioId(imported.id);
    setActiveView('warroom');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070A0F] text-slate-950 dark:text-slate-100 transition-colors">
      <Navbar
        activeView={activeView}
        onNavigateLanding={handleNavigateLanding}
        onLaunchWarRoom={() => handleLaunchWarRoom()}
      />

      {activeView === 'landing' ? (
        <HeroLanding
          scenarios={scenarios}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenImport={() => setIsImportOpen(true)}
          onLaunchWarRoom={handleLaunchWarRoom}
          onRunOneClickDemo={handleRunOneClickDemo}
        />
      ) : (
        <WarRoom
          scenarios={scenarios}
          activeScenarioId={activeScenarioId}
          autoDemoTrigger={autoDemoTrigger}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenImport={() => setIsImportOpen(true)}
          onSelectScenario={setActiveScenarioId}
          onBackToLanding={() => handleNavigateLanding()}
        />
      )}

      <ImportMatchModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImportSuccess={handleImportScenario}
      />
    </div>
  );
}
