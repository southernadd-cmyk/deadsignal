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
  return root;
}
