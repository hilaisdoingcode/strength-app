import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { StoreProvider, useStore } from './store';
import { useWakeLock } from './hooks';
import { Home } from './screens/Home';
import { History, openDiaryOn } from './screens/History';
import { Settings, openSettingsOn } from './screens/Settings';
import { Body } from './screens/Body';
import { Progress } from './screens/Progress';
import { TabIcon } from './components/TabIcon';
import { Onboarding } from './screens/Onboarding';
import { WorkoutScreen } from './screens/WorkoutScreen';
import { ExerciseScreen } from './screens/ExerciseScreen';
import { SessionView } from './screens/SessionView';
import { applyTheme } from './logic/theme';

type Tab = 'home' | 'history' | 'progress' | 'body' | 'settings';
type View = { tab: Tab; session?: { id: string; fresh: boolean } };

function Shell() {
  const { data } = useStore();
  const [view, setView] = useState<View>({ tab: 'home' });
  useWakeLock(!!data.active);
  useEffect(() => applyTheme(data.meta.theme), [data.meta.theme]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  if (!data.meta.onboarded) return <Onboarding />;

  if (data.active) {
    return data.active.openSlot ? (
      <ExerciseScreen key={data.active.openSlot} />
    ) : (
      <WorkoutScreen onFinished={(id) => setView({ tab: 'home', session: { id, fresh: true } })} />
    );
  }

  if (view.session) {
    return <SessionView sessionId={view.session.id} fresh={view.session.fresh} onClose={() => setView({ tab: view.session!.fresh ? 'home' : 'history' })} />;
  }

  return (
    <>
      {view.tab === 'home' && <Home onGoSettings={() => setView({ tab: 'settings' })} onGoDiary={() => { openDiaryOn(); setView({ tab: 'history' }); }} onGoGoals={() => { openSettingsOn('goals'); setView({ tab: 'settings' }); }} />}
      {view.tab === 'body' && <Body />}
      {view.tab === 'progress' && <Progress />}
      {view.tab === 'history' && <History onOpen={(id) => setView({ tab: 'history', session: { id, fresh: false } })} />}
      {view.tab === 'settings' && <Settings />}
      <nav className="tabbar">
        {(
          [
            ['home', 'בית'],
            ['history', 'יומן'],
            ['progress', 'התקדמות'],
            ['body', 'גוף'],
            ['settings', 'הגדרות'],
          ] as const
        ).map(([tab, label]) => (
          <button key={tab} className={view.tab === tab ? 'on' : ''} onClick={() => setView({ tab })}>
            <span className="tab-icon"><TabIcon name={tab} /></span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

export default function App() {
  useEffect(() => {
    registerSW({ immediate: true });
  }, []);
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
