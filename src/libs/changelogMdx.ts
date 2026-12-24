// Parses the Mintlify changelog (datum-cloud/docs `changelog-milo.mdx`), the single
// source of truth for both /docs/changelog-milo and this site's /changelog page.
// Ported from datum.net. A block it cannot read is logged and skipped, so one bad
// entry does not take the changelog down. A file with no readable entry is an error.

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
// Splitting before each opening tag keeps an unclosed block from swallowing the next one.
const BLOCK_START = /(?=<Update\b)/;
const UPDATE_BLOCK = /^<Update\s+([^>]*?)>\r?\n([\s\S]*?)\r?\n\s*<\/Update>/;
// Code is matched first so that tags written inside it are kept.
const CODE_OR_COMPONENT_TAG = /(```[\s\S]*?```|`[^`\n]*`)|<\/?[A-Z][\w.]*(?:\s[^<>]*)?\/?>/g;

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

// Mintlify components such as <Note> mean nothing here: drop the tags, keep the text.
function unwrapComponents(body: string): string {
  return body.replace(CODE_OR_COMPONENT_TAG, (_match, code: string | undefined) => code ?? '');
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
    body: unwrapComponents(body.replace(heading[0], ''))
      .trim()
      .replace(/\]\(\/(?!\/)/g, `](${DOCS_BASE_URL}/`),
    createdAt: createdAt.toISOString(),
    product: readStringAttr(attrs, 'description'),
    tags: readTags(attrs),
  };
}

function readBlock(block: string): ChangelogEntry[] {
  try {
    const match = block.match(UPDATE_BLOCK);
    if (!match) throw new Error('Changelog <Update> block is not closed or has no attributes');
    return [parseBlock(match[1], match[2])];
  } catch (error) {
    console.error(`Skipping changelog entry "${block.split('\n')[0]}":`, error);
    return [];
  }
}

export function parseDocsChangelog(mdx: string): ChangelogEntry[] {
  const blocks = mdx.split(BLOCK_START).filter((block) => /^<Update\b/.test(block));
  if (blocks.length === 0) throw new Error('No <Update> entries found in docs changelog');

  const entries = blocks.flatMap(readBlock);
  if (entries.length === 0) {
    throw new Error(`None of the ${blocks.length} changelog entries could be read`);
  }

  // Ids become anchors, so repeats get a numeric suffix.
  return entries.map((entry, index) => {
    const repeats = entries.slice(0, index).filter((other) => other.id === entry.id).length;
    return repeats ? { ...entry, id: `${entry.id}-${repeats + 1}` } : entry;
  });
}
