# Correção do contexto de navegação

## Causa reproduzida

Com Expo Router 58.1.1, `useFormExit` importava `useNavigation` e `usePreventRemove`
de `@react-navigation/native` 7.5.4. O layout raiz também importava o provedor de
tema desse pacote externo. O Router usa sua implementação e seus próprios objetos
de contexto. A instalação externa estava consistente, mas os contextos eram diferentes.

O teste de regressão, antes da correção, reproduziu a mensagem exata:

```
Couldn't find a navigation object. Is your component inside NavigationContainer?
  useNavigation (@react-navigation/core)
  useFormExit (src/shared/hooks/useFormExit.ts)
  BookFormScreen (src/features/books/BookFormScreen.tsx)
```

O component stack apontava para a primeira linha do componente, onde aparece
`useLocalSearchParams`, mas o hook que lançava o erro era `useNavigation` dentro de
`useFormExit`. A mesma proteção é usada pelo formulário de ideias.

Desde o SDK 56, imports externos de `@react-navigation/*` em código de aplicação
devem ser substituídos pelos pontos de entrada correspondentes do Router. O SDK 58
também retirou a reescrita automática desses imports em dependências. Referências:
[migração 55–56](https://docs.expo.dev/router/migrate/sdk-55-to-56/) e
[migração 57–58](https://docs.expo.dev/router/migrate/sdk-57-to-58/).

## Alterações

- `useFormExit` importa `usePreventRemove` e `useRouter` de `expo-router`.
- Descartar alterações atualiza o estado da proteção e chama `repeat()`, fornecido
  pelo callback do Router 58. Isso retoma a saída bloqueada sem repetir o alerta.
- Cancelar preserva o texto e mantém a proteção. Falha de salvamento também mantém
  o formulário protegido; sucesso libera a saída antes de voltar/substituir a rota.
- O tema de navegação usa `DarkTheme`, `DefaultTheme` e `ThemeProvider` de
  `expo-router`, mantendo as cores e fontes existentes.
- `@react-navigation/native` foi removido do manifesto e do lockfile, junto às
  dependências exclusivas desse pacote: sete pacotes removidos no total pelo npm.
- ESLint impede novos imports de `@react-navigation/*` em `src`.
- A âncora `(tabs)` do Stack raiz mantém uma tela de fundo e um retorno válido
  quando um formulário modal é aberto diretamente por link.

Nenhum `NavigationContainer` manual foi criado. `useLocalSearchParams` permanece
nas telas, importado de `expo-router`, com parâmetros locais tipados.

## Estrutura revisada

```
expo-router/entry → ExpoRoot (container gerenciado pelo Router)
└── src/app/_layout.tsx
    └── SQLiteProvider → WorkspaceProvider → tema da aplicação
        └── tema de navegação do expo-router → Stack
            ├── (tabs)/_layout.tsx → Tabs
            │   ├── index.tsx              /
            │   ├── biblioteca.tsx         /biblioteca
            │   ├── ideias.tsx             /ideias
            │   ├── audios.tsx             /audios
            │   └── perfil.tsx             /perfil
            ├── novo-livro.tsx             /novo-livro
            ├── livro/[id].tsx             /livro/:id
            ├── ideia/[id].tsx             /ideia/:id (inclui /ideia/nova)
            └── +not-found.tsx             endereços indisponíveis
```

Os arquivos de rota reexportam as telas de `features`; elas são renderizadas pelo
Stack. `Stack` e `Tabs` já fornecem a renderização das rotas filhas nos seus
layouts; nenhum `Slot` adicional é necessário nesses layouts. O teste de retorno
sem histórico usa `Slot` em um layout de teste para exercitar a alternativa
defensiva de `useFormExit`.

Os provedores de fontes/SQLite podem aguardar recursos antes de montar o Stack;
eles não iniciam navegação nesse período. A falha reproduzida ocorria depois da
montagem do navegador, ao consultar o contexto externo.

## Validação

`tests/navigation.test.tsx` usa `renderRouter('src/app')`, os layouts de produção,
os hooks reais do Router e o `useFormExit` real. Somente persistência e recursos
nativos indisponíveis no Jest são substituídos. A suíte tem 22 casos:

- Abertura direta dos quatro formulários de criação/edição com parâmetros corretos.
- Criação e edição de livros/ideias a partir das listas, com retorno após salvar.
- Cancelamento e descarte de texto não salvo, sem alertas repetidos indevidamente.
- Preservação de texto e proteção após erro de salvamento.
- Retorno seguro para biblioteca/ideias ao salvar sem histórico de navegação.
- Identificadores inexistentes, cinco abas, temas claro/escuro no contexto do Router.
- Página indisponível para um endereço de capítulo ainda não implementado.

Os testes unitários anteriores simulavam o Router e `useFormExit` para isolar
validação de formulários; eles não cobriam a integração que falhou. A suíte nova
reproduziu o erro antes da correção e passou após a migração dos imports.

A suíte completa contém 33 testes Jest/RNTL e quatro testes SQLite. Os comandos
de qualidade continuam em `npm run check`. A compatibilidade de dependências é
verificada com `npx expo install --check`. O projeto continua usando módulos
compatíveis com Expo Go e não requer uma nova compilação nativa para essa correção.

Depois da correção e da remoção da dependência externa, `npm run check` passou
integralmente e o servidor foi reiniciado em modo Expo Go com cache limpo. Os dois
manifestos e seus bundles responderam HTTP 200 pela rede local: Android com
7.301.703 bytes e iOS com 7.318.881 bytes. O endpoint `/status` confirmou
`packager-status:running`. A compilação inicial levou aproximadamente 59 segundos;
a primeira requisição de diagnóstico, limitada a 55 segundos, expirou. A repetição
após a compilação terminou com sucesso para ambos os alvos.

**Capítulos:** esta entrega ainda não tem rotas ou editor de capítulos. Criação e
edição de capítulos seguem pendentes na etapa 3. O teste de endereço indisponível
não representa a implementação ou validação desses fluxos.

Jest valida os contextos e as transições de rota; a conferência visual e os gestos
nativos no telefone precisam ser repetidos no Expo Go após recarregar o projeto.
