// Reads CHANGELOG.md for the website (build-site.mjs) and the App Store
// (submit-appstore.mjs).

/** The dated releases, newest first: `{ version, date, lines }`. */
export function releases(changelog) {
  const out = [];
  let current = null;
  for (const line of changelog.split('\n')) {
    const heading = line.match(/^## \[([^\]]+)\] - (.+)$/);
    if (heading) {
      const [, version, date] = heading;
      current = /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? { version, date: date.trim(), lines: [] } : null;
      if (current) out.push(current);
    } else if (line.startsWith('## ')) {
      current = null;
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (out.length === 0) throw new Error('CHANGELOG.md has no dated release section');
  return out;
}

/** A release's lines as `{ heading }`, `{ items }` and `{ paragraph }` blocks, with wrapped lines joined. */
export function blocks(lines) {
  const out = [];
  let open = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) {
      open = null;
    } else if (line.startsWith('### ')) {
      out.push({ heading: line.slice(4) });
      open = null;
    } else if (line.startsWith('- ')) {
      if (!open?.items) out.push((open = { items: [] }));
      open.items.push(line.slice(2));
    } else if (open?.items && /^\s/.test(line)) {
      open.items[open.items.length - 1] += ` ${line.trim()}`;
    } else if (open?.paragraph) {
      open.paragraph += ` ${line.trim()}`;
    } else {
      out.push((open = { paragraph: line.trim() }));
    }
  }
  return out;
}
