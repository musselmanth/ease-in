import { useState } from 'preact/hooks';
import { localDay } from '../plan/dates';
import { record } from '../store';
import { AboutFields, aboutProblem, emptyDraft, toProfile, WeekFields, weekProblem } from './profile-form';

const HEALTH = [
  'A doctor has told me I have a heart condition or high blood pressure',
  'I get chest pain, or feel faint or dizzy when I exert myself',
  'I have an injury or joint problem that exercise could make worse',
  'I am pregnant, recently had surgery, or was told to limit exercise',
];

export function SetupScreen() {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(emptyDraft);
  const [problem, setProblem] = useState<string | null>(null);
  const [flags, setFlags] = useState<number[]>([]);
  const [cleared, setCleared] = useState(false);

  const go = (to: number, issue: string | null = null) => {
    setProblem(issue);
    if (issue) return;
    setStep(to);
    scrollTo(0, 0);
  };
  const submit = (event: Event) => {
    event.preventDefault();
    if (step === 0) go(1, aboutProblem(draft));
    else if (step === 1) go(2, weekProblem(draft));
    else if (flags.length && !cleared) setProblem('Check the box above once a doctor has said it is OK.');
    else {
      record({ type: 'profile', day: localDay(), profile: toProfile(draft) });
      location.hash = '#/';
    }
  };

  return (
    <main class="setup">
      <form onSubmit={submit} noValidate>
        {step === 0 && (
          <>
            <h1>Know what you're doing before you walk in</h1>
            <p>
              A few questions, then you'll have a plan that starts light and builds with every workout you
              finish.
            </p>
            <AboutFields draft={draft} onChange={setDraft} />
          </>
        )}
        {step === 1 && (
          <>
            <h1>Your week</h1>
            <p>
              Pick what each day is for. You'll lift twice a week for the first four workouts, then on all
              your lifting days. You can change this anytime.
            </p>
            <WeekFields draft={draft} onChange={setDraft} />
          </>
        )}
        {step === 2 && (
          <>
            <h1>A quick health check</h1>
            <p>Check anything that applies. Your answers aren't saved.</p>
            <div class="checks">
              {HEALTH.map((text, i) => (
                <label key={text}>
                  <input
                    type="checkbox"
                    checked={flags.includes(i)}
                    onChange={() =>
                      setFlags(flags.includes(i) ? flags.filter((f) => f !== i) : [...flags, i])
                    }
                  />
                  <span>{text}</span>
                </label>
              ))}
            </div>
            {flags.length > 0 && (
              <div class="notice">
                <p>Talk to a doctor before you start. Show them the exercises if it helps.</p>
                <label class="check">
                  <input type="checkbox" checked={cleared} onChange={() => setCleared(!cleared)} />
                  <span>A doctor has said this kind of exercise is OK for me</span>
                </label>
              </div>
            )}
            <p class="muted">
              This is general fitness guidance, not medical advice. Stop and get help if you have chest pain,
              faintness or trouble breathing.
            </p>
          </>
        )}
        {problem && (
          <p class="problem" role="alert">
            {problem}
          </p>
        )}
        <div class="actions">
          <button class="button">{step === 2 ? 'Make my plan' : 'Continue'}</button>
          {step > 0 && (
            <button type="button" class="button quiet" onClick={() => go(step - 1)}>
              Back
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
