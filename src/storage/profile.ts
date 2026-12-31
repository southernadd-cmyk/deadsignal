/** Profile save contract v1. Resolve the identity once, before any game state is read. */
export function profilePrefix(search: string, embedded: boolean, parentOrigin: string, parentPath: string, origin: string): string | null | undefined {
  const query = new URLSearchParams(search);
  if (!query.has('hubProfile')) return undefined; // Standalone or another host: retain legacy keys.
  const id = query.get('hubProfile');
  if (!embedded || parentOrigin !== origin || !/^\/switch\/(?:index\.html)?$/.test(parentPath) ||
      !id || !/^[a-f0-9]{32}$/.test(id) || query.getAll('hubProfile').length !== 1) return null;
  return 'switch-hub-save-v1:' + id + ':deadsignal:';
}

/** Scope only Dead Signal's own records; never proxy shared scan/voice storage. */
export function profileStorage(storage: Storage | undefined, prefix: string | null | undefined): Storage | undefined {
  if (!storage || prefix === null) return undefined;
  if (prefix === undefined) return storage;
  const record = (key: string): string => {
    if (key === 'deadsignal.settings.v1') return 'settings';
    if (key === 'deadsignal.record.v1') return 'record';
    const match = /^deadsignal\.save\.(expedition|tutorial)\.(current|lkg)$/.exec(key);
    if (!match) throw new Error('Unknown Dead Signal storage key');
    return match[1] + ':' + match[2];
  };
  const keys = ['deadsignal.settings.v1', 'deadsignal.record.v1', 'deadsignal.save.expedition.current', 'deadsignal.save.expedition.lkg',
    'deadsignal.save.tutorial.current', 'deadsignal.save.tutorial.lkg'];
  const scoped: Storage = {
    get length() { return keys.filter(k => storage.getItem(prefix + record(k)) !== null).length; },
    key(index: number) { return keys.filter(k => storage.getItem(prefix + record(k)) !== null)[index] ?? null; },
    getItem(key: string) { return storage.getItem(prefix + record(key)); },
    setItem(key: string, value: string) { storage.setItem(prefix + record(key), value); },
    removeItem(key: string) { storage.removeItem(prefix + record(key)); },
    clear() { for (const key of keys) storage.removeItem(prefix + record(key)); },
  };
  return scoped;
}

export function browserProfileStorage(storage: Storage | undefined, win: Window): Storage | undefined {
  let parentOrigin = '', parentPath = '';
  try { parentOrigin = win.parent.location.origin; parentPath = win.parent.location.pathname; } catch { /* inaccessible host */ }
  return profileStorage(storage, profilePrefix(win.location.search, win.parent !== win, parentOrigin, parentPath, win.location.origin));
}
