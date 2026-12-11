/**
 * Shared action model used by every screen (title, settings, game, dialogs).
 * A screen describes its choices as a tree of MenuNodes; the menu navigator turns
 * the current level into at most MAX_SCAN_GROUP scannable entries (with Back/More),
 * so switch users never face a long flat list.
 */

export interface ConfirmSpec {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
}

export interface ActionItem {
  kind: 'action';
  /** Stable id: focus is restored by id across re-renders. */
  id: string;
  label: string;
  shortLabel?: string;
  /** Cost / consequence preview. Shown under the label and optionally spoken. */
  description?: string;
  enabled: boolean;
  disabledReason?: string;
  danger?: boolean;
  /** If set, activation opens a confirmation dialog (Cancel is first and default). */
  confirm?: ConfirmSpec;
  handler: () => void | Promise<void>;
}

export interface ActionGroup {
  kind: 'group';
  id: string;
  label: string;
  description?: string;
  children: MenuNode[];
}

export type MenuNode = ActionItem | ActionGroup;

export interface SystemEntry {
  kind: 'system';
  id: '__back' | '__more';
  label: string;
  description?: string;
}

export type MenuEntry = ActionItem | ActionGroup | SystemEntry;

export const MAX_SCAN_GROUP = 6;

export function action(
  id: string,
  label: string,
  handler: () => void | Promise<void>,
  opts: Partial<Omit<ActionItem, 'kind' | 'id' | 'label' | 'handler'>> = {},
): ActionItem {
  return { kind: 'action', id, label, handler, enabled: opts.enabled ?? true, ...opts };
}

export function group(id: string, label: string, children: MenuNode[], description?: string): ActionGroup {
  return { kind: 'group', id, label, children, description };
}

/** A group is usable if any descendant action is enabled. */
export function isEnabled(node: MenuNode): boolean {
  if (node.kind === 'action') return node.enabled;
  return node.children.some(isEnabled);
}

export function disabledReasonOf(node: MenuNode): string | undefined {
  if (node.kind === 'action') return node.enabled ? undefined : node.disabledReason;
  return isEnabled(node) ? undefined : 'Nothing here is available right now.';
}

export interface MenuLevel {
  title: string | null;
  entries: MenuEntry[];
  /** Path actually resolved (invalid trailing ids are dropped). */
  path: string[];
  page: number;
  pageCount: number;
}

/**
 * Resolve the visible entries for a path of group ids and a page number.
 * capacity counts every scannable stop on this level, including Back and More.
 */
export function resolveLevel(
  root: MenuNode[],
  path: string[],
  page: number,
  capacity: number = MAX_SCAN_GROUP,
  rootTitle: string | null = null,
): MenuLevel {
  let nodes = root;
  let title: string | null = rootTitle;
  const resolved: string[] = [];
  for (const id of path) {
    const g = nodes.find((n): n is ActionGroup => n.kind === 'group' && n.id === id);
    if (!g || !isEnabled(g)) break;
    nodes = g.children;
    title = g.label;
    resolved.push(id);
  }
  const hasBack = resolved.length > 0;
  const cap = Math.max(2, capacity);
  const room = cap - (hasBack ? 1 : 0);
  let pageCount = 1;
  let slice = nodes;
  let needMore = false;
  if (nodes.length > room) {
    const per = Math.max(1, room - 1);
    pageCount = Math.ceil(nodes.length / per);
    needMore = true;
    page = ((page % pageCount) + pageCount) % pageCount;
    slice = nodes.slice(page * per, page * per + per);
  } else {
    page = 0;
  }
  const entries: MenuEntry[] = [...slice];
  if (needMore) {
    entries.push({
      kind: 'system',
      id: '__more',
      label: `More… (page ${page + 1} of ${pageCount})`,
      description: 'Show the next set of choices on this list.',
    });
  }
  if (hasBack) {
    entries.push({ kind: 'system', id: '__back', label: 'Back', description: 'Return to the previous list.' });
  }
  return { title, entries, path: resolved, page, pageCount };
}

/** Find an action anywhere in the tree (used by tests and pointer activation). */
export function findAction(root: MenuNode[], id: string): ActionItem | undefined {
  for (const n of root) {
    if (n.kind === 'action' && n.id === id) return n;
    if (n.kind === 'group') {
      const f = findAction(n.children, id);
      if (f) return f;
    }
  }
  return undefined;
}
