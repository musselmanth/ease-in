import { useEffect, useState } from 'preact/hooks';
import { useApp } from './store';
import { Icon } from './ui/brand';
import { Toast } from './ui/celebrate';
import { CalendarScreen } from './ui/calendar';
import { ProgressScreen } from './ui/progress';
import { RoutineScreen } from './ui/routine';
import { SettingsScreen } from './ui/settings';
import { SetupScreen } from './ui/setup';
import { SummaryScreen } from './ui/summary';
import { TimerScreen } from './ui/timer';
import { TodayScreen } from './ui/today';
import { WelcomeScreen } from './ui/welcome';
import { WorkoutScreen } from './ui/workout';

const TABS = [
  { route: '', label: 'Today', icon: 'today' },
  { route: 'calendar', label: 'Calendar', icon: 'calendar' },
  { route: 'progress', label: 'Progress', icon: 'progress' },
  { route: 'settings', label: 'Settings', icon: 'settings' },
] as const;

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

  if (!state.profile)
    return route === 'setup' ? (
      <SetupScreen />
    ) : (
      <WelcomeScreen onStart={() => (location.hash = '#/setup')} />
    );
  if (route === 'workout' && session) return <WorkoutScreen session={session} />;

  if (route === 'timer' && timer) return <TimerScreen timer={timer} />;
  if (route === 'routine') return <RoutineScreen />;
  if (route === 'summary') return <SummaryScreen />;

  const [first, detail] = route.split('/');
  const current = TABS.some((tab) => tab.route === first) ? first! : '';
  return (
    <>
      <main key={current} class="arrive">
        {!saved && (
          <p class="notice" role="alert">
            Your browser isn't letting the app save. Turn off private browsing, or progress will be lost when
            you close it.
          </p>
        )}
        {current === 'calendar' && <CalendarScreen key={detail} day={detail} />}
        {current === 'progress' && <ProgressScreen />}
        {current === 'settings' && <SettingsScreen />}
        {current === '' && <TodayScreen />}
      </main>
      <Toast />
      <nav class="tabs" aria-label="Main">
        {TABS.map((tab) => (
          <a
            key={tab.route}
            href={`#/${tab.route}`}
            aria-current={tab.route === current ? 'page' : undefined}
          >
            <Icon name={tab.icon} />
            {tab.label}
          </a>
        ))}
      </nav>
    </>
  );
}
