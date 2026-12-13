/** Engineering station: the shared controller remains the only source of actions. */
export function createEngineeringTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'engineering-theatre';
  root.innerHTML = `
    <header class="engineering-masthead"><b>WAYFARER</b><span>ENGINEERING / SYSTEMS</span><span>DAMAGE CONTROL</span></header>
    <div class="engineering-visual" aria-hidden="true"></div>
    <main id="main" class="engineering-brief" tabindex="-1">
      <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span>
      <div id="screen-body"></div>
    </main>
    <section id="panel" class="engineering-orders" aria-labelledby="menu-title">
      <h2 id="menu-title"></h2><div id="hint" hidden></div>
      <div id="menu" role="group" aria-labelledby="menu-title"></div>
      <footer class="engineering-footer"><div id="scanbar" class="scanbar"></div><div id="status" hidden></div></footer>
    </section>`;
  return root;
}
