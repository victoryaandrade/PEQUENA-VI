export function countWords(text: string): number {
  return text.trim().split(/\s+/u).filter(Boolean).length;
}

export function matchesSearch(query: string, ...values: string[]): boolean {
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR');
  return normalize(values.join(' ')).includes(normalize(query.trim()));
}

export function ideaTitle(title: string, body: string): string {
  return title.trim() || body.trim().split('\n')[0]?.slice(0, 80) || 'Sem título';
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(
    new Date(value),
  );
}
