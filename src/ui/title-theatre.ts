/** Title sequence: independent game menu, sharing only controller slots and canvas. */
export function createTitleTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'title-theatre';
  root.innerHTML = `
    <header class="title-masthead"><span>SCP FOUNDATION / EXTRASOLAR ACTIVITIES DIVISION</span><span>AD ASTRA PER ASPERA · 2187</span></header>
    <div class="title-visual" aria-hidden="true"><div class="title-vignette"></div><div class="title-caption">WAYFARER <span>· EXTRASOLAR EXPEDITION</span></div></div>
    <main id="main" class="title-story" tabindex="-1"><h1 id="screen-title" class="sr-only"></h1><span id="reader-page-count" hidden></span><div id="screen-body"></div></main>
    <section id="panel" class="title-navigation" aria-labelledby="menu-title"><h2 id="menu-title" class="sr-only"></h2><div id="hint" hidden></div><div id="menu" role="group" aria-labelledby="menu-title"></div>
    <footer class="title-footer"><div id="scanbar" class="scanbar"></div><div id="status" hidden></div></footer></section>`;
  return root;
}
