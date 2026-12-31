import { useEffect, useState } from 'preact/hooks';
import { useApp } from './store';
import { CalendarScreen } from './ui/calendar';
import { ProgressScreen } from './ui/progress';
import { SettingsScreen } from './ui/settings';
import { SetupScreen } from './ui/setup';
import { SummaryScreen } from './ui/summary';
import { TimerScreen } from './ui/timer';
import { TodayScreen } from './ui/today';
import { WorkoutScreen } from './ui/workout';

const TABS = [
  { route: '', label: 'Today' },
  { route: 'calendar', label: 'Calendar' },
  { route: 'progress', label: 'Progress' },
  { route: 'settings', label: 'Settings' },
];

function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, '');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function App() {
  const { state, session, timer, saved } = useApp();
  const route = useRoute();

  if (!state.profile) return <SetupScreen />;
  if (route === 'workout' && session) return <WorkoutScreen session={session} />;

  if (route === 'timer' && timer) return <TimerScreen timer={timer} />;
  if (route === 'summary') return <SummaryScreen />;

  const current = TABS.some((tab) => tab.route === route) ? route : '';
  return (
    <>
      <main>
        {!saved && (
          <p class="notice" role="alert">
            Your browser isn't letting the app save. Turn off private browsing, or progress will be lost when
            you close it.
          </p>
        )}
        {current === 'calendar' && <CalendarScreen />}
        {current === 'progress' && <ProgressScreen />}
        {current === 'settings' && <SettingsScreen />}
        {current === '' && <TodayScreen />}
      </main>
      <nav class="tabs" aria-label="Main">
        {TABS.map((tab) => (
          <a
            key={tab.route}
            href={`#/${tab.route}`}
            aria-current={tab.route === current ? 'page' : undefined}
          >
            {tab.label}
          </a>
        ))}
      </nav>
    </>
  );
}
