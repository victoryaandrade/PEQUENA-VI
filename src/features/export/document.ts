import { parseDocument } from 'htmlparser2';
import type { ChildNode } from 'domhandler';
import { element, PAGE_BREAK, sanitizeHtml } from '../editor/html.ts';
import type { Chapter, StudioBook } from '../../shared/types/studio.ts';

export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}
export type Alignment = 'left' | 'center' | 'right' | 'justify';
export interface ParagraphBlock {
  type: 'paragraph';
  runs: TextRun[];
  heading: number;
  align: Alignment;
  quote: boolean;
}
export type Block = ParagraphBlock | { type: 'image'; id: string } | { type: 'break' };
export interface ExportAsset {
  bytes: Uint8Array;
  mime: 'image/png' | 'image/jpeg';
}
export interface ExportResources {
  images: Record<string, ExportAsset>;
  fonts: { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array; boldItalic: Uint8Array };
}
export interface BookDocument {
  book: StudioBook;
  chapters: Chapter[];
}
export function documentBlocks(document: BookDocument): Block[] {
  const { book, chapters } = document;
  const heading = (text: string, level = 1): ParagraphBlock => ({
    type: 'paragraph',
    runs: [{ text, bold: true }],
    heading: level,
    align: 'left',
    quote: false,
  });
  const paragraph = (text: string): ParagraphBlock => ({
    type: 'paragraph',
    runs: [{ text }],
    heading: 0,
    align: 'left',
    quote: false,
  });
  const blocks: Block[] = [];
  if (book.settings.dedication)
    blocks.push(heading('Dedicatória'), paragraph(book.settings.dedication), { type: 'break' });
  for (const [index, chapter] of [...chapters].sort((a, b) => a.position - b.position).entries()) {
    if (index > 0) blocks.push({ type: 'break' });
    blocks.push(heading(chapter.title), ...htmlBlocks(chapter.html));
  }
  if (book.settings.acknowledgments)
    blocks.push(
      { type: 'break' },
      heading('Agradecimentos'),
      paragraph(book.settings.acknowledgments),
    );
  return blocks;
}
export function htmlBlocks(html: string): Block[] {
  const output: Block[] = [];
  let runs: TextRun[] = [];
  let heading = 0;
  let align: Alignment = 'left';
  let quote = false;
  function flush() {
    if (runs.length) output.push({ type: 'paragraph', runs, heading, align, quote });
    runs = [];
  }
  function visit(node: ChildNode, marks: Omit<TextRun, 'text'> = {}) {
    if (node.type === 'text') {
      const parts = node.data.split(PAGE_BREAK);
      parts.forEach((text, index) => {
        if (index) {
          flush();
          output.push({ type: 'break' });
        }
        if (text) runs.push({ text, ...marks });
      });
      return;
    }
    if (!element(node)) return;
    if (node.name === 'img') {
      flush();
      const id = /^asset:([0-9a-f-]{36})$/i.exec(node.attribs.src ?? '')?.[1];
      if (id) output.push({ type: 'image', id });
      return;
    }
    if (node.name === 'br') {
      runs.push({ text: '\n', ...marks });
      return;
    }
    const block = /^(p|h[1-4]|li|pre|blockquote|ul|ol)$/.test(node.name);
    const previous = { heading, align, quote };
    if (block) {
      if (!(node.name === 'p' && runs.length === 1 && /^(?:• |\d+\. )$/.test(runs[0]!.text)))
        flush();
      if (/^h[1-4]$/.test(node.name)) heading = Number(node.name[1]);
      if (node.name === 'blockquote') quote = true;
      const alignment = /text-align:(left|center|right|justify)/.exec(
        node.attribs.style ?? '',
      )?.[1];
      if (alignment) align = alignment as Alignment;
      if (node.name === 'li') {
        const parent = node.parent;
        const ordered = parent && element(parent) && parent.name === 'ol';
        const index = ordered
          ? parent.children.filter((child) => element(child) && child.name === 'li').indexOf(node) +
            1
          : 0;
        runs.push({ text: ordered ? `${index}. ` : '• ' });
      }
    }
    const next = {
      ...marks,
      ...(['strong', 'b'].includes(node.name) ? { bold: true } : {}),
      ...(['em', 'i'].includes(node.name) ? { italic: true } : {}),
      ...(node.name === 'u' ? { underline: true } : {}),
      ...(node.name === 's' ? { strike: true } : {}),
    };
    for (const child of node.children) visit(child, next);
    if (block) {
      flush();
      ({ heading, align, quote } = previous);
    }
  }
  for (const node of parseDocument(sanitizeHtml(html)).children) visit(node);
  flush();
  return output;
}
export function exportText(document: BookDocument): string {
  return [
    document.book.title,
    document.book.settings.subtitle,
    document.book.settings.author,
    '',
    ...documentBlocks(document).map((block) =>
      block.type === 'paragraph'
        ? block.runs.map((run) => run.text).join('')
        : block.type === 'break'
          ? '\n'
          : '[Imagem]',
    ),
  ]
    .filter((line) => line !== undefined)
    .join('\n\n');
}
