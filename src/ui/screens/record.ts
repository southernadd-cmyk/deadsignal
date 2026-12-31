/** The endings and clues record, opened from the title. Reading it never touches a run. */
import { type MenuNode, action } from '../../access/menu';
import { CLUE_IDS, CLUE_NAMES, clueNotes, PREVIEW_ENDINGS, RECORD_ENDINGS, VOYAGE_NAMES, type Voyage } from '../../engine/record';
import type { App, ScreenFn } from '../app';
import { esc, paras } from '../html';
import { creditsScreen, hooks, titleScreen } from './system';

interface Page { title: string; from: string; text: string }

function endingPages(app: App): Page[] {
  const { endings } = app.records.read();
  return [...RECORD_ENDINGS, ...PREVIEW_ENDINGS].filter((e) => endings[e.key] !== undefined)
    .map((e) => ({ title: e.title, from: VOYAGE_NAMES[e.voyage], text: e.text }));
}
function cluePages(app: App): Page[] {
  const { clues } = app.records.read();
  return CLUE_IDS.flatMap((id) => {
    const notes = clueNotes(id, clues);
    return notes.length ? [{ title: CLUE_NAMES[id], from: notes.map((n) => VOYAGE_NAMES[n.voyage]).join(' and '), text: notes.map((n) => n.text).join('\n\n') }] : [];
  });
}

export const recordScreen: ScreenFn = (app) => {
  const saved = hooks.savedRun?.();
  if (saved) app.records.note(saved);
  const { endings, clues } = app.records.read();
  const n = app.records.counts();
  const row = (name: string | null) => (name ? `<li>${esc(name)}</li>` : '<li class="record-unknown">Not found yet</li>');
  const list = (voyage: Voyage) => {
    const all = [...RECORD_ENDINGS, ...PREVIEW_ENDINGS.filter((e) => endings[e.key] !== undefined)].filter((e) => e.voyage === voyage);
    return all.length ? `<section><h2 class="h-small">${VOYAGE_NAMES[voyage]} endings</h2><ul>${all.map((e) => row(endings[e.key] !== undefined ? e.title : null)).join('')}</ul></section>` : '';
  };
  const open = (kind: 'endings' | 'clues') => () => { app.ui.recordPage = 0; app.go(recordPageScreen(kind)); };
  const summary = `Endings found: ${n.endings} of ${n.allEndings}. Clues found: ${n.clues} of ${n.allClues}.`;
  return {
    id: 'record',
    title: 'Endings and clues',
    backdrop: 'plain',
    body: `<p class="record-summary">${summary}</p>
      <div class="record-lists">${list('campaign')}${list('short')}${list('names')}
      <section><h2 class="h-small">Clues</h2><ul>${CLUE_IDS.map((id) => row(clueNotes(id, clues).length ? CLUE_NAMES[id] : null)).join('')}</ul></section></div>
      <p class="note">Kept across all your expeditions.</p>`,
    intro: summary,
    focus: n.endings ? 'record-endings' : n.clues ? 'record-clues' : 'record-back',
    menu: [
      action('record-endings', 'Read endings', open('endings'), { enabled: n.endings > 0, disabledReason: 'No endings found yet.', description: `${n.endings} found.` }),
      action('record-clues', 'Read clues', open('clues'), { enabled: n.clues > 0, disabledReason: 'No clues found yet.', description: `${n.clues} found.` }),
      action('record-credits', 'Credits', () => app.go(creditsScreen)),
      action('record-back', 'Back to title', () => app.go(titleScreen)),
    ],
  };
};

/** One found ending or clue at a time. Next goes round, so nothing needs a way back. */
function recordPageScreen(kind: 'endings' | 'clues'): ScreenFn {
  const one = kind === 'endings' ? 'ending' : 'clue';
  return (app) => {
    const pages = kind === 'endings' ? endingPages(app) : cluePages(app);
    const i = Math.min(Number(app.ui.recordPage ?? 0), pages.length - 1);
    const spoken = (p: Page) => `${p.title}. ${p.text}`;
    const move = (by: number) => () => {
      const next = (i + by + pages.length) % pages.length;
      app.ui.recordPage = next;
      app.render();
      app.announce(spoken(pages[next]));
    };
    const menu: MenuNode[] = [
      ...(pages.length > 1 ? [action('record-next', `Next ${one}`, move(1))] : []),
      ...(pages.length > 2 ? [action('record-previous', `Previous ${one}`, move(-1))] : []),
      action('record-repeat', 'Read aloud again', () => app.announce(spoken(pages[i]))),
      action('record-list', 'Back to the record', () => app.go(recordScreen)),
    ];
    return {
      id: 'record-read',
      title: pages[i].title,
      backdrop: 'plain',
      body: `<p class="note">${kind === 'endings' ? 'Ending' : 'Clue'} ${i + 1} of ${pages.length} found. ${esc(pages[i].from)}.</p>${paras(pages[i].text)}`,
      intro: spoken(pages[i]),
      focus: menu[0].id,
      menu,
    };
  };
}
