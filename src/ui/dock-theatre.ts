/** Independent trading station; all actions remain in the shared menu controller. */
export function createDockTheatre():HTMLElement {
 const root=document.createElement('div');root.id='layout';root.className='dock-theatre';
 root.innerHTML=`
 <header class="dock-header"><b>WAYFARER</b><span>SUPPLY &amp; REPAIR BERTH</span></header>
 <div class="dock-visual" aria-hidden="true"><img class="dock-art" alt=""></div>
 <main id="main" class="dock-brief" tabindex="-1">
 <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span><div id="screen-body"></div>
 <section class="dock-selection"><h2 class="dock-selection-title"></h2><p class="dock-selection-text"></p><p class="dock-detail-note">Read selection for full details; Read mission / status for trading terms.</p></section>
 </main>
 <section id="panel" class="dock-orders" aria-labelledby="menu-title"><h2 id="menu-title"></h2><div id="hint" hidden></div><div id="menu" role="group" aria-labelledby="menu-title"></div></section>
 <footer class="dock-footer"><div id="scanbar"></div><div id="status" hidden></div></footer>`;
 return root;
}
