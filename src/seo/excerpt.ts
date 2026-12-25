/**
 * Turns a dossier body into a meta description: plain text, cut at a word boundary.
 * Bodies are short paragraphs of our own prose, so only light Markdown needs removing.
 */
export function excerpt(markdown: string, maxLength = 155): string {
  const text = markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:]+$/, '')}…`;
}
