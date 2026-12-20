# Pequena Vi

Aplicativo Android/iOS para escrever livros e guardar ideias, com SQLite offline,
editor de capítulos e integração Supabase. A identidade visual, os identificadores
nativos e o banco local original foram preservados.

## Executar no celular

Node.js 24 LTS e npm. As dependências já estão instaladas neste ambiente.

```powershell
cd 'C:\PEQ. VI\escreva'
npm ci
npm run start:go -- --clear --max-workers 2
```

Abra o QR Code no Expo Go compatível com SDK 58, na mesma rede do computador.
Para Development Build instalado, use `npm start`. A compilação local usa
`npm run android` ou, em macOS/Xcode, `npm run ios`. Não existe interface web;
o editor e a prévia usam WebView dentro do aplicativo mobile.

## Supabase

A URL e a chave pública fornecidas foram configuradas em `.env.local`, ignorado
pelo Git. O SDK já está instalado. Para outro ambiente, copie `.env.example`.
Nunca use chave administrativa ou senha do banco no aplicativo.

**A migration foi aplicada ao projeto. Não execute a migration 001 novamente.**
A API confirmou Auth disponível, três tabelas privadas e recusa de execução
anônima nas duas RPCs. A validação autenticada ainda depende de contas de teste
confirmadas e dos callbacks/e-mails configurados.
Siga [o procedimento completo](docs/SUPABASE.md), incluindo o teste remoto
opt-in. Nenhuma conta ou mensagem de teste foi criada automaticamente.

```powershell
node scripts/check-supabase.mjs
```

Em Perfil, use **Entrar ou criar conta**. Cadastro, confirmação de e-mail, login,
recuperação, alteração de senha e logout usam Supabase Auth. Os links PKCE devem
ser abertos na mesma instalação que os solicitou. A sessão fica no SecureStore;
a senha não é persistida.

Cada conta usa outro banco SQLite e outra pasta de arquivos. O espaço anterior
continua em `escreva-local-v1.db` e pode ser acessado novamente após sair da conta.
Ele não é importado ou enviado automaticamente para uma conta.

## Funcionalidades presentes

- Biblioteca: criação/edição, pesquisa, ordenação, filtros, favoritos, status,
  arquivamento, duplicação e lixeira com restauração.
- Capítulos: criação, escrita formatada com TenTap, autosave serializado,
  duplicação, reordenação, imagens, alinhamento do capítulo, concentração e histórico.
- Ideias: rascunhos, pesquisa, favoritas, categorias, etiquetas, vínculos e conversão
  transacional em capítulo. Salve o texto antes de usar a seção Organizar ideia.
- Planejamento por livro: estrutura, linha do tempo, personagens, cenários,
  conflitos, objetivos, pesquisa/referências, notas e tarefas editáveis.
- Personalização: capa/imagem, autor, subtítulo, dedicatória, agradecimentos,
  cores, fonte, margens, espaçamento e metas.
- Prévia contínua e geração de arquivos reais PDF, DOCX, EPUB e TXT, com
  compartilhamento pelo sistema. A prévia não representa a paginação exata do PDF.
- Preferências, nome/foto na conta, metas diárias/semanais e contagens de escrita
  calculadas a partir dos registros reais.
- Integração de sincronização: fila persistente, UUID idempotente, revisão no
  servidor, dependências paginadas, recuperação por conta e conflitos preservados.
- Arquivos em buckets privados; downloads explícitos pela tela Sincronização
  preparam imagens e documentos para uso offline.

A integração remota depende de aplicar o SQL no projeto real. Os testes locais
exercitam o PostgreSQL e o SQLite juntos; isso não equivale a um teste físico.

## Limites atuais

Gravação/reprodução, transcrição Whisper, notificações e exclusão de conta ainda
estão pendentes. Áudios informa sua indisponibilidade. A presença das dependências
não significa que essas funcionalidades estejam implementadas.

Dados do espaço local e alterações de conta ainda não sincronizadas podem ser
perdidos ao remover o aplicativo. Confira a fila antes de reinstalar. Se uma
gravação falhar, o editor mantém o conteúdo para nova tentativa e guarda rascunhos
sempre que o armazenamento permite; nenhum app pode garantir a última tecla
quando o sistema encerra o processo antes da gravação.

TXT contém texto e marcadores de imagem. EPUB é refluível e o leitor pode alterar
sua apresentação. DOCX depende das fontes e do suporte de layout do aplicativo
que o abrir; PDF e EPUB incorporam as fontes selecionadas. Abertura e
compartilhamento nos aplicativos do celular ainda precisam de validação física.

O aplicativo não contrata serviços, não altera o plano Supabase e não usa APIs
pagas de IA. Cotas gratuitas são administradas pelo proprietário no painel.

## Verificações

```powershell
npm run check
npx expo install --check
npx expo-doctor
npx expo export --platform android --platform ios --max-workers 2
```

`npm run check` executa TypeScript, ESLint, Jest/RNTL, testes Node e Prettier.
Os testes Node usam SQLite real e PostgreSQL embarcado (PGlite), aplicando a mesma
migration SQL de produção. Não precisam de Docker nem de um serviço pago.

[Relatório atual e pendências](docs/VALIDACAO.md).
[Arquitetura](docs/architecture.md).
[Pedido de revisão preservado](docs/pedido-revisao.md).
Os registros em `docs/validation.md` e `docs/navigation.md` descrevem a etapa inicial
e devem ser lidos como histórico.

## Estrutura

`src/app` contém rotas Expo Router; `src/features`, telas e serviços;
`src/core`, SQLite e arquivos; `src/shared`, componentes, tema e tipos.
`supabase/migrations` contém o esquema remoto e as políticas RLS.
O lockfile fixa as dependências validadas.

Lora e DM Sans usam SIL Open Font License; os textos estão em `assets/licenses`.
