import { z } from 'zod';

export const bookSchema = z.object({
  title: z.string().trim().min(1, 'Dê um título ao seu livro.').max(160, 'Use até 160 caracteres.'),
  synopsis: z.string().trim().max(10000, 'Use até 10.000 caracteres.'),
  color: z.enum(['clay', 'forest', 'sand']),
});
export const ideaSchema = z.object({
  title: z.string().trim().max(160, 'Use até 160 caracteres.'),
  body: z
    .string()
    .trim()
    .min(1, 'Escreva sua ideia antes de salvar.')
    .max(100000, 'Divida esta ideia em textos menores.'),
});
export type BookInput = z.infer<typeof bookSchema>;
export type IdeaInput = z.infer<typeof ideaSchema>;
export const bookDraftSchema = bookSchema.extend({
  title: z.string().max(160),
  synopsis: z.string().max(10000),
});
export const ideaDraftSchema = ideaSchema.extend({
  title: z.string().max(160),
  body: z.string().max(100000),
});
