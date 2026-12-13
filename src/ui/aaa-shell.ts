/** Presentation-only adapter. The existing report DOM remains the single
 * source of mission text, including for assistive technology and pagination. */
export function syncAaaShell(layout: HTMLElement, screen: string, reader: boolean): void {
  const active = !reader && (['title', 'game-bridge', 'game-nav'].includes(screen) || screen.startsWith('game-enc-'));
  layout.classList.toggle('aaa-shell', active);
  layout.classList.toggle('aaa-title', active && screen === 'title');
}
