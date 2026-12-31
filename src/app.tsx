import { lazy, Suspense } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { useApp } from './store';
import { Icon } from './ui/brand';
import { SafetyNet } from './ui/crash';
import { Toast } from './ui/celebrate';
import { TodayScreen } from './ui/today';
import { WelcomeScreen } from './ui/welcome';

// Loaded when first opened. The service worker keeps them, so they also work offline.
const workout = () => import('./ui/workout');
const WorkoutScreen = lazy(() => workout().then((m) => ({ default: m.WorkoutScreen })));
const library = () => import('./ui/library');
const WorkoutsScreen = lazy(() => library().then((m) => ({ default: m.WorkoutsScreen })));
const ExercisesScreen = lazy(() => library().then((m) => ({ default: m.ExercisesScreen })));
const BuildScreen = lazy(() => library().then((m) => ({ default: m.BuildScreen })));
const CalendarScreen = lazy(() => import('./ui/calendar').then((m) => ({ default: m.CalendarScreen })));
const ProgressScreen = lazy(() => import('./ui/progress').then((m) => ({ default: m.ProgressScreen })));
const RoutineScreen = lazy(() => import('./ui/routine').then((m) => ({ default: m.RoutineScreen })));
const SetupScreen = lazy(() => import('./ui/setup').then((m) => ({ default: m.SetupScreen })));
const SummaryScreen = lazy(() => import('./ui/summary').then((m) => ({ default: m.SummaryScreen })));
const TimerScreen = lazy(() => import('./ui/timer').then((m) => ({ default: m.TimerScreen })));
const JoinScreen = lazy(() => import('./ui/account').then((m) => ({ default: m.JoinScreen })));
const Tour = lazy(() => import('./ui/tour'));
const SettingsScreen = lazy(() => import('./ui/settings').then((m) => ({ default: m.SettingsScreen })));

const TABS = [
  { route: '', label: 'Today', icon: 'today' },
  { route: 'calendar', label: 'Calendar', icon: 'calendar' },
  // The route keeps its first name, so older links still work.
  { route: 'workouts', label: 'Library', icon: 'library' },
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

export const App = () => (
  <SafetyNet>
    <Suspense fallback={null}>
      <Screens />
    </Suspense>
  </SafetyNet>
);

function Screens() {
  const { state, session, timer, saved, tour } = useApp();
  const route = useRoute();
  // Most people open the app to work out, so have that ready before they tap Start.
  useEffect(() => void setTimeout(workout, 1000), []);

  const warning = !saved && (
    <p class="notice unsaved" role="alert">
      Your phone isn't letting the app save. It may be full, or in private browsing. Fix that before you close
      the app, or you could lose your latest workout.
    </p>
  );

  if (route.startsWith('join/')) return <JoinScreen link={route.slice(5)} />;
  if (!state.profile)
    return route === 'setup' ? (
      <SetupScreen />
    ) : (
      <WelcomeScreen onStart={() => (location.hash = '#/setup')} />
    );
  if (route === 'workout' && session)
    return (
      <>
        {warning}
        <WorkoutScreen session={session} />
      </>
    );

  if (route === 'timer' && timer) return <TimerScreen timer={timer} />;
  if (route === 'exercises') return <ExercisesScreen />;
  if (route.startsWith('build')) return <BuildScreen key={route} id={route.split('/')[1]} />;
  if (route.split('/')[0] === 'routine') {
    const [, workout, day, from] = route.split('/');
    return (
      <>
        <RoutineScreen key={route} opened={workout} day={day} from={from} />
        <Toast />
      </>
    );
  }
  if (route === 'summary')
    return (
      <>
        {warning}
        <SummaryScreen />
        <Toast />
      </>
    );

  const [first, detail] = route.split('/');
  const current = TABS.some((tab) => tab.route === first) ? first! : '';
  return (
    <>
      <main key={current} class="arrive">
        {warning}
        <Suspense fallback={null}>
          {current === 'calendar' && <CalendarScreen key={detail} day={detail} />}
          {current === 'workouts' && <WorkoutsScreen />}
          {current === 'progress' && <ProgressScreen />}
          {current === 'settings' && (
            <SettingsScreen key={detail} open={detail as 'reminders' | 'saved' | 'week' | undefined} />
          )}
          {current === '' && <TodayScreen key={first} />}
        </Suspense>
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
      {tour !== null && (
        <Suspense fallback={null}>
          <Tour />
        </Suspense>
      )}
    </>
  );
}
