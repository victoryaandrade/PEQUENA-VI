# Escreva

**Escreva sem perder suas ideias.**

Aplicativo mobile para Android e iOS, destinado a transformar ideias, textos e,
nas próximas etapas, gravações de voz em livros. Esta entrega contém a estrutura
inicial e um primeiro fluxo de livros e ideias com persistência local real.

## Estado desta entrega

Versão **0.1.0 — etapa 1**. Não é a implementação completa do briefing.

- Cinco abas com Expo Router: Início, Biblioteca, Ideias, Áudios e Perfil.
- Identidade visual própria, capas tipográficas e ícone original.
- Temas claro, escuro e automático; tamanho de texto ajustável e persistente.
- Fontes Lora e DM Sans embarcadas; funcionamento sem download de fontes.
- Criação e edição de título, sinopse e cor de livros locais.
- Pesquisa de livros por título/sinopse, ordenação recente/alfabética, lista/grade.
- Criação e edição de ideias independentes, pesquisa, favoritas e remoção lógica.
- Contagem de palavras/caracteres e título opcional nas ideias.
- SQLite com migration transacional, UUIDs, índices e consultas parametrizadas.
- Validação, proteção de alterações ao sair, tentativa de salvamento após falhas.
- Configuração de Development Build, TypeScript strict, ESLint, Prettier e CI.

**Dados locais não têm backup nesta versão.** Remover o aplicativo pode apagá-los.
Ainda não há login, sincronização, editor de capítulos, gravação, transcrição,
lixeira acessível, histórico de versões ou exportação. Áudios informa sua
indisponibilidade. Nenhum conteúdo de usuário é pré-carregado ou inventado.

## Tecnologias e arquitetura

Expo SDK 58 estável, React Native 0.88, React 19.3, TypeScript 6, Expo Router,
Expo SQLite, Expo Crypto, React Hook Form, Zod, Jest e React Native Testing Library.
O `package-lock.json` fixa a árvore validada. Os pacotes nativos usam as versões
compatíveis indicadas por `expo install`.

```
src/
  app/                       rotas e navegação
  core/database/              abertura e migrations SQLite
  features/
    books/                    biblioteca, capas e formulário
    ideas/                    central de ideias e formulário
    home/                     início com conteúdo local
    audio/                    informação de disponibilidade
    profile/                  aparência e armazenamento
    workspace/                contexto, repositório e validações
  shared/
    components/               componentes acessíveis
    hooks/                    proteção de navegação
    theme/                    cores, fontes e temas
    types/                    entidades locais
    utils/                    pesquisa e contagem
assets/                       ícones e licenças
docs/                         briefing, arquitetura e validação
tests/                        formulários, regras e SQLite real
scripts/                      geração dos ícones
.github/workflows/            validação contínua
```

[Arquitetura, modelo de dados e planejamento](docs/architecture.md).
[Briefing integral fornecido](docs/brief-original.md).

## Pré-requisitos e instalação

Node.js 24 LTS e npm. Ambiente de desenvolvimento desta entrega: Windows,
Node 24.14.0 e npm 11.9.0. Para compilação Android local, também Android Studio,
SDK Android e JDK compatível com a versão do Expo. Para compilação iOS local,
macOS e Xcode. Um iPhone pode executar Expo Go sem compilação local no Windows.

```powershell
cd 'C:\PEQ. VI\escreva'
npm ci
npm run start:go
```

Abra o QR Code com uma versão do Expo Go compatível com SDK 58. Celular e
computador precisam conseguir se comunicar pela rede. As funcionalidades desta
entrega são compatíveis com Expo Go. O alvo do projeto é exclusivamente mobile;
não há script de site, Next.js ou interface web.

### Instalação no Windows: EPERM ou ENOTEMPTY

Interrompa o servidor Expo com `Ctrl+C` antes de instalar dependências. Aguarde
qualquer instalação anterior terminar e use apenas um terminal para a instalação
deste projeto. A reconciliação validada neste ambiente é:

```powershell
cd 'C:\PEQ. VI\escreva'
npm install --prefer-offline --no-audit --no-fund
npx expo install --check
npm run start:go -- --clear --max-workers 2
```

As opções `--no-audit` e `--no-fund` apenas separam a instalação dos relatórios;
a auditoria de segurança continua disponível com `npm audit`. Não use
`audit fix --force` como correção de bloqueios de arquivos. O `--clear` do Expo
recria o cache do Metro, sem apagar os livros e ideias do aplicativo.

Depois da instalação, basta `npm run start:go` para iniciar novamente. O comando
`npm start` seleciona Development Build; use `start:go` para testar no Expo Go.

## Development Build

O projeto inclui `expo-dev-client`, esquema `escreva://` e perfis em `eas.json`.

Com o ambiente nativo local instalado:

```sh
npm run android
# Somente no macOS com Xcode:
npm run ios
```

Esses scripts chamam `expo run:android` e `expo run:ios`, que geram e compilam o
projeto nativo. Depois de instalar o Development Build no dispositivo:

```sh
npm start
```

Como alternativa opcional, uma conta Expo pode usar os perfis do EAS Build:

```sh
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform ios --profile development
```

