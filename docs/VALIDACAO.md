# Pequena Vi — validação de 19/12/2026

## Estado da revisão

O código anterior foi preservado, incluindo identificadores nativos, banco local,
migrations distribuídas e conteúdos do usuário. Não houve commit, push, publicação
ou contratação de serviços. A configuração fornecida foi colocada em .env.local,
que permanece ignorado pelo Git.

## Validação após a migration aplicada

O proprietário confirmou a execução da migration 001. A nova consulta ao projeto
real verificou seis pontos: Auth HTTP 200, três tabelas com HTTP 401 / `42501` e
duas RPCs com execução anônima recusada pelo mesmo código. Não é necessário
repetir a migration nem liberar acesso anônimo.

Os testes autenticados no projeto real ainda aguardam dois e-mails de teste sob
controle do responsável e a confirmação dos links. Não foram criadas contas,
enviadas mensagens ou gravados conteúdos no projeto real nesta rodada.
O relatório da consulta está em `.expo/supabase-public-check.json`, sem credenciais.

`npm run check` passou nesta rodada: TypeScript, ESLint sem avisos, 52 testes de
interface, 40 testes Node e Prettier. Os resultados de Expo Doctor, bundles e Metro
na tabela abaixo pertencem à rodada anterior. O teste opt-in autenticado não foi
iniciado: nenhum e-mail de teste foi fornecido até a conclusão desta rodada.

Correções desta rodada:

- O callback PKCE compartilha a troca do código entre remontagens e efeitos
  repetidos. A troca do banco após confirmar a conta não consome o código outra vez.
- A tela também descarta resultados de um link anterior ao receber outro link,
  permite nova tentativa após falha de rede e limpa o cache no logout.
- O cliente Auth e o transporte remoto agora são compartilhados entre aplicativo
  e teste de integração Node. Somente os acessos nativos ao armazenamento são adaptados.
- Upload usa ArrayBuffer, confere o tamanho real do arquivo e conserva caminhos
  locais por dispositivo. Os testes integram esse transporte com SQLite e PostgreSQL.
- O diagnóstico distingue limites de solicitação, permissões e configuração da API,
  evitando apresentar todo erro como falta de espaço no plano gratuito.
- Foi preparado `npm run test:supabase:live`, que usa e-mails reais autorizados,
  não registra senhas/tokens e gera relatório e limpeza restrita às contas do teste.

## Funcionalidades

| Área                                                                                               | Estado                                        | Evidência / limite                                                                                         |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Biblioteca, pesquisa, filtros, status, favoritos, arquivo e duplicação                             | Implementado e testado                        | SQLite e rotas; aparência/gestos precisam de aparelho                                                      |
| Capítulos, criação, ordem, duplicação e lixeira                                                    | Implementado e testado                        | Repositório e navegação                                                                                    |
| Editor formatado, imagens, alinhamento e concentração                                              | Implementado, aguardando teste em dispositivo | Ponte da WebView é substituída no Jest; motor nativo precisa de aparelho                                   |
| Autosave, rascunhos, nova tentativa e captura final                                                | Implementado e testado                        | Writer, SQLite e falha simulada na tela real                                                               |
| Histórico e restauração                                                                            | Implementado e testado                        | Snapshots e restauração no repositório; conferência visual pendente                                        |
| Categorias, etiquetas, vínculos e conversão de ideias                                              | Implementado e testado                        | Conversão transacional e relações SQLite; conferir formulários no aparelho                                 |
| Estrutura, linha do tempo, personagens, cenários, conflitos, objetivos, pesquisas, notas e tarefas | Implementado, aguardando teste em dispositivo | Registros persistentes por livro e rota real                                                               |
| Metadados, capa e personalização de páginas                                                        | Implementado, aguardando teste em dispositivo | Formulário e persistência; seleção de imagens depende do aparelho                                          |
| PDF, DOCX, EPUB e TXT                                                                              | Implementado e testado                        | Arquivos reais reabertos/inspecionados; leitores e compartilhamento nativos pendentes                      |
| Preferências, nome/foto e metas                                                                    | Implementado, aguardando teste em dispositivo | SQLite, contagens reais e persistência                                                                     |
| Cadastro, login, confirmação, recuperação, alteração de senha e logout                             | Implementado, aguardando teste em dispositivo | SDK real; formulários testados com SDK substituído; Auth remoto respondeu HTTP 200                         |
| Sessão segura e isolamento local entre contas                                                      | Implementado e testado                        | Partes Unicode, falha atômica, troca de banco após flush e falha de transição                              |
| Fila offline, idempotência, conflitos e restauração entre dispositivos                             | Implementado e testado                        | SQLite integrado a PostgreSQL embarcado com as RPCs da migration                                           |
| Tabelas e recusa de acesso anônimo no projeto real                                                 | Implementado e testado                        | Três tabelas e duas RPCs recusaram acesso anônimo com HTTP 401 / 42501                                     |
| Storage privado de imagens e áudios/documentos                                                     | Implementado, aguardando teste em dispositivo | SQL aplicado e transporte testado com PostgreSQL; upload/download no projeto real aguardam contas de teste |
| Validação autenticada de Auth/RLS/Storage no projeto real                                          | Bloqueado por configuração externa            | Aguardando e-mails autorizados, confirmação dos links e callbacks/SMTP                                     |
| Gravação e reprodução                                                                              | Pendente                                      | Tela Áudios informa indisponibilidade                                                                      |
| Transcrição Whisper                                                                                | Pendente                                      | Dependência existente; sem modelo ou integração ativa                                                      |
| Notificações e exclusão de conta                                                                   | Pendente                                      | Sem implementação ativa                                                                                    |
| Publicação em lojas                                                                                | Pendente                                      | Sem compilação/assinatura de produção                                                                      |

