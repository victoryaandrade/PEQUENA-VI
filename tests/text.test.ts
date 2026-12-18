import { countWords, ideaTitle, matchesSearch } from '@/shared/utils/text';
import { bookSchema, ideaSchema } from '@/features/workspace/schemas';

describe('textos em português', () => {
  it('conta palavras sem inventar atividade para textos vazios', () => {
    expect(countWords(' \n ')).toBe(0);
    expect(countWords('Uma história\ncom  espaços.')).toBe(4);
  });
  it('pesquisa sem diferenciar acentos e maiúsculas', () => {
    expect(matchesSearch('  coracao ', 'Memórias do coração')).toBe(true);
    expect(matchesSearch('poesia', 'Memórias do coração')).toBe(false);
  });
  it('deriva o título da ideia sem exigir um livro', () => {
    expect(ideaTitle('', 'Uma janela aberta\nOutra linha')).toBe('Uma janela aberta');
    expect(ideaTitle('Meu título', 'Texto')).toBe('Meu título');
  });
});

describe('validação de conteúdo', () => {
  it('aceita um livro com apenas o título e opções padrão do formulário', () => {
    expect(bookSchema.parse({ title: '  Meu livro  ', synopsis: '', color: 'clay' }).title).toBe(
      'Meu livro',
    );
  });
  it('rejeita livro sem título e ideia sem conteúdo', () => {
    expect(bookSchema.safeParse({ title: ' ', synopsis: '', color: 'clay' }).success).toBe(false);
    expect(ideaSchema.safeParse({ title: '', body: '\n ' }).success).toBe(false);
  });
  it('aceita uma ideia sem título e recusa títulos excessivos', () => {
    expect(ideaSchema.safeParse({ title: '', body: 'Uma ideia' }).success).toBe(true);
    expect(ideaSchema.safeParse({ title: 'x'.repeat(161), body: 'Uma ideia' }).success).toBe(false);
  });
});
