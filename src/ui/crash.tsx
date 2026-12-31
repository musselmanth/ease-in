import { Component, type ComponentChildren } from 'preact';
import { allSaved, backup } from '../store';

const RELOADED = 'ease-in-reloaded';

/** Set when the page reloads itself, so a problem that a reload can't fix doesn't loop. */
function reloadOnce(): boolean {
  if (!allSaved()) return false;
  try {
    if (sessionStorage.getItem(RELOADED)) return false;
    sessionStorage.setItem(RELOADED, '1');
  } catch {
    return false;
  }
  location.reload();
  return true;
}

/** Shown instead of a blank page if something breaks. Everything logged is already saved by then. */
export class SafetyNet extends Component<{ children: ComponentChildren }, { broken: boolean }> {
  override state = { broken: false };

  override componentDidCatch(error: unknown) {
    console.error(error);
    // Right after an update, an open page can ask for a file that's gone. A reload gets the new version.
    if (/import|module|fetch/i.test(String(error)) && reloadOnce()) return;
    this.setState({ broken: true });
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main class="join">
        <h1>Something went wrong</h1>
        <p>
          {allSaved()
            ? 'Your plan and workouts are safe. Starting the app again usually fixes it.'
            : "Your latest workout isn't saved yet. Download a copy first, then start the app again."}
        </p>
        <div class="actions stack">
          <button
            class="button"
            onClick={() => {
              history.replaceState(null, '', '/');
              location.reload();
            }}
          >
            Start again
          </button>
          <button
            class="button quiet"
            onClick={() => {
              const link = document.createElement('a');
              link.href = URL.createObjectURL(new Blob([backup()], { type: 'application/json' }));
              link.download = 'ease-in-copy.json';
              link.click();
            }}
          >
            Download a copy of my workouts
          </button>
        </div>
      </main>
    );
  }
}
