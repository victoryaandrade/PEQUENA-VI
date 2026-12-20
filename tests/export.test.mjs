import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { unzipSync, strFromU8 } from 'fflate';
import { parseDocument } from 'htmlparser2';
import { defaultBookSettings } from '../src/shared/types/studio.ts';
import { sanitizeHtml, plainText } from '../src/features/editor/html.ts';
import { documentBlocks, exportText } from '../src/features/export/document.ts';
import { exportPdf, exportDocx, exportEpub } from '../src/features/export/generate.ts';

const imageId = '12345678-1234-1234-1234-123456789012';
const settings = {
  ...defaultBookSettings,
  author: 'Autora de teste',
  subtitle: 'Coração & memória',
  dedication: 'À minha família.',
  acknowledgments: 'Obrigada pela inspiração.',
};
const book = {
  id: '12345678-0000-4000-8000-123456789012',
  title: 'A manhã de amanhã',
  synopsis: '',
  color: 'clay',
  status: 'writing',
  favorite: false,
  targetWords: 1000,
  deadline: '',
  lastOpenedAt: null,
  settings,
  createdAt: '2026-12-19T10:00:00Z',
  updatedAt: '2026-12-19T10:00:00Z',
};
const chapter = {
  id: 'chapter',
  bookId: book.id,
  title: 'O começo',
  html: `<p style="text-align:center"><strong>Olá, coração.</strong> <em>Memória.</em> <u>Inspiração.</u></p><ul><li><p>Primeira ideia</p></li><li><p>Segunda ideia</p></li></ul><img src="asset:${imageId}" alt="pv:${imageId}">`,
  text: '',
  position: 0,
  status: 'writing',
  notes: '',
  cursor: 0,
  createdAt: book.createdAt,
  updatedAt: book.updatedAt,
};
const document = { book, chapters: [chapter] };
const resources = {
  fonts: Object.fromEntries(
    await Promise.all(
      [
        ['regular', '400Regular'],
        ['bold', '700Bold'],
        ['italic', '400Regular_Italic'],
        ['boldItalic', '700Bold_Italic'],
      ].map(async ([key, weight]) => [
        key,
        new Uint8Array(
          await readFile(
            new URL(
              `../node_modules/@expo-google-fonts/lora/${weight}/Lora_${weight}.ttf`,
              import.meta.url,
            ),
          ),
        ),
      ]),
    ),
  ),
  images: {
    [imageId]: {
      mime: 'image/png',
      bytes: new Uint8Array(
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lV8AAAAASUVORK5CYII=',
          'base64',
        ),
      ),
    },
  },
};

test('editor HTML removes active content and external images, retaining formatting and canonical assets', () => {
  const html = sanitizeHtml(
    `<script>alert(1)</script><p onclick="bad()"><b>Olá</b> &amp; <u>ação</u></p><img src="https://example.com/tracker.png"><a href="javascript:bad()">Link</a><img src="data:image/png;base64,AAAA" alt="pv:${imageId}">`,
  );
  assert.doesNotMatch(html, /script|onclick|javascript|example\.com/);
  assert.match(html, /<b>Olá<\/b>/);
  assert.match(html, new RegExp(`src="asset:${imageId}"`));
  assert.equal(plainText('<h2>Título</h2><p>Olá<br>mundo.</p>'), 'Título\nOlá\nmundo.');
});

test('exports preserve chapter ordering, list items, inline marks and Portuguese text', () => {
  const blocks = documentBlocks(document);
  const intro = blocks.find(
    (block) => block.type === 'paragraph' && block.runs.some((run) => run.text.includes('Olá')),
  );
  assert.equal(intro.align, 'center');
  assert.equal(intro.runs[0].bold, true);
  assert.ok(
    blocks.some(
      (block) =>
        block.type === 'paragraph' &&
        block.runs.map((run) => run.text).join('') === '• Primeira ideia',
    ),
  );
  const txt = exportText(document);
  assert.match(txt, /A manhã de amanhã/);
  assert.match(txt, /Olá, coração/);
  assert.ok(txt.indexOf('Dedicatória') < txt.indexOf('O começo'));
  assert.ok(txt.indexOf('O começo') < txt.indexOf('Agradecimentos'));
});

test('PDF can be reopened, embeds fonts/images and paginates long Unicode prose', async () => {
  const bytes = await exportPdf(
    {
      ...document,
      chapters: [
        chapter,
        {
          ...chapter,
          id: 'long',
          position: 1,
          title: 'Texto longo',
          html: `<p>${'A inspiração também vem da memória. '.repeat(500)}</p><p>${'a'.repeat(500)}</p>`,
        },
      ],
    },
    resources,
  );
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString(), '%PDF-');
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getTitle(), book.title);
  assert.equal(pdf.getAuthor(), settings.author);
  assert.ok(pdf.getPageCount() > 5);
  assert.ok(bytes.byteLength > 20000);
});

test('DOCX is an actual Word archive containing formatted text, page layout, numbering and image data', async () => {
  const zip = unzipSync(await exportDocx(document, resources));
  assert.ok(zip['[Content_Types].xml']);
  const xml = strFromU8(zip['word/document.xml']);
  assert.match(xml, /Olá, coração/);
  assert.match(xml, /w:b/);
  assert.match(xml, /w:i/);
  assert.match(xml, /w:u/);
  assert.match(xml, /w:jc w:val="center"/);
  assert.match(xml, /w:pgMar/);
  assert.ok(Object.keys(zip).some((name) => name.startsWith('word/media/')));
  assert.match(strFromU8(zip['word/footer1.xml']), /PAGE/);
});

test('EPUB has uncompressed first mimetype, package, navigation, XHTML chapters, fonts and images', () => {
  const bytes = exportEpub(document, resources);
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(header.getUint32(0, true), 0x04034b50);
  assert.equal(header.getUint16(8, true), 0);
  assert.equal(strFromU8(bytes.subarray(30, 38)), 'mimetype');
  const zip = unzipSync(bytes);
  assert.equal(strFromU8(zip.mimetype), 'application/epub+zip');
  const opf = strFromU8(zip['OEBPS/content.opf']);
  assert.match(opf, /version="3.0"/);
  assert.match(opf, /pt-BR/);
  assert.match(opf, /A manhã de amanhã/);
  const xhtml = strFromU8(zip['OEBPS/chapter-0.xhtml']);
  assert.match(xhtml, /<strong>Olá, coração/);
  assert.match(xhtml, new RegExp(`images/${imageId}.png`));
  assert.doesNotMatch(xhtml, /asset:|<script/);
  const parsed = parseDocument(xhtml, { xmlMode: true });
  assert.ok(parsed.children.some((node) => node.name === 'html'));
  assert.equal(zip['OEBPS/fonts/regular.ttf'].byteLength, resources.fonts.regular.byteLength);
  assert.ok(zip['META-INF/container.xml']);
  assert.ok(zip['OEBPS/nav.xhtml']);
});

test('missing images fail exports explicitly rather than silently dropping user content', async () => {
  const incomplete = { ...resources, images: {} };
  await assert.rejects(exportPdf(document, incomplete));
  await assert.rejects(exportDocx(document, incomplete));
  assert.throws(() => exportEpub(document, incomplete));
});
