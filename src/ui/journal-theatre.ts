/** Captain's log: the shared controller remains the only source of actions. */
export function createJournalTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'journal-theatre';
  root.innerHTML = `
    <header class="journal-masthead"><b>WAYFARER</b><span>EXPEDITION RECORD</span><span>PERSONAL LOG</span></header>
    <div class="journal-visual" aria-hidden="true"></div>
    <main id="main" class="journal-brief" tabindex="-1">
      <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span>
      <div id="screen-body"></div>
    </main>
    <section id="panel" class="journal-orders" aria-labelledby="menu-title">
      <h2 id="menu-title"></h2><div id="hint" hidden></div>
      <div id="menu" role="group" aria-labelledby="menu-title"></div>
      <footer class="journal-footer"><div id="scanbar" class="scanbar"></div><div id="status" hidden></div></footer>
    </section>`;
  return root;
}