## Correções relevantes

- Corrigido StyleSheet.absoluteFillObject incompatível com os tipos da versão instalada.
- Atalhos de capítulos, personalização e exportação agora têm rotas e telas reais.
- Editor preserva rascunhos após erro, serializa saves e ignora leituras atrasadas.
- Captura final suspende a edição até confirmar a gravação.
- Uma tela aberta antes de uma atualização remota conserva sua revisão de origem;
  a primeira edição tardia preserva as duas versões, em vez de sobrescrever.
- Trocar de conta aguarda gravações e monta outro banco/pasta; falhas bloqueiam
  a transição com nova tentativa, mantendo a escrita anterior.
- Uma operação que perdeu a resposta mantém UUID e payload. Alterações posteriores
  da entidade aguardam essa resposta antes de serem enviadas.
- Pull pagina por sequência confirmada e inclui dependências; não pula registros
  por causa de uma revisão ainda não confirmada ou de um pai atualizado depois.
- Caminhos locais de arquivos nunca são enviados à nuvem.
- Arquivos privados não são publicados por URL pública e recebem UUID imutável.
- Preferências continuam preservadas; escrita no SQLite não depende da rede.
- Ajustada a transformação ESM do Jest para usar o sanitizador real.
- A dependência nativa WebView é substituída apenas no ambiente de testes.

## Verificações

Resultados obtidos nesta execução:

| Verificação                                               | Resultado                                                                        |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| TypeScript strict                                         | Aprovado                                                                         |
| ESLint sem avisos                                         | Aprovado                                                                         |
| Jest / React Native Testing Library                       | 52 testes aprovados                                                              |
| SQLite, PostgreSQL, exportações, arquivos e sessão segura | 40 testes Node aprovados                                                         |
| Compatibilidade Expo                                      | Dependências atualizadas e compatíveis                                           |
| Expo Doctor                                               | 20/20 verificações aprovadas                                                     |
| Bundles Android e iOS                                     | Ambos gerados; aproximadamente 9 MB por bundle Hermes                            |
| Prettier                                                  | Aprovado após corrigir os dois arquivos apontados na rodada final                |
| Metro e manifestos Expo Go                                | HTTP 200 no status e nos manifestos Android/iOS; servidor de validação encerrado |

O diagnóstico remoto confirmou Auth HTTP 200, cadastro e e-mail habilitados,
confirmação obrigatória e as três tabelas e duas RPCs protegidas. O diagnóstico
não criou contas, não enviou mensagens e não escreveu conteúdo no projeto real.

Os testes PostgreSQL executam a migration de produção em PGlite, com papéis
anon/authenticated e interfaces Auth/Storage mínimas para verificar as políticas.
Não substituem a infraestrutura Auth/Storage real do Supabase. Cobrem negação de
acesso anônimo, isolamento entre contas, referências estrangeiras recusadas,
arquivos privados, conflitos, retries idempotentes e dependências paginadas.

Os testes da interface usam o Router real e substituem persistência/recursos
nativos. O teste do editor substitui a ponte TenTap/WebView, mantendo a tela,
o writer, o sanitizador e a proteção de navegação da aplicação.

## Ações necessárias no painel

Siga [SUPABASE.md](SUPABASE.md): confirmar redirects PKCE e envio de e-mails.
A migration 001 já foi aplicada e a Data API está acessível. Não liberar acesso
anônimo, não desativar confirmação de e-mail e não repetir o SQL inicial.
Para o teste Node, adicionar temporariamente o callback local indicado no guia
e fornecer dois endereços novos de teste. SMTP próprio é necessário para enviar
a destinatários fora da equipe quando o projeto usa o provedor padrão.
Não é necessário enviar senha nem chave administrativa no chat.

## Roteiro físico pendente

1. Abrir pelo Expo Go, criar livro/capítulo e conferir teclado, formatação,
   imagens, concentração, autosave e reabertura sem rede.
2. Duplicar/reordenar/remover/restaurar capítulos e livros; conferir histórico.
3. Organizar ideias e planejamento, personalizar capa e exportar os quatro formatos.
4. Abrir PDF, Word e EPUB em leitores do aparelho e compartilhar/salvar os arquivos.
5. Cadastrar/confirmar/entrar, recuperar senha pelo mesmo dispositivo e sair.
6. Alternar contas e conferir que textos, fotos, rascunhos e arquivos não se misturam.
7. Usar dois aparelhos com a mesma conta, escrever sem rede, reconectar e resolver
   conflito sem perder nenhuma versão. Reinstalação só depois de confirmar a fila.
8. Baixar arquivos privados e utilizá-los sem rede. Verificar falhas de espaço
   em ambiente controlado sem descartar o arquivo original.
9. Conferir acessibilidade, temas, fontes ampliadas e telas pequenas.

Geração de bundle não comprova execução nativa. APK/IPA e testes físicos não foram
realizados neste ambiente.
