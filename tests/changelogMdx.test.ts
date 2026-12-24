import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDocsChangelog } from '../src/libs/changelogMdx.ts';

const entry = (attrs: string, body: string) => `<Update ${attrs}>\n${body}\n</Update>\n`;

const valid = entry(
  'label="December 23, 2026" description="Platform" tags={["New", "Fix"]}',
  '  ## IP pools enforce limits\n\n  See [the guide](/guide) and [docs](https://example.com).\n\n  * one\n  * two'
);

test('reads date, product, tags, title and body', () => {
  const [parsed] = parseDocsChangelog(`---\ntitle: "x"\n---\n\n${valid}`);

  assert.equal(parsed.id, '2026-12-23-ip-pools-enforce-limits');
  assert.equal(parsed.title, 'IP pools enforce limits');
  assert.equal(parsed.product, 'Platform');
  assert.equal(parsed.createdAt, '2026-12-23T12:00:00.000Z');
  assert.deepEqual(parsed.tags, ['New', 'Fix']);
  assert.ok(parsed.body.startsWith('See '));
  assert.ok(parsed.body.endsWith('* one\n* two'));
});

test('points root-relative links at the docs site', () => {
  const [parsed] = parseDocsChangelog(valid);

  assert.match(parsed.body, /\(https:\/\/www\.datum\.net\/docs\/guide\)/);
  assert.match(parsed.body, /\(https:\/\/example\.com\)/);
});

test('gives same-day entries with the same title distinct ids', () => {
  const ids = parseDocsChangelog(valid + valid).map((parsed) => parsed.id);

  assert.equal(new Set(ids).size, 2);
});

test('rejects a file with no entries', () => {
  assert.throws(() => parseDocsChangelog('# nothing here'), /No <Update> entries/);
});

test('skips and logs a bad entry, keeping the others', (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const bad = [
    '<Update label="December 1, 2026">\n  ## Unclosed\n',
    entry('description="x"', '## No label'),
    entry('label="December 1, 2026"', 'no heading'),
    entry('label="someday"', '## Bad date'),
    entry('label="December 1, 2026" tags={[oops]}', '## Bad tags'),
  ];

  const parsed = parseDocsChangelog(bad.join('') + valid);

  assert.deepEqual(
    parsed.map((item) => item.title),
    ['IP pools enforce limits']
  );
  assert.equal(log.mock.callCount(), bad.length);
});

test('fails when no entry can be read', (t) => {
  t.mock.method(console, 'error', () => {});

  assert.throws(() => parseDocsChangelog(entry('label="someday"', '## T')), /None of the 1/);
});

test('unwraps Mintlify components but leaves code alone', () => {
  const [parsed] = parseDocsChangelog(
    entry(
      'label="December 1, 2026"',
      '  ## T\n\n  <Note>\n    Read this.\n  </Note>\n\n  <Frame caption="x" />\n\n  Use `<Note>` here.'
    )
  );

  assert.doesNotMatch(parsed.body, /<\/?Frame|^\s*<\/?Note>/m);
  assert.match(parsed.body, /Read this\./);
  assert.match(parsed.body, /Use `<Note>` here\./);
});
