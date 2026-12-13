/** Presentation-only adapter. No engine state, input or save mutations. */
export function syncAaaShell(layout: HTMLElement, screen: string, reader: boolean): void {
  const active = !reader && ['title','game-bridge','game-nav'].includes(screen);
  layout.classList.toggle('aaa-shell', active);
  layout.classList.toggle('aaa-title', active && screen === 'title');
  const briefing = layout.querySelector<HTMLElement>('#aaa-briefing')!;
  briefing.hidden = !active || screen === 'title';
  briefing.replaceChildren();
  if (!briefing.hidden) {
    const source = layout.querySelector('#screen-body');
    for (const selector of ['.goal','.where','.scan','.alerts']) {
      const item = source?.querySelector(selector);
      if (item) briefing.append(item.cloneNode(true));
    }
    if (screen === 'game-nav') {
      const table = source?.querySelector('.sys-table');
      if (table) briefing.append(table.cloneNode(true));
    }
    briefing.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  }
}
