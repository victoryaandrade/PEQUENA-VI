Realize uma revisão completa de todo o código existente do aplicativo Pequena Vi.

O objetivo é corrigir todos os erros encontrados, concluir as funcionalidades pendentes e transformar o projeto em um aplicativo mobile funcional, seguro, estável e bem organizado.

Não recrie o projeto do zero. Preserve a identidade visual, a arquitetura, as funcionalidades existentes e os dados já armazenados.

## 1. Auditoria completa

Analise todos os arquivos, dependências, componentes, telas, rotas, serviços, hooks, bancos de dados e configurações do projeto.

Identifique:

- Erros de execução.
- Erros de renderização.
- Erros de navegação.
- Erros de TypeScript.
- Dependências incompatíveis ou duplicadas.
- Problemas de desempenho.
- Falhas de segurança.
- Funcionalidades incompletas.
- Botões sem funcionamento.
- Telas com dados fictícios.
- Problemas de persistência.
- Problemas de sincronização.
- Código duplicado ou desnecessário.

Crie uma lista de problemas encontrados e organize as correções por prioridade.

## 2. Navegação

Revise completamente a estrutura do Expo Router.

Garanta que:

- Todas as rotas funcionem.
- Todos os botões direcionem para as telas corretas.
- Seja possível retornar às telas anteriores.
- Os parâmetros das rotas sejam recebidos corretamente.
- Não existam conflitos entre Stack, Tabs e Slot.
- Não ocorram erros relacionados ao NavigationContainer ou useLocalSearchParams.
- As áreas autenticadas estejam corretamente protegidas.

Teste individualmente todas as rotas.

## 3. Autenticação

Garanta o funcionamento real de:

- Cadastro.
- Login.
- Confirmação de e-mail.
- Recuperação de senha.
- Alteração de senha.
- Persistência da sessão.
- Logout.
- Exclusão da conta.

Utilize Supabase Auth.

Cada usuário deverá acessar exclusivamente seus próprios conteúdos.

Não utilizar autenticação fictícia ou credenciais fixas.

## 4. Tela inicial

Torne todos os atalhos funcionais.

Garanta a atualização automática de:

- Nome do usuário.
- Projetos recentes.
- Último livro acessado.
- Progresso de escrita.
- Metas.
- Ideias recentes.
- Estatísticas.

Todas as informações devem ser obtidas a partir dos dados reais do usuário.

## 5. Biblioteca de livros

Implemente e valide:

- Criar livro.
- Visualizar livro.
- Editar livro.
- Duplicar livro.
- Excluir livro.
- Arquivar livro.
- Favoritar livro.
- Pesquisar livros.
- Filtrar e ordenar livros.
- Alterar status.
- Personalizar capa.

Garanta que as informações permaneçam salvas após fechar o aplicativo.

## 6. Capítulos e editor

Garanta o funcionamento completo de:

- Criação de capítulos.
- Edição.
- Exclusão.
- Duplicação.
- Reordenação.
- Salvamento automático.
- Formatação de textos.
- Negrito.
- Itálico.
- Sublinhado.
- Títulos e subtítulos.
- Listas.
- Citações.
- Alinhamento.
- Inserção de imagens.
- Desfazer e refazer.
- Contagem de palavras e caracteres.
- Histórico de versões.
- Recuperação de textos.
- Modo de concentração.

Garanta que o teclado não cubra campos ou botões importantes.

O usuário não poderá perder seu texto ao fechar o aplicativo, trocar de tela ou perder a conexão com a internet.

## 7. Central de ideias

Implemente todas as funcionalidades de:

- Criar ideias.
- Editar ideias.
- Excluir ideias.
- Favoritar ideias.
- Pesquisar.
- Organizar por categorias.
- Adicionar etiquetas.
- Vincular ideias aos livros.
- Vincular ideias aos capítulos.
- Transformar ideias em capítulos.

## 8. Planejamento literário

Implemente o funcionamento real das ferramentas de:

- Estrutura narrativa.
- Linha do tempo.
- Planejamento de capítulos.
- Personagens.
- Cenários.
- Conflitos.
- Objetivos.
- Pesquisas.
- Referências.
- Anotações.
- Lista de tarefas.