Essas compilações dependem da configuração da conta Expo, assinatura de aplicativos
e cotas do serviço. Não foram disparadas nesta entrega e nenhum plano foi contratado.
O identificador `app.escreva.mobile` deve ser confirmado antes da publicação.
Adicionar whisper.rn na etapa 5 exigirá um novo Development Build; Expo Go não
carrega módulos nativos arbitrários.

## Banco local e migrations

O SQLiteProvider abre `escreva-local-v1.db`. `migrateDatabase` ativa WAL e chaves
estrangeiras, lê `PRAGMA user_version` e executa migrations pendentes em transação.
A migration `src/core/database/migrations/001-initial.ts` é aplicada automaticamente
ao abrir o aplicativo. Não há comando manual nem necessidade de instalar SQLite.

Para evoluir o esquema, adicionar uma nova migration e atualizar o executor;
nunca alterar retroativamente uma migration distribuída, apagar o banco ou
recriar tabelas com dados. A recuperação após reinstalação depende da futura
sincronização: esta versão apenas preserva dados entre aberturas da mesma instalação.

Os formulários têm salvamento **explícito**. O salvamento automático do editor
pertence à etapa 3 e não está implementado. A confirmação só aparece por meio do
retorno à lista após a gravação bem-sucedida; em caso de falha, o texto fica no formulário.

## Supabase e ambiente

O Supabase ainda não é utilizado. Nenhuma credencial é necessária para executar
a etapa 1. `.env.example` reserva as variáveis públicas para a etapa 2:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Antes de habilitar login, implementar Supabase Auth, persistência de sessão com
SecureStore, atualização de tokens, confirmação/recuperação por callback mobile
e bancos locais isolados por usuário. O esquema `escreva://` já está registrado,
mas os callbacks de autenticação ainda não existem.

Migrations PostgreSQL, RLS, funções de sincronização e buckets privados serão
adicionados na etapa 4. Ainda não há migration Supabase para executar; não enviar
dados reais a tabelas sem RLS. Nunca incluir `service_role`, senhas ou tokens no
código. `.env` e arquivos locais de banco são ignorados pelo Git.

O projeto adotará inicialmente o plano gratuito do Supabase. Cotas de banco,
armazenamento e transferência precisam ser verificadas antes de ativar o serviço;
não há upgrade automático planejado nem serviços pagos integrados.

## Sincronização e transcrição

São funcionalidades planejadas, ainda indisponíveis. O plano de sincronização
inclui fila SQLite persistente, operações UUID idempotentes, revisões verificadas
no servidor, recuperação por conta e conflitos com as duas versões preservadas.
Consulte [as regras previstas](docs/architecture.md).

A transcrição será local com Whisper.cpp/whisper.rn e modelo Tiny ou Base
multilíngue, com download explícito, progresso e cancelamento. Não há modelo
baixado nesta entrega, nenhuma permissão de microfone solicitada e nenhum áudio
enviado a serviços de IA. Expo Audio e FileSystem serão integrados na etapa 5.

## Verificações

```sh
npm run typecheck
npm run lint
npm test
npm run test:database
npm run format:check
# Todas as verificações acima:
npm run check
# Compatibilidade de dependências nativas:
npx expo install --check
# Empacotamento de JavaScript e assets mobile, sem gerar APK/IPA:
npx expo export --platform android --platform ios
```

Jest/RNTL valida formulários, mensagens, entradas em português e preservação do
texto após erro. `test:database` executa o repositório com SQLite real do Node 24,
incluindo reabertura do arquivo, edição sem duplicação, favoritos, remoção lógica,
restrições e rollback. Pode emitir o aviso experimental de `node:sqlite`.
Isso não substitui um teste com Expo SQLite no dispositivo.

[Registro de validação e roteiro manual](docs/validation.md). A configuração
GitHub Actions repete as verificações e o empacotamento ao fazer push/abrir PR;
a execução remota depende de o projeto ser publicado em um repositório GitHub.

Os testes de integração do Router usam os layouts reais de `src/app`, sem simular
os hooks de navegação. A análise da falha de contexto, a correção e a relação das
rotas cobertas estão em [navegação](docs/navigation.md). No SDK 58, use os exports de
`expo-router` para tema e proteção de saída; o lint impede imports externos de
`@react-navigation/*` no código da aplicação.

## Próximas entregas

| Etapa                                                               | Estado                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------ |
| 1. Estrutura, navegação, identidade, ambiente e componentes         | Implementada; validação nativa em dispositivo pendente |
| 2. Cadastro, login, recuperação e sessão Supabase                   | Pendente                                               |
| 3. Biblioteca completa, capítulos e editor com autosave             | Pendente; biblioteca local básica já disponível        |
| 4. Sincronização, conflitos, versões, RLS e Storage                 | Pendente                                               |
| 5. Gravação, reprodução e transcrição offline                       | Pendente                                               |
| 6. Planejamento, personagens, pesquisas, metas e vínculos de ideias | Pendente                                               |
| 7. Personalização completa, prévia, PDF, DOCX, EPUB e TXT           | Pendente                                               |
| 8. Perfil autenticado, refinamento e publicação                     | Pendente                                               |

## Licenças

Lora e DM Sans são distribuídas sob SIL Open Font License; os textos estão em
`assets/licenses`. Feather vem de `@expo/vector-icons`. O ícone e as composições
de capas do Escreva foram criados neste projeto. O script
`scripts/generate-brand-assets.ps1` recria os PNGs no Windows com System.Drawing.
