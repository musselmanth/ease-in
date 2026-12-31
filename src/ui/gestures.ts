import { useEffect, useRef } from 'preact/hooks';

/** Left and right swipes. The content follows the finger, and small or mostly vertical moves are ignored. */
export function useSwipe<T extends HTMLElement>(onSwipe: (direction: 1 | -1) => void, active = true) {
  const ref = useRef<T>(null);
  const latest = useRef(onSwipe);
  latest.current = onSwipe;
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    let start: { x: number; y: number; id: number } | null = null;
    let sideways = false;
    const reset = (animate: boolean) => {
      el.style.transition = animate ? 'transform 0.2s' : '';
      el.style.transform = '';
      start = null;
      sideways = false;
    };
    const down = (e: PointerEvent) => {
      if (
        e.pointerType === 'mouse' ||
        (e.target as Element).closest('input, select, textarea, .stepper, .turns')
      )
        return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const [dx, dy] = [e.clientX - start.x, e.clientY - start.y];
      if (!sideways) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return void (start = null);
        if (Math.abs(dx) < 12) return;
        sideways = true;
        el.setPointerCapture(e.pointerId);
      }
      el.style.transition = '';
      el.style.transform = `translateX(${dx * 0.6}px)`;
    };
    const up = (e: PointerEvent) => {
      const dx = start && sideways ? e.clientX - start.x : 0;
      const done = Math.abs(dx) > 60;
      reset(!done);
      if (done) latest.current(dx < 0 ? 1 : -1);
    };
    const cancel = () => reset(true);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
    };
  }, [active]);
  return ref;
}

/** Repeats while a button is held, speeding up after a moment. */
export function useHold(action: () => void) {
  const latest = useRef(action);
  latest.current = action;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  return {
    onPointerDown: () => {
      held.current = false;
      let wait = 180;
      const again = () => {
        held.current = true;
        latest.current();
        navigator.vibrate?.(8);
        wait = Math.max(60, wait * 0.9);
        timer.current = setTimeout(again, wait);
      };
      timer.current = setTimeout(again, 420);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: Event) => e.preventDefault(),
    // A tap, or the keyboard. Letting go after holding shouldn't count once more.
    onClick: () => {
      if (!held.current) latest.current();
      held.current = false;
    },
  };
}
