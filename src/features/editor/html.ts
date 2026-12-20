import { parseDocument } from 'htmlparser2';
import type { ChildNode, Element } from 'domhandler';

export const PAGE_BREAK = '⟦Quebra de página⟧';
const allowed = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'img',
  'a',
  'code',
  'pre',
  'span',
]);
const excluded = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'form',
  'input',
  'button',
]);
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
export function textToHtml(text: string): string {
  return text
    .split(/\n\n/)
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`)
    .join('');
}
export function element(node: ChildNode): node is Element {
  return node.type === 'tag';
}
export function sanitizeHtml(input: string, canonicalImages = true): string {
  if (input.length > 5 * 1024 * 1024) throw new Error('Conteúdo maior que o limite por capítulo.');
  function render(node: ChildNode): string {
    if (node.type === 'text') return escapeHtml(node.data);
    if (!element(node)) return '';
    const name = node.name.toLowerCase();
    if (excluded.has(name)) return '';
    const content = node.children.map(render).join('');
    if (!allowed.has(name)) return content;
    if (name === 'br') return '<br>';
    if (name === 'img') {
      const alt = node.attribs.alt ?? '';
      const asset = /^pv:([0-9a-f-]{36})$/i.exec(alt)?.[1];
      let src = canonicalImages && asset ? `asset:${asset}` : (node.attribs.src ?? '');
      if (
        !/^asset:[0-9a-f-]{36}$/i.test(src) &&
        !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(src)
      )
        return '';
      src = escapeHtml(src);
      return `<img src="${src}" alt="${escapeHtml(alt)}">`;
    }
    const attributes: string[] = [];
    if (name === 'a' && /^https:\/\/[^\s]+$/i.test(node.attribs.href ?? ''))
      attributes.push(`href="${escapeHtml(node.attribs.href!)}"`);
    const alignment = /(?:^|;)\s*text-align\s*:\s*(left|center|right|justify)\s*(?:;|$)/i.exec(
      node.attribs.style ?? '',
    )?.[1];
    if (alignment) attributes.push(`style="text-align:${alignment.toLowerCase()}"`);
    return `<${name}${attributes.length ? ' ' + attributes.join(' ') : ''}>${content}</${name}>`;
  }
  return parseDocument(input, { decodeEntities: true }).children.map(render).join('');
}
export function plainText(html: string): string {
  function read(node: ChildNode): string {
    if (node.type === 'text') return node.data;
    if (!element(node) || excluded.has(node.name)) return '';
    if (node.name === 'br') return '\n';
    if (node.name === 'img') return '';
    const text = node.children.map(read).join('');
    return ['p', 'h1', 'h2', 'h3', 'li', 'blockquote', 'pre'].includes(node.name)
      ? text + '\n'
      : text;
  }
  return parseDocument(html)
    .children.map(read)
    .join('')
    .split(PAGE_BREAK)
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
export function imageIds(html: string): string[] {
  return [...new Set([...html.matchAll(/asset:([0-9a-f-]{36})/gi)].map((match) => match[1]!))];
}
