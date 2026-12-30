import { useEffect, useState } from 'preact/hooks';

type Status = 'checking' | 'ok' | 'down';
const LABEL: Record<Status, string> = {
  checking: 'Checking the server',
  ok: 'Server and database are working',
  down: "Can't reach the server",
};

/** Placeholder until milestone 1 replaces it with the Today screen. */
export function App() {
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    fetch('/api/health')
      .then((response) => setStatus(response.ok ? 'ok' : 'down'))
      .catch(() => setStatus('down'));
  }, []);

  return (
    <main>
      <h1>Ease In</h1>
      <p>The foundation is up. Your plan arrives in the next milestone.</p>
      <p class={`status ${status}`} role="status">
        {LABEL[status]}
      </p>
    </main>
  );
}
