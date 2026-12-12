/**
 * DS10-2: semantic viewport pagination.
 *
 * A page is a real, bounded DOM document. Never hide the rest of a long
 * scrollable column, never rely on scrollLeft and never drop text. If a whole
 * block does not fit, recurse into its children (tables -> rows, lists -> items,
 * paragraphs -> text) and only split at a word/character as a final resort.
 * The screen reader sees the current page and the scanner offers Next/Previous.
 */
export function buildReadingPages(host: HTMLElement, html: string): string[] {
  const template = document.createElement('template');
  template.innerHTML = html;
  // The 3D scene already carries the decorative ship schematics. Reproduce
  // their *text* (ship names, hull, shield and system room labels) in the
  // reading station, rather than forcing an enormous fixed-aspect illustration
  // onto a short text page. Text is never discarded.
  for (const graphic of Array.from(template.content.querySelectorAll('.cutaway,.bf-ships'))) {
    const summary = document.createElement('p');
    summary.className = 'reader-visual-summary';
    const words = graphic.textContent?.replace(/\s+/g, ' ').trim();
    summary.textContent = words ? 'Ship schematic: ' + words : 'Ship schematic shown in 3D view.';
    graphic.replaceWith(summary);
  }
  const measure = document.createElement('div');
  measure.className = 'reader-sheet reader-measure';
  host.replaceChildren(measure);
  const pages: string[] = [];
  let filled = 0;
  let contexts = new Map<Node, Element>();
  const maxHeight = Math.max(1, host.clientHeight);
  const width = Math.max(1, host.clientWidth);
  measure.style.width = width + 'px';
  measure.style.height = maxHeight + 'px';

  const tooTall = (): boolean => measure.scrollHeight > maxHeight + 2;

  function parentFor(ancestors: Element[]): Element {
    let parent: Element = measure;
    for (const original of ancestors) {
      let copy = contexts.get(original);
      if (!copy || copy.parentElement !== parent) {
        copy = original.cloneNode(false) as Element;
        parent.append(copy);
        contexts.set(original, copy);
      }
      parent = copy;
    }
    return parent;
  }

  function prune(node: Node): void {
    let current: Node | null = node;
    while (current && current !== measure && !current.hasChildNodes()) {
      const parent: Node | null = current.parentNode;
      current.parentNode?.removeChild(current);
      current = parent;
    }
  }

  function fit(node: Node, ancestors: Element[]): boolean {
    const parent = parentFor(ancestors);
    const copy = node.cloneNode(true);
    parent.append(copy);
    if (!tooTall()) {
      filled += 1;
      return true;
    }
    copy.parentNode?.removeChild(copy);
    prune(parent);
    return false;
  }

  function finish(): void {
    if (filled) pages.push(measure.innerHTML);
    measure.replaceChildren();
    contexts = new Map();
    filled = 0;
  }

  // Binary search produces the largest fitting prefix, not a truncated excerpt.
  function textParts(raw: string, ancestors: Element[]): void {
    let rest = raw;
    while (rest.length) {
      if (fit(document.createTextNode(rest), ancestors)) break;
      if (filled) {
        finish();
        continue;
      }
      let lo = 1;
      let hi = rest.length - 1;
      let best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        const parent = parentFor(ancestors);
        const text = document.createTextNode(rest.slice(0, mid));
        parent.append(text);
        if (!tooTall()) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
        text.remove();
        prune(parent);
      }
      if (!best && ancestors.length) {
        // If a decorated wrapper (e.g. a grid with a forced minimum height)
        // cannot hold even one character, continue its readable text outside
        // that wrapper instead of creating one clipped character per page.
        textParts(rest, ancestors.slice(0, -1));
        return;
      }
      if (!best) {
        // Only an impossibly short viewport can fail to fit one bare character.
        // The geometry test will flag this, but no text is silently discarded.
        best = 1;
      } else if (best < rest.length && best > 8) {
        const boundary = rest.lastIndexOf(' ', best);
        if (boundary >= best * .55) best = boundary + 1;
      }
      const fragment = rest.slice(0, best);
      const parent = parentFor(ancestors);
      parent.append(document.createTextNode(fragment));
      filled++;
      finish();
      rest = rest.slice(best);
    }
  }

  function append(node: Node, ancestors: Element[], depth = 0): void {
    if (node instanceof HTMLTextAreaElement && node.readOnly) {
      // Read-only raw-save previews cannot contain a little internal scrollbar.
      // Render their entire data as selectable, splittable plain text pages.
      const pre = document.createElement('pre');
      pre.className = 'reader-raw-text';
      pre.textContent = node.value || node.textContent || '';
      append(pre, ancestors, depth);
      return;
    }
    if (node.nodeType === Node.TEXT_NODE && !(node.textContent ?? '').trim()) {
      // Indentation/spacing does not make a meaningful page. Keeping it out of
      // the filled counter also prevents a blank first page before long cards.
      const parent = parentFor(ancestors);
      const space = node.cloneNode(true);
      parent.append(space);
      if (tooTall()) {
        space.parentNode?.removeChild(space);
        prune(parent);
        if (filled) finish();
      }
      return;
    }
    if (fit(node, ancestors)) return;
    if (filled) {
      finish();
      if (fit(node, ancestors)) return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      textParts(node.textContent ?? '', ancestors);
      return;
    }
    if (node instanceof Element && node.childNodes.length && depth < 32) {
      for (const child of Array.from(node.childNodes)) append(child, [...ancestors, node], depth + 1);
      return;
    }
    // Unsplittable visual element, e.g. image/chart. It gets its own page;
    // CSS bounds image size to the available sheet, and nothing is omitted.
    const parent = parentFor(ancestors);
    parent.append(node.cloneNode(true));
    filled++;
    finish();
  }

  for (const n of Array.from(template.content.childNodes)) append(n, []);
  finish();
  host.replaceChildren();
  return pages.length ? pages : ['<p>No further information.</p>'];
}

/** Render exactly one semantic page, not a shifted/clipped scrolling document. */
export function showReadingPage(host: HTMLElement, html: string, index: number, total: number): void {
  const page = document.createElement('section');
  page.className = 'reader-sheet';
  page.setAttribute('aria-label', `Page ${index + 1} of ${total}`);
  page.innerHTML = html;
  host.replaceChildren(page);
}
