/** Crew quarters: the shared controller remains the only source of actions. */
export function createCrewTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'crew-theatre';
  root.innerHTML = `
    <header class="crew-masthead"><b>WAYFARER</b><span>PERSONNEL / CREW QUARTERS</span><span>OFF DUTY</span></header>
    <div class="crew-visual" aria-hidden="true"></div>
    <main id="main" class="crew-brief" tabindex="-1">
      <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span>
      <div id="screen-body"></div>
    </main>
    <section id="panel" class="crew-orders" aria-labelledby="menu-title">
      <h2 id="menu-title"></h2><div id="hint" hidden></div>
      <div id="menu" role="group" aria-labelledby="menu-title"></div>
      <footer class="crew-footer"><div id="scanbar" class="scanbar"></div><div id="status" hidden></div></footer>
    </section>`;
  return root;
}
