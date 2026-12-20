/**
 * CONTENT02 side stories (DS08-2): the Stories list (Crew > Stories), one story's scene with
 * its choices, Later and Decline, and the journal, crew and debrief summaries.
 */
import { type MenuNode, action } from '../../access/menu';
import { CREW_DEFS } from '../../content/crew';
import { DEBRIEF, QUEST_OF, STORIES, TRUST_WORDS, pairKey } from '../../content/stories';
import { availableStories, currentScene, storyChoiceProblem, storyProblem } from '../../engine/stories';
import type { GameState } from '../../engine/types';
import type { App, ScreenView } from '../app';
import { esc, paras } from '../html';
import { img, statusBar } from '../views';
import { act, getSession, setView } from './game';
import { debriefQuote } from '../narrativeView';

const nameOf = (s: GameState, id: string) => s.crew.find((c) => c.id === id)?.name ?? CREW_DEFS[id]?.name ?? id;
const who = (s: GameState, id: string) => STORIES[id].crewIds.map((c) => nameOf(s, c).split(' ')[0]).join(' and ');

/** Short label for the bridge notice: the first story ready now, or null. */
export function storyNotice(s: GameState): { id: string; label: string; text: string } | null {
  const ready = availableStories(s);
  if (!ready.length) return null;
  const id = ready[0];
  const more = ready.length - 1;
  return {
    id,
    label: `Side story: ${STORIES[id].title}`,
    text: `Optional, with ${who(s, id)}. Opening it costs nothing; you can choose Later.${more ? ` ${more} more in Crew, Stories.` : ''}`,
  };
}

export function openStory(app: App, id: string): void {
  app.ui.storyId = id;
  app.ui.storyResult = false;
  setView(app, 'story');
}

function statusWord(st: string): string {
  return st === 'active' ? 'in progress' : st === 'completed' ? 'finished' : st === 'declined' ? 'declined' : 'ended when a crew member was lost';
}

/** Every story started, finished, declined or interrupted, with the choices made. */
export function storyHistory(s: GameState): string {
  const ids = Object.keys(s.stories);
  if (!ids.length) return '<p>No side stories yet.</p>';
  return `<ul>${ids
    .map((id) => {
      const p = s.stories[id];
      const picks = p.picks.map((k) => esc(k.label)).join('; then ');
      return `<li><strong>${esc(STORIES[id].title)}</strong> (${esc(who(s, id))}): ${statusWord(p.status)}.${picks ? ` Chose: ${picks}.` : ''}</li>`;
    })
    .join('')}</ul>`;
}

/** Trust between crew who have been aboard together (non-neutral pairs, or one crew member's). */
export function relationships(s: GameState, crewId?: string): string {
  const rows: string[] = [];
  for (const [k, v] of Object.entries(s.trust)) {
    const [a, b] = k.split('__');
    if (crewId && a !== crewId && b !== crewId) continue;
    if (!crewId && v === 0) continue;
    const lost = [a, b].filter((id) => s.crew.find((c) => c.id === id)?.status === 'dead');
    rows.push(`<li>${esc(nameOf(s, a))} and ${esc(nameOf(s, b))}: ${TRUST_WORDS[v]} (${v > 0 ? '+' : ''}${v})${lost.length ? ` — ${lost.map((id) => esc(nameOf(s, id))).join(' and ')} lost` : ''}</li>`);
  }
  if (!rows.length) return crewId ? '' : '<p>Every pair is neutral (0). Pair stories change trust.</p>';
  return `<ul>${rows.join('')}</ul>`;
}

export const TRUST_NOTE = 'Trust runs from −2 to +2. At +2, two crew who both help win a fight each gain +1 morale (once per sector). Low trust changes how they talk, never what you can order.';

export function storiesScreen(app: App): ScreenView {
  const s = getSession()!.state;
  const ready = availableStories(s);
  const menu: MenuNode[] = ready.map((id) =>
    action(`st-${id}`, `${STORIES[id].title} (${who(s, id)})`, () => openStory(app, id), {
      description: `${STORIES[id].kind === 'quest' ? 'Personal story' : 'Two crew'}${s.stories[id]?.status === 'active' ? ', in progress' : ''}. Opening it costs nothing.`,
    }),
  );
  menu.push(action('back-crew', 'Back to crew', () => setView(app, 'crew')));
  return {
    id: 'game-stories',
    title: 'Stories',
    status: statusBar(s),
    backdrop: 'plain',
    body: `
      <p>Side stories are optional. They happen at a quiet stop on the bridge, cost no jump and never interrupt an event or fight. Personal stories begin in the second sector of the full campaign, once a crew member reaches level 2.</p>
      <h2 class="h-small">Ready now (${ready.length})</h2>
      ${ready.length ? `<ul>${ready.map((id) => `<li>${esc(STORIES[id].title)} — ${esc(who(s, id))}</li>`).join('')}</ul>` : `<p>${esc(storyProblem(s, 'quest_mara') === 'Side stories wait for a quiet moment on the bridge.' ? 'Side stories wait for a quiet moment on the bridge.' : 'None right now. New ones come with time aboard together.')}</p>`}
      <h2 class="h-small">Your stories</h2>
      ${storyHistory(s)}
      <h2 class="h-small">Relationships</h2>
      ${relationships(s)}
      <p class="note">${TRUST_NOTE}</p>`,
    menu,
  };
}

