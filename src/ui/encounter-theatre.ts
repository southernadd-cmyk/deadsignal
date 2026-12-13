import type {CinematicDescriptor} from '../engine/cinematic';
/** Independent narrative presentation. Controller IDs are an integration contract,
 * not legacy layout classes. The canvas host is supplied by the shared renderer. */
export interface TheatreScene {
  art: string;
  cinematic?: CinematicDescriptor;
  portrait?: string;
  speaker?: string;
  alerts?: string;
}
export function createEncounterTheatre(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'layout';
  root.className = 'encounter-theatre';
  root.innerHTML = `
    <header class="theatre-masthead">
      <div class="theatre-brand"><b>DEAD SIGNAL</b><small>SCP FOUNDATION · EXTRASOLAR ACTIVITIES DIVISION</small></div>
      <span class="theatre-vessel">WAYFARER</span>
    </header>
    <div class="theatre-visual" aria-hidden="true">
      <img class="theatre-art" alt="">
      <div class="theatre-shade"></div>
      <img class="theatre-person" alt="" hidden>
      <div class="theatre-contact"></div>
    </div>
    <main id="main" class="theatre-script" tabindex="-1">
      <div class="theatre-chapter">ENCOUNTER</div>
      <h1 id="screen-title"></h1><span id="reader-page-count" hidden></span>
      <div id="screen-body" class="theatre-dialogue"></div>
    </main>
    <section class="theatre-orders" aria-labelledby="menu-title">
      <h2 id="menu-title"></h2>
      <div id="hint" class="theatre-hint" hidden></div>
      <div id="menu" role="group" aria-labelledby="menu-title"></div>
    </section>
    <footer class="theatre-footer">
      <div class="theatre-alerts" role="status"></div>
      <div id="scanbar"></div>
      <div id="status" class="theatre-status-source" hidden></div>
    </footer>`;
  return root;
}
