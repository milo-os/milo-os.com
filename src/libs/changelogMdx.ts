// Parses the Mintlify changelog (datum-cloud/docs `changelog-milo.mdx`), the single
// source of truth for both /docs/changelog-milo and this site's /changelog page.
// Ported from datum.net. The parser throws on any block it cannot read: a format
// change in the docs repo must surface as an error, not as silently missing entries.

export const DOCS_CHANGELOG_SOURCE_URL =
  'https://raw.githubusercontent.com/datum-cloud/docs/main/changelog-milo.mdx';

export type ChangelogEntry = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  product?: string;
  tags: string[];
};

// Root-relative links in the docs are relative to the docs site, not to this one.
const DOCS_BASE_URL = 'https://www.datum.net/docs';
const UPDATE_OPEN_TAG = /<Update\b/g;
const UPDATE_BLOCK = /<Update\s+([^>]*?)>\r?\n([\s\S]*?)\r?\n\s*<\/Update>/g;

function readStringAttr(attrs: string, name: string): string | undefined {
  return attrs.match(new RegExp(`${name}="([^"]*)"`))?.[1];
}

function readTags(attrs: string): string[] {
  const raw = attrs.match(/tags=\{(\[[^\]]*\])\}/)?.[1];
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every((tag) => typeof tag === 'string')) {
    throw new Error(`Invalid changelog tags ${raw}`);
  }
  return parsed;
}

function dedent(text: string): string {
  const lines = text.split('\n');
  const indents = lines
    .filter((line) => line.trim())
    .map((line) => line.match(/^ */)?.[0].length ?? 0);
  const minIndent = indents.length ? Math.min(...indents) : 0;
  return lines
    .map((line) => line.slice(minIndent))
    .join('\n')
    .trim();
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseLabelDate(label: string): Date {
  // Noon UTC keeps the same calendar day in every server timezone.
  const date = new Date(`${label} 12:00:00 UTC`);
  if (isNaN(date.getTime())) throw new Error(`Invalid changelog date "${label}"`);
  return date;
}

function parseBlock(attrs: string, content: string): ChangelogEntry {
  const label = readStringAttr(attrs, 'label');
  if (!label) throw new Error(`Changelog <Update ${attrs}> is missing a label`);
  const createdAt = parseLabelDate(label);

  const body = dedent(content);
  const heading = body.match(/^## +(.+)$/m);
  if (!heading) throw new Error(`Changelog entry "${label}" is missing a "## " heading`);
  const title = heading[1].trim();

  return {
    id: `${createdAt.toISOString().slice(0, 10)}-${slugify(title)}`,
    title,
    body: body
      .replace(heading[0], '')
      .trim()
      .replace(/\]\(\/(?!\/)/g, `](${DOCS_BASE_URL}/`),
    createdAt: createdAt.toISOString(),
    product: readStringAttr(attrs, 'description'),
    tags: readTags(attrs),
  };
}

export function parseDocsChangelog(mdx: string): ChangelogEntry[] {
  const expected = mdx.match(UPDATE_OPEN_TAG)?.length ?? 0;
  if (expected === 0) throw new Error('No <Update> entries found in docs changelog');

  const entries = [...mdx.matchAll(UPDATE_BLOCK)].map(([, attrs, content]) =>
    parseBlock(attrs, content)
  );
  if (entries.length !== expected) {
    throw new Error(`Parsed ${entries.length} of ${expected} <Update> blocks in docs changelog`);
  }

  // Ids become anchors, so repeats get a numeric suffix.
  return entries.map((entry, index) => {
    const repeats = entries.slice(0, index).filter((other) => other.id === entry.id).length;
    return repeats ? { ...entry, id: `${entry.id}-${repeats + 1}` } : entry;
  });
}