Todos os dados deverão ser editáveis, persistentes e associados ao livro correspondente.

## 9. Gravação e reprodução de áudio

Utilize Expo Audio para implementar:

- Gravar.
- Pausar.
- Continuar gravação.
- Finalizar.
- Reproduzir.
- Pausar reprodução.
- Avançar e retroceder.
- Renomear gravação.
- Excluir gravação.
- Visualizar duração.
- Vincular gravações a livros, ideias e capítulos.

Trate corretamente as permissões de microfone, interrupções e falta de espaço.

Garanta que nenhuma gravação seja descartada automaticamente em caso de erro.

## 10. Transcrição gratuita de áudio

Implemente a transcrição utilizando Whisper.cpp por meio da biblioteca whisper.rn.

Requisitos:

- Transcrição diretamente no dispositivo.
- Funcionamento offline após o download do modelo.
- Suporte ao português brasileiro.
- Utilização de modelos multilíngues leves.
- Indicador de progresso.
- Cancelamento.
- Nova tentativa em caso de falha.
- Edição do texto transcrito.
- Associação ao livro ou capítulo.
- Preservação do áudio original.

Não utilizar APIs pagas de inteligência artificial.

Como o Whisper exige dependências nativas, configure corretamente o Development Build.

No Expo Go, as funcionalidades compatíveis devem continuar funcionando normalmente. Caso a transcrição não esteja disponível nesse ambiente, apresente uma mensagem explicativa sem causar falhas no restante do aplicativo.

## 11. Personalização dos livros

Implemente:

- Escolha de capas.
- Upload de imagens.
- Alteração de cores.
- Escolha de fontes.
- Tamanho de fonte.
- Margens.
- Espaçamento.
- Nome do autor.
- Título e subtítulo.
- Dedicatória.
- Agradecimentos.
- Numeração de páginas.

Todas as alterações deverão aparecer na prévia do livro e nos formatos de exportação que suportarem essas configurações.

## 12. Exportação

Implemente exportações reais e válidas nos formatos:

- PDF.
- Word (.docx).
- EPUB (.epub).
- Texto simples (.txt).

Garanta que os arquivos possam ser abertos, salvos e compartilhados.

Não criar botões que apenas simulem a exportação.

Utilize bibliotecas gratuitas e preserve a estrutura e a formatação da obra conforme as possibilidades de cada formato.

## 13. Banco de dados e persistência

Revise completamente a implementação do SQLite e do Supabase.

Verifique:

- Tabelas.
- Relacionamentos.
- Chaves estrangeiras.
- Migrations.
- Índices.
- Restrições.
- Consultas.
- Tratamento de erros.
- Integridade dos dados.
- Isolamento entre usuários.

Todas as funcionalidades deverão possuir persistência real.

Não armazenar dados importantes exclusivamente em estados temporários do React.

## 14. Sincronização offline e online

Garanta que o aplicativo funcione sem internet após a autenticação inicial e a preparação dos recursos locais necessários.

Ao recuperar a conexão, sincronize os dados com o Supabase.

Implemente:

- Fila persistente de sincronização.
- Tentativas automáticas.
- Controle de versões.
- Prevenção de duplicações.
- Tratamento de conflitos.
- Indicadores de sincronização.
- Recuperação dos dados ao reinstalar o aplicativo.

Em caso de conflito entre versões locais e remotas, preserve ambas.

Nunca sobrescreva automaticamente um conteúdo importante.

## 15. Perfil e configurações

Garanta o funcionamento de:

- Alteração do nome.
- Foto de perfil.
- Configurações da conta.
- Modo claro.
- Modo escuro.
- Preferências de escrita.
- Metas.
- Notificações.
- Gerenciamento de armazenamento.
- Privacidade.
- Histórico de versões.
- Lixeira.
- Logout.

Todas as preferências devem permanecer salvas.

## 16. Identidade visual e usabilidade

Preserve a identidade visual existente do aplicativo.

Padronize:

- Botões.
- Ícones.
- Tipografia.
- Cores.
- Espaçamentos.
- Formulários.
- Modais.
- Mensagens.
- Animações.
- Cabeçalhos.
- Navegação inferior.

Corrija textos cortados, elementos sobrepostos, campos desalinhados e problemas em diferentes tamanhos de tela.

