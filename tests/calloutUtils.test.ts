import assert from 'node:assert/strict';
import { test } from 'node:test';
import { processChangelogMarkdown } from '../src/utils/calloutUtils.ts';

test('drops scripts, handlers and unsafe links', async () => {
  const html = await processChangelogMarkdown(
    'Hi\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[go](javascript:alert(1))'
  );

  assert.doesNotMatch(html, /script|onerror|javascript:/);
});

test('keeps ordinary markdown and callouts', async () => {
  const html = await processChangelogMarkdown(
    '**Bold** [link](https://example.com) `code`\n\n* item\n\n> [!NOTE]\n> Careful.'
  );

  assert.match(html, /<strong>Bold<\/strong>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<li>item<\/li>/);
  assert.match(html, /role="alert"/);
});
