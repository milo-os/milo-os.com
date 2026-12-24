// RSS feed of /changelog, from the same docs changelog that the page renders. Rendered
// per request so new entries reach subscribers without a rebuild. Ported from datum.net.
export const prerender = false;

import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { changelogs } from '@libs/milo';
import { processChangelogMarkdown } from '@utils/calloutUtils';

const CHANGELOG_URL = 'https://www.milo-os.com/changelog/';

export const GET: APIRoute = async () => {
  const entries = await changelogs();
  // An empty feed would tell readers every entry is gone, so fail and let them retry.
  if (entries.length === 0) {
    return new Response('The changelog feed is unavailable', { status: 503 });
  }

  // Feed readers treat the description as HTML, so send the body rendered.
  const descriptions = await Promise.all(
    entries.map((entry) => processChangelogMarkdown(entry.body))
  );

  const feed = await rss({
    title: 'Milo Changelog',
    description: 'New features, changes, and fixes in Milo, newest first.',
    site: CHANGELOG_URL,
    items: entries.map((entry, index) => ({
      title: entry.product ? `${entry.product}: ${entry.title}` : entry.title,
      link: `${CHANGELOG_URL}#changelog-${entry.id}`,
      pubDate: new Date(entry.createdAt),
      description: descriptions[index],
      categories: [...(entry.product ? [entry.product] : []), ...entry.tags],
    })),
    customData: '<language>en-us</language>',
    trailingSlash: false,
  });

  return new Response(await feed.text(), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
};
