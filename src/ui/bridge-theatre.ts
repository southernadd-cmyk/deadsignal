/** The captain's bridge: independent screen, shared input and presentation host. */
export function createBridgeTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'bridge-theatre';
  root.innerHTML = `
    <header class="bridge-masthead"><b>WAYFARER</b><span>SCP FOUNDATION · EXTRASOLAR ACTIVITIES DIVISION</span><span>COMMAND</span></header>
    <div class="bridge-visual" aria-hidden="true"><div class="bridge-vignette"></div><span class="bridge-caption">WAYFARER / COMMAND DECK</span></div>
    <main id="main" class="bridge-script" tabindex="-1">
      <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span>
      <div id="screen-body"></div>
    </main>
    <section id="panel" class="bridge-orders" aria-labelledby="menu-title">
      <h2 id="menu-title"></h2><div id="hint" hidden></div>
      <div id="menu" role="group" aria-labelledby="menu-title"></div>
      <footer class="bridge-footer"><div id="scanbar" class="scanbar"></div><div id="status" hidden></div></footer>
    </section>`;
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => fitBridgeOverview(root));
    observer.observe(root.querySelector('#screen-body')!);
  }
  return root;
}


/** Fit whole briefing blocks, never a clipped portrait or partial line.
 * The original ScreenView.body is unchanged and powers the paginated reader.
 * Re-evaluate when controls, the viewport or the user's type size changes. */
export function fitBridgeOverview(root: HTMLElement): void {
  const body = root.querySelector<HTMLElement>('#screen-body');
  const overview = body?.querySelector<HTMLElement>('.bridge-view');
  if (!body || !overview || !body.clientHeight) return;
  overview.querySelectorAll('[data-bridge-omitted]').forEach(el => el.removeAttribute('data-bridge-omitted'));
  // On the smallest large-type displays, prioritise the latest transmission
  // and resources; the full objective remains in the mission reader.
  const compact = body.clientWidth <= 420;
  const summaryPriority = compact
    ? ['.where', '.bridge-objective', '.bridge-story', '.bridge-alert-summary', '.bridge-condition']
    : ['.where', '.bridge-story', '.bridge-objective', '.bridge-alert-summary', '.bridge-condition'];
  const candidates = [
    ...overview.querySelectorAll('.alerts, .scan'),
    ...Array.from(overview.querySelectorAll('.dialogue')).reverse(),
    ...summaryPriority
      .flatMap(selector => Array.from(overview.querySelectorAll(selector))),
  ];
  const fits = () => overview.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1;
  for (const block of candidates) {
    if (fits()) break;
    block.setAttribute('data-bridge-omitted', '');
  }
}
