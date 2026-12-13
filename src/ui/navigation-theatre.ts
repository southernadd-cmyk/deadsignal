/** Astrogation screen. The shared controller owns every selectable route. */
export function createNavigationTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'navigation-theatre';
  root.innerHTML = `
    <header class="navigation-masthead"><b>WAYFARER</b><span>ASTROGATION / SECTOR CHART</span><span>FLIGHT CONTROL</span></header>
    <div class="navigation-visual" aria-hidden="true"></div>
    <main id="main" class="navigation-brief" tabindex="-1">
      <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span>
      <div id="screen-body"></div>
    </main>
    <section id="panel" class="navigation-orders" aria-labelledby="menu-title">
      <h2 id="menu-title"></h2><div id="hint" hidden></div>
      <div id="menu" role="group" aria-labelledby="menu-title"></div>
      <footer class="navigation-footer"><div id="scanbar" class="scanbar"></div><div id="status" hidden></div></footer>
    </section>`;
  return root;
}
