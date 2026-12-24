// src/utils/calloutUtils.ts
import { remark } from 'remark';
import remarkHtml from 'remark-html';

export const calloutStyles: Record<string, { textClass: string; icon: string }> = {
  note: { textClass: 'text-canyon-clay', icon: 'ℹ️' },
  warning: {
    textClass: 'text-canyon-clay',
    icon: '⚠️',
  },
  tip: { textClass: 'text-canyon-clay', icon: '💡' },
  important: {
    textClass: 'text-canyon-clay',
    icon: '❗',
  },
  caution: { textClass: 'text-yellow-700', icon: '🚨' },
};

// Changelog bodies come from another repo, so raw HTML is dropped.
export const processChangelogMarkdown = async (markdown: string) => {
  const processedHtml = await remark().use(remarkHtml, { sanitize: true }).process(markdown);
  let html = String(processedHtml);
  // Transform GitHub-style callouts: > [!NOTE], > [!WARNING], etc.
  const calloutRegex = /<p>\[!(NOTE|WARNING|TIP|IMPORTANT|CAUTION)\]([\s\S]*?)<\/p>/gi;

  html = html.replace(calloutRegex, (_match, type, content) => {
    const calloutType = type.toLowerCase();
    const config = calloutStyles[calloutType] || calloutStyles.note;
    const title = type.charAt(0) + type.slice(1).toLowerCase();
    const trimmedContent = content.trim();
    const contentHtml = trimmedContent
      ? `<div class="callout-content">${trimmedContent}</div>`
      : '';
    return `<div class="${config.textClass} mb-2" role="alert">
      <div class="flex items-center gap-2 font-bold mb-3 not-italic">
        <div class="text-center text-sm ">${config.icon}</div>
        <span class="text-md">${title}</span>
      </div>
      ${contentHtml}
    </div>`;
  });

  return html;
};