export function storyScreen(app: App): ScreenView {
  const s = getSession()!.state;
  const id = app.ui.storyId as string;
  const def = STORIES[id];
  const prog = s.stories[id];
  const showResult = !!app.ui.storyResult && !!prog?.result;
  const lead = s.crew.find((c) => c.id === def.crewIds[0]);
  const menu: MenuNode[] = [];
  let text: string;
  if (showResult) {
    text = '';
    const more = prog.status === 'active';
    menu.push(action('story-continue', 'Continue', () => {
      app.ui.storyResult = false;
      if (more) setView(app, 'story');
      else setView(app, 'main');
    }, { description: more ? 'The story continues. You can still choose Later.' : 'Back to the bridge.' }));
  } else {
    const blocked = storyProblem(s, id);
    const scene = currentScene(s, id);
    text = scene.text;
    if (!blocked) {
      for (const ch of scene.choices) {
        const p = storyChoiceProblem(s, id, ch.id);
        menu.push(action(`sc-${ch.id}`, ch.label, () => {
          app.ui.storyResult = true;
          if (!act(app, { type: 'STORY_CHOOSE', storyId: id, choiceId: ch.id })) app.ui.storyResult = false;
        }, {
          enabled: !p,
          disabledReason: p ?? undefined,
          description: ch.preview,
          confirm: ch.confirm ? { title: `${ch.label}?`, body: ch.preview, confirmLabel: 'Confirm' } : undefined,
        }));
      }
    }
    menu.push(action('story-later', 'Later', () => setView(app, 'main'), { description: 'Nothing changes. It waits in Crew, Stories.' }));
    if (!blocked) {
      menu.push(action('story-decline', 'Decline this story', () => {
        if (act(app, { type: 'STORY_DECLINE', storyId: id })) setView(app, 'main');
      }, {
        description: 'Permanent, no effects. It will not come up again.',
        confirm: { title: `Decline "${def.title}"?`, body: def.kind === 'pair' && !def.prerequisite ? 'It will not come up again, and neither will its follow-up. Nothing else changes.' : 'It will not come up again. Nothing else changes.', confirmLabel: 'Decline' },
      }));
    }
    if (blocked) text += `\n\n(${blocked})`;
  }
  const pair = def.kind === 'pair' ? `<p class="note">Trust between ${esc(nameOf(s, def.crewIds[0]))} and ${esc(nameOf(s, def.crewIds[1]))}: ${TRUST_WORDS[s.trust[pairKey(def.crewIds[0], def.crewIds[1])] ?? 0]}.</p>` : '';
  return {
    id: `game-story-${id}-${prog?.sceneId ?? def.start}-${showResult ? 'result' : 'open'}`,
    title: def.title,
    menuTitle: showResult ? 'Story outcome' : 'Choose a response',
    status: statusBar(s),
    backdrop: 'deep_space',
    body: `<div class="encounter-view">
      <div class="dialogue">${lead ? img(lead.portrait, lead.name, 'portrait') : ''}<div class="dialogue-text"><p class="speaker">${esc(def.kind === 'quest' ? `${nameOf(s, def.crewIds[0])}: personal story` : `${who(s, id)}`)}</p>${text ? paras(text) : ''}</div></div>
      ${showResult ? `<div class="result" role="status"><h2 class="h-small">Result</h2>${paras(prog.result!)}${prog.status === 'completed' ? '<p>Story complete. It is recorded in the journal.</p>' : ''}</div>` : '<p class="note">Side story: optional. Costs are shown on each choice. Later keeps your place.</p>'}
      ${pair}</div>`,
    intro: showResult ? `Result. ${prog.result}` : `${def.title}. ${text}`,
    menu,
    focus: showResult ? 'story-continue' : undefined,
  };
}

/** CONTENT02 rule 8: actual fate, quest status and closing flavour (only after a success). */
export function crewFates(s: GameState): string {
  const won = s.result?.outcome === 'victory';
  return s.crew
    .map((c) => {
      const quest = QUEST_OF[c.id] ? s.stories[QUEST_OF[c.id]] : undefined;
      const qline = quest ? ` Personal story "${esc(STORIES[QUEST_OF[c.id]].title)}": ${statusWord(quest.status)}.` : '';
      const d = DEBRIEF[c.id];
      let fate: string;
      if (c.status === 'dead') fate = `<strong>lost</strong>. ${esc(d?.died ?? 'Remembered.')}`;
      else if (c.status === 'down') fate = `incapacitated at the end${won ? ', carried home' : ''}.`;
      else fate = `alive, level ${c.level}.`;
      const flavour = c.status !== 'dead' && won && d ? ` ${esc(quest?.status === 'completed' ? d.survivedQuestCompleted : d.survivedQuestIncomplete)}` : '';
      const quote = debriefQuote(s, c.id);
      return `<li>${esc(c.name)} (${esc(c.role)}): ${fate}${qline}${flavour}${quote ? ` <q class="voice-line">${esc(quote)}</q>` : ''}</li>`;
    })
    .join('');
}
