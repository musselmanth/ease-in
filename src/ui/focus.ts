/**
 * When a tap replaces the button that was tapped, focus would fall back to the top of the page and a
 * screen reader would go quiet. This moves it to the question or heading that took over instead.
 */
export function followFocus() {
  document.addEventListener('click', (event) => {
    const control = (event.target as Element).closest?.('button, a');
    if (!control) return;
    let tries = 0;
    const look = () => {
      const lost = !document.activeElement || document.activeElement === document.body;
      if (control.isConnected || !lost) {
        // Give a screen that is still loading, or a sheet that is still closing, a moment.
        if (++tries < 10) setTimeout(look, 50);
        return;
      }
      const next =
        document.querySelector<HTMLElement>('.feel legend') ?? document.querySelector<HTMLElement>('h1');
      if (next) {
        next.tabIndex = -1;
        next.focus({ preventScroll: true });
      } else if (++tries < 10) setTimeout(look, 50);
    };
    requestAnimationFrame(look);
  });
}
