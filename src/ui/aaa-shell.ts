/** Desktop presentation only. Existing action DOM and semantic report remain authoritative. */
export function syncAaaShell(layout: HTMLElement, screen: string, reader: boolean): void {
  const active = !reader && (screen === 'title' || screen === 'game-bridge' || screen === 'game-nav');
  layout.classList.toggle('aaa-shell', active);
  layout.classList.toggle('aaa-title', active && screen === 'title');
  const briefing = layout.querySelector<HTMLElement>('#aaa-briefing')!;
  briefing.hidden = !active || screen === 'title';
  briefing.replaceChildren();
  if (!briefing.hidden) {
    const source = layout.querySelector('#screen-body');
    const objective = source?.querySelector('[aria-label="Objective and location"]');
    if (objective) briefing.append(objective.cloneNode(true));
    else {
      const goal = source?.querySelector('.goal');
      if (goal) briefing.append(goal.cloneNode(true));
    }
    // The authoritative source stays in the full report. Avoid duplicated ids.
    briefing.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  }
}
