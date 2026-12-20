import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {
  AlignmentType,
  Document,
  Footer,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  TextRun,
  UnderlineType,
} from 'docx';
import { strToU8, zipSync, type Zippable } from 'fflate';
import { escapeHtml, sanitizeHtml } from '../editor/html.ts';
import {
  documentBlocks,
  type BookDocument,
  type ExportResources,
  type ParagraphBlock,
  type TextRun as Run,
} from './document.ts';

function color(hex: string) {
  const value = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#493630';
  return rgb(
    parseInt(value.slice(1, 3), 16) / 255,
    parseInt(value.slice(3, 5), 16) / 255,
    parseInt(value.slice(5, 7), 16) / 255,
  );
}
function requireImages(document: BookDocument, resources: ExportResources) {
  for (const block of documentBlocks(document))
    if (block.type === 'image' && !resources.images[block.id])
      throw new Error('Uma imagem do livro não está disponível para exportação.');
  if (document.book.settings.coverFileId && !resources.images[document.book.settings.coverFileId])
    throw new Error('A capa não está disponível para exportação.');
}
function imageDimensions(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] === 137 && bytes[1] === 80 && bytes.length >= 24)
    return { width: view.getUint32(16), height: view.getUint32(20) };
  if (bytes[0] === 255 && bytes[1] === 216) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 255) break;
      const marker = bytes[offset + 1]!;
      if (marker === 0xd9 || marker === 0xda) break;
      const length = view.getUint16(offset + 2);
      if (
        [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
          marker,
        )
      )
        return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
      if (length < 2) break;
      offset += length + 2;
    }
  }
  throw new Error('A imagem não pôde ser lida. Use JPEG ou PNG válido.');
}
export async function exportPdf(
  document: BookDocument,
  resources: ExportResources,
): Promise<Uint8Array> {
  requireImages(document, resources);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(document.book.title);
  pdf.setAuthor(document.book.settings.author);
  pdf.setCreator('Pequena Vi');
  const fonts = {
    regular: await pdf.embedFont(resources.fonts.regular, { subset: true }),
    bold: await pdf.embedFont(resources.fonts.bold, { subset: true }),
    italic: await pdf.embedFont(resources.fonts.italic, { subset: true }),
    boldItalic: await pdf.embedFont(resources.fonts.boldItalic, { subset: true }),
  };
  const settings = document.book.settings;
  const width = 595.28,
    height = 841.89,
    margin = settings.margin;
  const available = width - margin * 2;
  let page: PDFPage;
  let y = 0;
  function newPage() {
    page = pdf.addPage([width, height]);
    page.drawRectangle({ width, height, color: color(settings.backgroundColor) });
    y = height - margin;
  }
  function fontFor(run: Run): PDFFont {
    return run.bold && run.italic
      ? fonts.boldItalic
      : run.bold
        ? fonts.bold
        : run.italic
          ? fonts.italic
          : fonts.regular;
  }
  function paragraph(block: ParagraphBlock, customSize?: number, ink = settings.textColor) {
    const size =
      customSize ??
      settings.fontSize * (block.heading ? Math.max(1.1, 1.9 - block.heading * 0.2) : 1);
    const indent = block.quote ? size : 0;
    const lineWidth = available - indent;
    type Token = { text: string; run: Run; width: number; font: PDFFont };
    let line: Token[] = [],
      used = 0;
    function draw(last = false) {
      if (y - size * settings.lineHeight < margin + 16) newPage();
      let x =
        margin +
        indent +
        (block.align === 'center'
          ? (lineWidth - used) / 2
          : block.align === 'right'
            ? lineWidth - used
            : 0);
      const spaces = line.filter((token) => /^ +$/.test(token.text)).length;
      const extra =
        block.align === 'justify' && !last && spaces ? Math.max(0, (lineWidth - used) / spaces) : 0;
      for (const token of line) {
        const lineY = y - size;
        page.drawText(token.text, { x, y: lineY, size, font: token.font, color: color(ink) });
        if (token.run.underline || token.run.strike)
          page.drawLine({
            start: { x, y: lineY + (token.run.strike ? size * 0.3 : -2) },
            end: { x: x + token.width, y: lineY + (token.run.strike ? size * 0.3 : -2) },
            thickness: 0.6,
            color: color(settings.textColor),
          });
        x += token.width + (/^ +$/.test(token.text) ? extra : 0);
      }
      y -= size * settings.lineHeight;
      line = [];
      used = 0;
    }
    for (const run of block.runs) {
      const font = fontFor(run);
      for (const part of run.text
        .replace(/\r\n?/g, '\n')
        .replace(/\t/g, '    ')
        .split(/(\n| +)/)
        .filter(Boolean)) {
        if (part === '\n') {
          draw(true);
          continue;
        }
        const partWidth = font.widthOfTextAtSize(part, size);
        if (used + partWidth > lineWidth && line.length) draw();
        if (partWidth > lineWidth) {
          for (const character of part) {
            const charWidth = font.widthOfTextAtSize(character, size);
            if (used + charWidth > lineWidth && line.length) draw();
            line.push({ text: character, run, font, width: charWidth });
            used += charWidth;
          }
        } else if (line.length || part.trim()) {
          line.push({ text: part, run, font, width: partWidth });
          used += partWidth;
        }
      }
    }
    if (line.length) draw(true);
    y -= size * 0.65;
  }
  newPage();
  if (settings.coverBackgroundColor)
    page!.drawRectangle({ width, height, color: color(settings.coverBackgroundColor) });
  if (settings.coverFileId) {
    const asset = resources.images[settings.coverFileId]!;
    const image = await (asset.mime === 'image/png'
      ? pdf.embedPng(asset.bytes)
      : pdf.embedJpg(asset.bytes));
    const dimensions = image.scaleToFit(available, height * 0.45);
    page!.drawImage(image, {
      x: (width - dimensions.width) / 2,
      y: y - dimensions.height,
      ...dimensions,
    });
    y -= dimensions.height + 32;
  }
  paragraph(
    {
      type: 'paragraph',
      runs: [{ text: settings.coverTitle || document.book.title, bold: true }],
      align: 'center',
      heading: 1,
      quote: false,
    },
    30,
    settings.coverTextColor || settings.textColor,
  );
  if (settings.subtitle)
    paragraph(
      {
        type: 'paragraph',
        runs: [{ text: settings.subtitle }],
        align: 'center',
        heading: 0,
        quote: false,
      },
      18,
      settings.coverTextColor || settings.textColor,
    );
  if (settings.author)
    paragraph(
      {
        type: 'paragraph',
        runs: [{ text: settings.author }],
        align: 'center',
        heading: 0,
        quote: false,
      },
      16,
      settings.coverTextColor || settings.textColor,
    );
  const blocks = documentBlocks(document);
  if (blocks.length) newPage();
  for (const block of blocks) {
    if (block.type === 'break') {
      newPage();
      continue;
    }
    if (block.type === 'paragraph') {
      paragraph(block);
      continue;
    }
    const asset = resources.images[block.id]!;
    const image = await (asset.mime === 'image/png'
      ? pdf.embedPng(asset.bytes)
      : pdf.embedJpg(asset.bytes));
    const dimensions = image.scaleToFit(available, height - margin * 2 - 32);
    if (y - dimensions.height < margin + 16) newPage();
    page!.drawImage(image, { x: margin, y: y - dimensions.height, ...dimensions });
    y -= dimensions.height + settings.fontSize;
  }
  if (settings.pageNumbers)
    pdf
      .getPages()
      .slice(1)
      .forEach((item, index) => {
        const text = String(index + 1);
        item.drawText(text, {
          x: (width - fonts.regular.widthOfTextAtSize(text, 10)) / 2,
          y: Math.max(12, margin / 2),
          size: 10,
          font: fonts.regular,
          color: color(settings.textColor),
        });
      });
  return pdf.save();
}

