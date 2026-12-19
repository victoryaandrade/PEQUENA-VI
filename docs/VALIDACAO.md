# Pequena Vi — auditoria e validação

Este documento acompanha a revisão do código existente. Os estados abaixo serão
atualizados após implementação e execução das verificações. Não equivalem a uma
validação física do aplicativo.

## Problemas encontrados e prioridade

| Prioridade | Problema constatado                                                                           | Correção planejada                                                               |
| ---------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| P0         | Formulários dependem de estado temporário até salvar; fechar o processo pode perder rascunhos | Rascunhos persistentes, salvamento serializado e recuperação                     |
| P0         | Não existe autenticação Supabase nem isolamento de dados por conta                            | Auth real, SecureStore, bancos distintos por usuário e proteção de rotas         |
| P0         | Não existe fila de sincronização nem preservação de conflitos                                 | Outbox transacional, revisões, RPC idempotente e resolução explícita             |
| P1         | Biblioteca permite apenas título, sinopse e três cores                                        | Metadados, status, ações, capas, filtros e lixeira                               |
| P1         | Capítulos, editor e versões não existem                                                       | Modelo, editor mobile, autosave e restauração                                    |
| P1         | Áudios é somente uma informação de indisponibilidade                                          | Gravação persistente, reprodução e transcrição nativa opcional                   |
| P1         | Exportações e prévia não existem                                                              | Arquivos reais PDF, DOCX, EPUB e TXT                                             |
| P1         | Ideias não têm categorias, etiquetas ou vínculos                                              | Organização e conversão transacional em capítulo                                 |
| P1         | Planejamento, personagens e pesquisas não existem                                             | Registros editáveis vinculados ao livro                                          |
| P1         | Preferências usam UPDATE de linha única; linha ausente não é recriada                         | UPSERT e validação do estado persistido                                          |
| P2         | "Último livro" é o último atualizado, sem registrar acesso                                    | Acesso persistido, progresso e estatísticas calculados                           |
| P2         | Ações assíncronas dependem somente de estado React contra cliques repetidos                   | Bloqueio imediato por operação e feedback consistente                            |
| P2         | Nome visível continua Escreva                                                                 | Alterar para Pequena Vi, preservando slug, scheme, IDs nativos e banco existente |

## Configurações externas constatadas

- Existe `.env.example`; não existe `.env` com configuração do Supabase.
- Ainda não existem migrations PostgreSQL, buckets privados ou Edge Functions.
- O ambiente atual não disponibiliza Android SDK/ADB, Docker ou toolchain iOS.
- O Expo Go valida as funcionalidades compatíveis; Whisper exige Development Build.

## Situação inicial das funcionalidades

| Área                                               | Estado inicial                                | Evidência / dependência                               |
| -------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------- |
| Navegação de cinco abas e formulários              | Implementado e testado                        | 22 testes de integração do Router na entrega anterior |
| Biblioteca e ideias básicas                        | Implementado e testado                        | Repositório SQLite e formulários                      |
| Temas e tamanho do texto                           | Implementado e testado                        | Preferências persistentes                             |
| Renderização e gestos nativos                      | Implementado, aguardando teste em dispositivo | Testes automatizados não substituem o aparelho        |
| Auth, confirmação, recuperação e exclusão de conta | Pendente                                      | Supabase ausente                                      |
| Validação real dos serviços na nuvem               | Bloqueado por configuração externa            | Projeto Supabase e acesso necessários                 |
| Capítulos/editor/versões                           | Pendente                                      | Ainda não há código                                   |
| Sincronização e conflitos                          | Pendente                                      | Ainda não há código                                   |
| Organização criativa e metas                       | Pendente                                      | Ainda não há código                                   |
| Áudio e transcrição                                | Pendente                                      | Ainda não há código                                   |
| Prévia/personalização/exportações                  | Pendente                                      | Ainda não há código                                   |
| Perfil autenticado/notificações/lixeira            | Pendente                                      | Ainda não há código                                   |

## Plano de execução

1. Auditoria, identidade preservada e correções da base.
2. Migrations locais, rascunhos, biblioteca, capítulos e histórico.
3. Editor, organização de ideias, planejamento e produtividade.
4. Supabase Auth, isolamento, sincronização, RLS e Storage.
5. Áudio persistente, transcrição opcional e tratamento do Expo Go.
6. Personalização, prévia e exportações reais.
7. Testes completos, Expo Doctor, Metro e relatório final fiel aos resultados.

Não serão executados commits, push ou alterações irreversíveis no histórico Git.
