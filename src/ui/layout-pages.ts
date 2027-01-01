/**
 * Turn compact HUD data into a reading document. The decorative gauge pips
 * and nested HUD grid are not words; retaining them can yield many one-line
 * pages at short or enlarged viewports. Keep each real label/value intact.
 */
export function statusReadingHtml(status: string, combat: boolean): string {
  const template = document.createElement('template');
  template.innerHTML = status;
  const report = document.createElement('section');
  report.className = 'status-details';
  report.setAttribute('aria-label', 'Ship status');
  const hazards = Array.from(template.content.querySelectorAll('.st-hz')).map(n => n.textContent?.trim()).filter(Boolean);
  if (hazards.length) {
    const alarm = document.createElement('p');
    alarm.className = 'reader-hazards';
    alarm.textContent = hazards.join('. ') + '. ' + (combat
      ? 'Choose Back to actions, then Ship operations and Fires and breaches.'
      : 'Use Ship, then Fires and breaches, before jumping. Free outside combat.');
    report.append(alarm);
  }
  for (const item of template.content.querySelectorAll('.gauge,.counter')) {
    const row = item.cloneNode(true) as HTMLElement;
    for (const decorative of row.querySelectorAll('[aria-hidden="true"]')) decorative.remove();
    report.append(row);
  }
  return report.outerHTML;
}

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
  // In narrative mode the legacy cockpit nests reports inside fixed-height
  // grids, cards and pseudo-windows. These are *not* reading semantics and
  // attempting to split every wrapper yields hundreds of one-line pages on
  // an enlarged 360px display. Extract each meaningful source text node into
  // ordinary paragraphs, preserving all words in document order, without
  // any of the decorative positioning. The full gameplay DOM is retained
  // separately outside this reading station.
  if (!html.includes('class="status-details"')) {
    const texts: string[] = [];
    const walk = (node: Node): void => {
      if (node instanceof Element) {
        if (node.matches('script,style,[aria-hidden="true"]')) return;
        if (node instanceof HTMLTextAreaElement) {
          const raw = node.value || node.textContent || '';
          if (raw.trim()) texts.push(raw);
          return;
        }
        if (node.matches('img')) {
          const alt = node.getAttribute('alt');
          if (alt) texts.push(alt);
          return;
        }
      }
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent?.replace(/\s+/g, ' ').trim();
        if (text) texts.push(text);
        return;
      }
      for (const child of Array.from(node.childNodes)) walk(child);
    };
    walk(template.content);
    // One continuous semantic paragraph avoids charging every nested label
    // a separate paragraph margin and potentially a separate page at 26px.
    // The binary text splitter below divides only at fitting word boundaries.
    const narrative = document.createElement('p');
    narrative.className = 'reader-narrative-line';
    narrative.textContent = texts.join(' ');
    template.content.replaceChildren(narrative);
  }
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

  // Oversized nested cards are read in ordinary document flow. Their decorative
  // grids, min-heights and absolute-positioned wrappers cannot be retained
  // while dividing a paragraph, or one character may consume an entire page.
  // Preserve every character, but measure split text in a plain reading line.
  function textParts(raw: string, _ancestors: Element[]): void {
    let rest = raw;
    while (rest.length) {
      const node = document.createElement('p');
      node.className = 'reader-text-fragment';
      node.textContent = rest;
      if (fit(node, [])) return;
      if (filled) {
        finish();
        continue;
      }
      let lo = 1, hi = rest.length, best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        node.textContent = rest.slice(0, mid);
        measure.append(node);
        const fits = !tooTall();
        node.remove();
        if (fits) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      if (!best) {
        // Failing to fit even a single character is a geometry failure.
        // Do not silently clip content or spin, and leave a clear marker.
        const error = document.createElement('p');
        error.className = 'reader-geometry-error';
        error.textContent = 'Text does not fit at this display size.';
        measure.append(error);
        filled++;
        finish();
        throw new Error('Reader viewport too small for even one character');
      }
      if (best < rest.length) {
        // The boundary must be inside the measured prefix, not one character
        // beyond it. A long unbroken token may still need a character split.
        const boundary = rest.lastIndexOf(' ', best - 1);
        if (boundary > best * .55) best = boundary + 1;
        // Never divide a UTF-16 surrogate pair between two reading pages.
        if (best > 1 && /[\uD800-\uDBFF]/.test(rest[best - 1])) best--;
      }
      const fragment = document.createElement('p');
      fragment.className = 'reader-text-fragment';
      fragment.textContent = rest.slice(0, best);
      measure.append(fragment);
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

/** Enlarge a bounded narrative page, never below its configured baseline.
 * Measure actual wrapping rather than estimating from character count. */
export function fitStoryType(host: HTMLElement, target: HTMLElement): void {
  target.style.removeProperty('font-size');
  target.style.removeProperty('--reader-fit-size');
  const height = host.clientHeight;
  const width = host.clientWidth;
  if (!height || !width || !target.textContent?.trim()) return;
  const baseline = parseFloat(getComputedStyle(target).fontSize);
  if (!Number.isFinite(baseline) || baseline <= 0) return;
  const fits = () => {
    if (host.scrollHeight > height + 1 || host.scrollWidth > width + 1) return false;
    for (let el: HTMLElement | null = target; el && el !== host; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) return false;
    }
    return true;
  };
  if (!fits()) return;
  let lo = baseline, hi = Math.min(baseline * 2.5, 64), best = baseline;
  while (hi - lo >= 0.5) {
    const mid = (lo + hi) / 2;
    target.style.fontSize = mid + 'px';
    target.style.setProperty('--reader-fit-size', mid + 'px');
    if (fits()) { best = mid; lo = mid; } else hi = mid;
  }
  target.style.fontSize = Math.max(baseline, Math.floor(best * 2) / 2) + 'px';
  target.style.setProperty('--reader-fit-size', target.style.fontSize);
}