export async function exportDocx(
  document: BookDocument,
  resources: ExportResources,
): Promise<Uint8Array> {
  requireImages(document, resources);
  const settings = document.book.settings;
  const font = settings.font === 'lora' ? 'Lora' : 'DM Sans';
  const cover = settings.coverFileId ? resources.images[settings.coverFileId] : undefined;
  const imageParagraph = (asset: ExportResources['images'][string]) => {
    const size = imageDimensions(asset.bytes);
    if (size.width <= 0 || size.height <= 0) throw new Error('Dimensões de imagem inválidas.');
    const scale = Math.min(
      ((595.28 - settings.margin * 2) * 96) / 72 / size.width,
      ((841.89 - settings.margin * 2 - 48) * 96) / 72 / size.height,
      1,
    );
    return new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new ImageRun({
          type: asset.mime === 'image/png' ? 'png' : 'jpg',
          data: asset.bytes,
          transformation: {
            width: Math.max(1, Math.round(size.width * scale)),
            height: Math.max(1, Math.round(size.height * scale)),
          },
        }),
      ],
    });
  };
  const children: Paragraph[] = [];
  if (cover) children.push(imageParagraph(cover));
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: settings.coverTitle || document.book.title, bold: true, size: 56 }),
      ],
    }),
  );
  if (settings.subtitle)
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, text: settings.subtitle }));
  if (settings.author)
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, text: settings.author }));
  children.push(new Paragraph({ children: [new PageBreak()] }));
  for (const block of documentBlocks(document)) {
    if (block.type === 'break') {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }
    if (block.type === 'image') {
      children.push(imageParagraph(resources.images[block.id]!));
      continue;
    }
    children.push(
      new Paragraph({
        alignment: {
          left: AlignmentType.LEFT,
          center: AlignmentType.CENTER,
          right: AlignmentType.RIGHT,
          justify: AlignmentType.JUSTIFIED,
        }[block.align],
        indent: block.quote ? { left: 360 } : undefined,
        spacing: { after: 160, line: Math.round(settings.lineHeight * 240) },
        children: block.runs.flatMap((run) =>
          run.text.split('\n').flatMap((text, index) => [
            new TextRun({
              text,
              break: index ? 1 : undefined,
              font,
              bold: run.bold || !!block.heading,
              italics: run.italic,
              underline: run.underline ? { type: UnderlineType.SINGLE } : undefined,
              strike: run.strike,
              color: settings.textColor.slice(1),
              size: Math.round(
                settings.fontSize *
                  2 *
                  (block.heading ? Math.max(1.1, 1.9 - block.heading * 0.2) : 1),
              ),
            }),
          ]),
        ),
      }),
    );
  }
  const doc = new Document({
    title: document.book.title,
    creator: settings.author,
    background: { color: settings.backgroundColor.slice(1) },
    styles: {
      default: {
        document: {
          run: { font, size: settings.fontSize * 2, color: settings.textColor.slice(1) },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: settings.margin * 20,
              bottom: settings.margin * 20,
              left: settings.margin * 20,
              right: settings.margin * 20,
            },
          },
        },
        footers: settings.pageNumbers
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ children: [PageNumber.CURRENT] })],
                  }),
                ],
              }),
            }
          : undefined,
        children,
      },
    ],
  });
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}

