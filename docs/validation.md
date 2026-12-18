# Validação da etapa 1

Ambiente: Windows, Node.js 24.14.0, npm 11.9.0. Registro em 18/12/2026.

## Verificações automatizadas

Resultados obtidos nesta entrega, sobre a árvore de dependências do lockfile.

| Verificação                                               | Resultado           |
| --------------------------------------------------------- | ------------------- |
| Instalação `npm ci --prefer-offline --no-audit --no-fund` | Aprovada            |
| TypeScript strict                                         | Aprovado            |
| ESLint sem avisos                                         | Aprovado            |
| Jest e React Native Testing Library                       | 33 testes aprovados |
| Repositório com SQLite real, durabilidade e migrations    | 4 testes aprovados  |
| Prettier                                                  | Aprovado            |
| Dependências nativas compatíveis (`expo install --check`) | Aprovado            |
| Bundles Android e iOS (`expo export`)                     | Ambos gerados       |

Os testes de banco executam o repositório de produção com um adaptador para
`node:sqlite`; ele normaliza os objetos retornados para o formato do Expo SQLite.
As consultas e migrations são as mesmas da aplicação. Não se trata de validação
de APK/IPA nem de execução no dispositivo.

O empacotamento final contém somente os cinco arquivos de fonte usados e a família
Feather: 39 assets no total, incluindo recursos internos do Router. Os bundles
Hermes Android e iOS têm aproximadamente 3,8 MB cada. A configuração pública
do Expo foi validada com os alvos Android/iOS e o esquema `escreva://`.

## Correção do contexto de navegação

O erro de navegação relatado no Expo Go foi reproduzido em um teste com os layouts
de produção e corrigido migrando os imports externos de React Navigation para os
exports do Expo Router. Foram acrescentados 22 testes de integração: o total atual
é de 33 testes Jest/RNTL e quatro testes SQLite. Consulte
[a análise de causa, as rotas e a validação](navigation.md).

Esses testes usam os contextos reais do Router; o retorno HTTP 200 de um bundle,
sozinho, não verifica a renderização das telas. Criação/edição de capítulos ainda
não existe nesta versão e não é apresentada como validada.

## Verificação adicional de instalação e Expo Go

Após o relato de `EPERM` e `ENOTEMPTY`, a inspeção não encontrou processos Node
ativos. A instalação foi reconciliada com
`npm install --prefer-offline --no-audit --no-fund`, concluída sem erros. A árvore
completa (`npm ls --all`) não apresentou problemas e `expo install --check`
confirmou versões compatíveis. Não foi necessário alterar versões de pacotes.

`npm run check` passou novamente: tipagem, lint, 11 testes Jest/RNTL, 4 testes
SQLite e formatação. O servidor foi iniciado com
`npm run start:go -- --clear --max-workers 2 --port 8081`.

Foram solicitados os manifestos e os respectivos bundles de inicialização pela
interface de rede local, para os dois alvos:

| Alvo    | Manifesto                      | Bundle                    | Runtime        |
| ------- | ------------------------------ | ------------------------- | -------------- |
| Android | HTTP 200, configuração Expo Go | HTTP 200, 7.701.855 bytes | exposdk:58.0.0 |
| iOS     | HTTP 200, configuração Expo Go | HTTP 200, 7.719.033 bytes | exposdk:58.0.0 |

Endereço da sessão validada: `exp://192.168.1.2:8081`. Esse endereço depende da
rede do computador e pode mudar em outras sessões. A entrega dos bundles pelo
servidor foi validada; a renderização e a execução de módulos nativos em um
celular físico ainda dependem de abrir o projeto no Expo Go do aparelho.

## Roteiro manual pendente em Android e iOS

1. Abrir em uma instalação limpa: conferir as cinco abas e estados vazios,
   sem livros, nomes ou estatísticas de demonstração.
2. Criar livro com apenas título; tentar salvar título vazio; conferir validação.
3. Editar sinopse e capa; sair com alteração sem salvar; cancelar e continuar.
4. Criar vários livros; pesquisar com/sem acentos; ordenar e alternar lista/grade.
5. Registrar uma ideia sem título; confirmar título derivado do texto e contador.
6. Editar ideia, favoritar, pesquisar e aplicar filtro de favoritas.
7. Remover ideia: cancelar a confirmação e depois confirmar; conferir saída da lista.
8. Alternar temas e texto ampliado; fechar completamente e reabrir; conferir dados
   e preferências preservados.
9. Repetir criação/edição em modo avião; nenhum dado deve depender da rede.
10. Conferir telas com teclado, fonte do sistema ampliada, leitor de tela,
    celular estreito e tablet. Os rótulos e ações precisam continuar acessíveis.
11. Verificar Áudios: disponibilidade explicada e nenhuma permissão solicitada.
12. Simular falta de espaço em ambiente controlado: conferir erro compreensível,
    texto preservado no formulário, possibilidade de repetir e ausência de falso sucesso.

Não foram executados testes físicos, compilação nativa, autenticação, restauração
por conta, sincronização, gravação, transcrição ou exportação de livros. Esses fluxos
dependem do ambiente nativo ou de etapas ainda não implementadas.

## Dependências e segurança

`npm audit --package-lock-only` indicou 22 ocorrências moderadas na árvore de
ferramentas (glob/minimatch e dependentes), sem altas ou críticas, na consulta desta
entrega. A recomendação automática inclui downgrades incompatíveis do Expo/Jest;
não foi aplicado `audit fix --force`. Reavaliar atualizações compatíveis antes de
publicar. Esta versão não contém autenticação, credenciais ou integração remota.

Há cobertura para consultas parametrizadas, dados contendo apóstrofos e texto SQL,
edição sem duplicação, remoção lógica, restrições, rollback e proteção contra abertura
de um esquema de banco mais novo por uma versão antiga do aplicativo.