Mantenha o aplicativo elegante, minimalista, literário e aconchegante.

Atualize o nome apresentado ao usuário para Pequena Vi, mantendo as configurações técnicas existentes quando necessário para não quebrar o projeto.

## 17. Tratamento de erros

Todas as operações devem possuir:

- Indicador de carregamento.
- Mensagem de sucesso.
- Mensagem de erro compreensível.
- Validação dos dados.
- Tratamento de conexão indisponível.
- Opção de tentar novamente.
- Proteção contra ações duplicadas.
- Confirmação para exclusões importantes.

Uma falha em uma funcionalidade não deverá derrubar o aplicativo inteiro.

## 18. Segurança

Revise as políticas RLS do Supabase e o armazenamento de arquivos.

Garanta que:

- Nenhum usuário consiga acessar dados de outra conta.
- Nenhuma senha seja armazenada manualmente.
- Nenhuma chave administrativa esteja exposta.
- Nenhuma informação sensível seja enviada ao GitHub.
- Arquivos privados permaneçam protegidos.
- Sessões sejam armazenadas adequadamente.
- Dados locais sejam isolados por usuário.

Revise o .gitignore e o .env.example.

## 19. Tecnologias e custos

Priorize tecnologias gratuitas e de código aberto.

Não contratar serviços pagos, APIs pagas ou assinaturas sem autorização.

Respeite os limites do plano gratuito do Supabase.

Quando houver limitações de armazenamento, processamento ou compatibilidade, informe claramente e preserve os dados locais.

## 20. Testes obrigatórios

Realize testes unitários, de integração e de navegação.

Valide os seguintes cenários:

- Criar uma conta.
- Fazer login.
- Recuperar senha.
- Criar um livro.
- Criar um capítulo.
- Escrever e formatar um texto.
- Registrar uma ideia.
- Gravar e reproduzir áudio.
- Transcrever áudio em um ambiente compatível.
- Personalizar um livro.
- Exportar uma obra.
- Fechar e reabrir o aplicativo.
- Escrever sem internet.
- Recuperar a conexão.
- Resolver conflitos de sincronização.
- Recuperar conteúdos sincronizados em outro dispositivo.
- Excluir e restaurar conteúdos.
- Alternar entre diferentes contas.

Execute verificações de TypeScript, ESLint, testes automatizados e Expo Doctor.

Corrija os erros encontrados e repita as validações.

## 21. Validação no Expo

Garanta que o projeto possa ser iniciado corretamente.

Valide:

- Inicialização do Metro.
- Compatibilidade das dependências.
- Geração do bundle Android.
- Rotas.
- Inicialização no Expo Go das funcionalidades compatíveis.
- Configuração do Development Build.

Não execute múltiplas instalações de dependências simultaneamente.

Informe o comando exato que devo utilizar para testar no celular e, quando houver suporte, visualizar pelo navegador.

Não considere a geração do bundle como prova de que todas as funcionalidades foram testadas em um dispositivo físico.

## 22. Relatório final

Crie um arquivo docs/VALIDACAO.md contendo uma lista de todas as funcionalidades com os seguintes status:

- Implementado e testado.
- Implementado, aguardando teste em dispositivo.
- Pendente.
- Bloqueado por configuração externa.

Descreva os erros encontrados, as correções realizadas, os testes executados e as configurações que ainda dependem de mim.

Atualize o README com os comandos necessários para executar o aplicativo.

Não declare que uma funcionalidade está concluída se ela ainda não funciona.

## INSTRUÇÃO PRINCIPAL

Não quero apenas uma análise ou sugestões de melhorias. Quero que você implemente as correções e conclua as funcionalidades, trabalhando por etapas até resolver os problemas encontrados.

Não deixe botões decorativos, telas fictícias, funções vazias, dados simulados ou funcionalidades incompletas sem indicação.

Preserve todo o código funcional existente.

Execute os testes a cada etapa e não introduza novos erros ao corrigir problemas anteriores.

Não faça push, commits ou alterações irreversíveis no histórico do Git sem minha autorização.

O objetivo final é entregar o Pequena Vi como um aplicativo realmente funcional, confiável, seguro e pronto para testes completos por usuários.