export function exportEpub(document: BookDocument, resources: ExportResources): Uint8Array {
  requireImages(document, resources);
  const { book } = document;
  const settings = book.settings;
  const xml = escapeHtml;
  const xhtml = (title: string, body: string) =>
    `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xml:lang="pt-BR"><head><title>${xml(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${body}</body></html>`;
  const entries: Zippable = {
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8(
      '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    ),
  };
  let manifest =
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>';
  let spine = '',
    toc = '';
  const addPage = (id: string, title: string, body: string) => {
    entries[`OEBPS/${id}.xhtml`] = strToU8(xhtml(title, body));
    manifest += `<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`;
    spine += `<itemref idref="${id}"/>`;
    toc += `<li><a href="${id}.xhtml">${xml(title)}</a></li>`;
  };
  for (const [key, bytes] of Object.entries(resources.fonts)) {
    entries[`OEBPS/fonts/${key}.ttf`] = bytes;
    manifest += `<item id="font-${key}" href="fonts/${key}.ttf" media-type="font/ttf"/>`;
  }
  for (const [id, asset] of Object.entries(resources.images)) {
    const ext = asset.mime === 'image/png' ? 'png' : 'jpg';
    entries[`OEBPS/images/${id}.${ext}`] = asset.bytes;
    manifest += `<item id="image-${id}" href="images/${id}.${ext}" media-type="${asset.mime}"${id === settings.coverFileId ? ' properties="cover-image"' : ''}/>`;
  }
  const image = (id: string) =>
    `images/${id}.${resources.images[id]?.mime === 'image/png' ? 'png' : 'jpg'}`;
  addPage(
    'cover',
    book.title,
    `<div style="color:${settings.coverTextColor || settings.textColor};background:${settings.coverBackgroundColor || settings.backgroundColor}">${settings.coverFileId ? `<img src="${image(settings.coverFileId)}" alt="Capa"/>` : ''}<h1>${xml(settings.coverTitle || book.title)}</h1><p>${xml(settings.subtitle)}</p><p>${xml(settings.author)}</p></div>`,
  );
  if (settings.dedication)
    addPage(
      'dedication',
      'Dedicatória',
      `<h1>Dedicatória</h1><p>${xml(settings.dedication).replace(/\n/g, '<br/>')}</p>`,
    );
  for (const [index, chapter] of [...document.chapters]
    .sort((a, b) => a.position - b.position)
    .entries()) {
    const html = sanitizeHtml(chapter.html)
      .replace(/asset:([0-9a-f-]{36})/gi, (_, id: string) => image(id))
      .replace(/<br>/g, '<br/>')
      .replace(/<img([^>]*?)>/g, '<img$1/>');
    addPage(`chapter-${index}`, chapter.title, `<h1>${xml(chapter.title)}</h1>${html}`);
  }
  if (settings.acknowledgments)
    addPage(
      'thanks',
      'Agradecimentos',
      `<h1>Agradecimentos</h1><p>${xml(settings.acknowledgments).replace(/\n/g, '<br/>')}</p>`,
    );
  entries['OEBPS/style.css'] = strToU8(
    `@font-face{font-family:Book;src:url(fonts/regular.ttf)}@font-face{font-family:Book;src:url(fonts/bold.ttf);font-weight:bold}@font-face{font-family:Book;src:url(fonts/italic.ttf);font-style:italic}@font-face{font-family:Book;src:url(fonts/boldItalic.ttf);font-style:italic;font-weight:bold}body{font-family:Book,serif;font-size:${settings.fontSize}pt;line-height:${settings.lineHeight};color:${settings.textColor};background:${settings.backgroundColor};margin:${settings.margin}pt}img{max-width:100%;height:auto}blockquote{margin-left:1.5em}h1,h2{break-after:avoid}p{orphans:2;widows:2}`,
  );
  entries['OEBPS/nav.xhtml'] = strToU8(
    xhtml(
      'Sumário',
      `<nav xmlns:epub="http://www.idpf.org/2007/ops" epub:type="toc"><h1>Sumário</h1><ol>${toc}</ol></nav>`,
    ),
  );
  entries['OEBPS/content.opf'] = strToU8(
    `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">urn:uuid:${xml(book.id)}</dc:identifier><dc:title>${xml(book.title)}</dc:title><dc:creator>${xml(settings.author)}</dc:creator><dc:language>pt-BR</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta></metadata><manifest>${manifest}</manifest><spine>${spine}</spine></package>`,
  );
  return zipSync(entries, { level: 6 });
}
