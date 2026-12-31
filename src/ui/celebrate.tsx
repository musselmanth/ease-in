import { useEffect, useState } from 'preact/hooks';
import type { Badge } from '../plan/rewards';
import { clearToast, useApp } from '../store';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLORS = ['#f5b82e', '#ffffff', '#63c4aa', '#f27d64'];

/** A quick burst of little bars from the brand mark. Purely decoration, and it never blocks a tap. */
export function Burst({ count = 26 }: { count?: number }) {
  const [bits] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const far = 90 + Math.random() * 130;
      return {
        '--x': `${Math.cos(angle) * far}px`,
        '--y': `${Math.sin(angle) * far - 60}px`,
        '--spin': `${Math.round(Math.random() * 720 - 360)}deg`,
        '--wait': `${Math.random() * 0.08}s`,
        height: `${10 + Math.random() * 14}px`,
        background: COLORS[i % COLORS.length],
      };
    }),
  );
  if (calm()) return null;
  return (
    <span class="burst" aria-hidden="true">
      {bits.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </span>
  );
}

/** A number that counts up to its value. */
export function CountUp({ to }: { to: number }) {
  const [value, setValue] = useState(calm() ? to : 0);
  useEffect(() => {
    if (calm()) return setValue(to);
    const start = performance.now();
    let request = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / 900);
      setValue(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [to]);
  return (
    <>
      <span aria-hidden="true">{value.toLocaleString('en-US')}</span>
      <span class="hidden">{to.toLocaleString('en-US')}</span>
    </>
  );
}

/** A badge, drawn as a weight plate. */
export function Plate({ badge, earned = true }: { badge: Pick<Badge, 'group' | 'mark'>; earned?: boolean }) {
  return (
    <svg
      class={`plate-badge for-${badge.group} ${earned ? '' : 'locked'}`}
      viewBox="0 0 80 80"
      aria-hidden="true"
    >
      <circle class="rim" cx="40" cy="40" r="38" />
      <circle class="groove" cx="40" cy="40" r="30" />
      <path class="slots" d="M40 5v7M40 68v7M5 40h7M68 40h7" />
      <text x="40" y="41" class={badge.mark.length > 3 ? 'long' : ''}>
        {badge.mark}
      </text>
    </svg>
  );
}

/** A short message above the tabs, for good news and quick confirmations. */
export function Toast() {
  const { toast } = useApp();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, toast.undo ? 8000 : toast.badge ? 5000 : 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  if (toast.undo)
    return (
      <div key={toast.id} class="toast" role="status">
        <b>{toast.title}</b>
        <button class="text" onClick={toast.undo}>
          Undo
        </button>
      </div>
    );
  return (
    <button key={toast.id} class="toast" onClick={clearToast} aria-live="polite">
      {toast.party && <Burst count={18} />}
      {toast.badge && <Plate badge={toast.badge} />}
      <span>
        <b>{toast.title}</b>
        {toast.text && <small>{toast.text}</small>}
      </span>
    </button>
  );
}
