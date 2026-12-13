/** Tactical encounter: the existing controller and replay host own all game state. */
export function createCombatTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'combat-theatre';
  root.innerHTML = `
    <header class="combat-masthead"><b>WAYFARER</b><span>TACTICAL ENCOUNTER</span><span>CONDITION RED</span></header>
    <div class="combat-visual" aria-hidden="true"></div>
    <main id="main" class="combat-brief" tabindex="-1">
      <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span><div id="screen-body"></div>
    </main>
    <section id="panel" class="combat-orders" aria-labelledby="menu-title">
      <p class="combat-essentials"></p><h2 id="menu-title"></h2><div id="hint" hidden></div><div id="menu" role="group" aria-labelledby="menu-title"></div>
      <footer class="combat-footer"><div id="scanbar" class="scanbar"></div><div id="status" hidden></div></footer>
    </section>`;
  return root;
}
