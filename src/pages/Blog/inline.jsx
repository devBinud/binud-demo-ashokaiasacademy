/**
 * Renders the small formatting allowed in blog text, safely (no HTML):
 *   **bold text**              → <strong>   (in headings: a gold accent instead)
 *   [link text](https://...)   → <a>  (http(s), mailto:, tel: or /site-path only)
 */
const TOKEN = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
export const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/(?!\/))/i;
export const isExternal = (href = '') => /^https?:\/\//i.test(href);

/** Text without the formatting marks (for ids, the table of contents, SEO). */
export const plainText = (text = '') =>
  text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');

export default function renderInline(text = '', { accent = false } = {}) {
  const out = [];
  let last = 0;
  let match;
  TOKEN.lastIndex = 0;

  while ((match = TOKEN.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const key = `${match.index}`;

    if (match[1] !== undefined) {
      out.push(accent
        ? <span key={key} className="post__accent">{match[1]}</span>
        : <strong key={key}>{match[1]}</strong>);
    } else if (SAFE_HREF.test(match[3])) {
      out.push(
        <a key={key} href={match[3]} {...(isExternal(match[3]) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {match[2]}
        </a>
      );
    } else {
      out.push(match[0]);
    }
    last = TOKEN.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
