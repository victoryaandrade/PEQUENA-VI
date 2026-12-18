# PROJETO ESCREVA

## 1. Objetivo do aplicativo

Desenvolva do zero um aplicativo mobile chamado **Escreva**, destinado a escritores e pessoas que desejam transformar suas ideias, pensamentos, histórias, experiências e gravações de voz em livros.

O aplicativo deverá ser uma biblioteca criativa pessoal, reunindo planejamento, organização, escrita, gravação, transcrição, revisão e personalização de livros em um único ambiente.

O aplicativo deverá transmitir uma sensação de criatividade, tranquilidade, elegância e organização.

Não desenvolver uma landing page, site institucional ou aplicação Next.js. O foco será exclusivamente um aplicativo mobile para Android e iOS.

## 2. Tecnologias

Utilize:

- React Native.
- Expo.
- TypeScript.
- Expo Router.
- Supabase Auth para autenticação.
- Supabase PostgreSQL para banco de dados na nuvem.
- Supabase Storage para armazenamento de arquivos.
- Expo SQLite para banco de dados local.
- Expo SecureStore para armazenamento seguro de credenciais de sessão.
- Expo Audio para gravação e reprodução.
- Expo FileSystem para gerenciamento de arquivos.
- Whisper.cpp por meio da biblioteca whisper.rn para transcrição offline.
- React Hook Form e Zod para formulários e validações.
- Jest e React Native Testing Library para testes.

Utilize versões estáveis e compatíveis entre si.

Priorize tecnologias gratuitas e de código aberto. Não adicione serviços pagos ou assinaturas sem autorização.

Configure um Development Build do Expo para permitir a utilização de bibliotecas nativas. Mantenha compatibilidade com o Expo Go nas funcionalidades em que isso for possível.

## 3. Identidade visual

Crie uma identidade visual elegante, minimalista, acolhedora e inspirada em livros, bibliotecas, cadernos de escrita e editoras literárias.

Utilize uma paleta com tons naturais e quentes.

Sugestão de cores:

- Marrom escuro: #493630.
- Bege: #E8DED2.
- Creme: #F7F3ED.
- Branco suave: #FFFCF8.
- Terracota: #B4826D.
- Marrom acinzentado: #80716A.

Diretrizes:

- Tipografia serifada elegante nos títulos.
- Tipografia simples e confortável nos textos.
- Ícones delicados e consistentes.
- Bordas suavemente arredondadas.
- Sombras discretas.
- Espaçamentos confortáveis.
- Animações suaves.
- Pouca informação visual.
- Interface intuitiva.
- Modo claro e escuro.
- Acessibilidade e bom contraste.
- Layout adaptado para diferentes tamanhos de celulares.

Evite uma aparência genérica de painel administrativo. O aplicativo deve parecer uma ferramenta criativa de escrita.

Frase principal da marca:

**Escreva sem perder suas ideias.**

## 4. Autenticação e cadastro

Implemente:

- Tela de boas-vindas.
- Tela de login.
- Tela de criação de conta.
- Recuperação de senha.
- Confirmação de e-mail, quando configurada.
- Encerramento de sessão.

O cadastro deverá solicitar:

- Nome.
- E-mail.
- Senha.
- Confirmação de senha.

A tela inicial deverá apresentar apenas as opções necessárias:

- Entrar.
- Criar conta.

Não utilizar dois botões diferentes que redirecionam para o mesmo formulário de login.

Após o primeiro acesso, manter a sessão autenticada para que o usuário não precise informar e-mail e senha toda vez que abrir o aplicativo.

Permitir que um usuário já autenticado continue escrevendo offline.

Quando o usuário reinstalar o aplicativo ou trocar de dispositivo, deverá conseguir recuperar todos os dados que foram sincronizados com sua conta.

Nunca armazenar senhas diretamente no banco de dados da aplicação.

Configurar corretamente os redirecionamentos de confirmação de e-mail e recuperação de senha no ambiente mobile.

## 5. Tela inicial

Após o login, apresentar uma página inicial personalizada.

Exibir:

- Saudação com o nome do usuário.
- Último livro acessado.
- Botão para continuar escrevendo.
- Projetos recentes.
- Ideias recentes.
- Meta de escrita.
- Progresso dos livros.
- Atalhos para criar livro, escrever ideia e gravar áudio.

A interface deve ser simples e não apresentar informações desnecessárias.

## 6. Navegação principal

Utilizar uma barra de navegação inferior com cinco abas:

- Início.
- Biblioteca.
- Ideias.
- Áudios.
- Perfil.

As demais funcionalidades deverão ser acessadas dentro dessas áreas ou dos respectivos livros.

## 7. Biblioteca pessoal

Cada usuário terá sua própria biblioteca de livros.

Permitir:

- Criar livros.
- Editar livros.
- Duplicar livros.
- Arquivar livros.
- Favoritar livros.
- Excluir livros.
- Pesquisar livros.
- Filtrar e ordenar livros.
- Alternar entre visualização em lista e grade.

Apresentar as capas dos livros de maneira semelhante a uma biblioteca pessoal.

Status disponíveis:

- Ideia.
- Planejamento.
- Em andamento.
- Em revisão.
- Concluído.
- Arquivado.

## 8. Criação de livros

Ao criar um livro, permitir informar:

- Título.
- Subtítulo.
- Nome do autor.
- Gênero literário.
- Sinopse.
- Descrição.
- Objetivo do livro.
- Público-alvo.
- Capa.
- Data de criação.
- Meta de palavras.
- Status.

Apenas o título deverá ser obrigatório inicialmente, permitindo que o usuário complete as demais informações posteriormente.

Disponibilizar gêneros como romance, fantasia, suspense, ficção, poesia, autobiografia, devocional, desenvolvimento pessoal, infantil e outros.

## 9. Organização interna do livro

Cada livro deverá possuir um ambiente próprio com:

- Visão geral.
- Capítulos.
- Planejamento.
- Personagens.
- Pesquisas e referências.
- Anotações.
- Áudios.
- Personalização.
- Prévia e exportação.

Exibir o progresso de escrita, quantidade de capítulos e palavras.

## 10. Capítulos

Permitir:

- Criar capítulos.
- Renomear capítulos.
- Reordenar capítulos.
- Duplicar capítulos.
- Excluir capítulos.
- Pesquisar capítulos.
- Adicionar notas particulares.
- Definir status individual.
- Criar seções dentro dos capítulos.

Status de capítulos:

- Não iniciado.
- Em andamento.
- Em revisão.
- Concluído.

Salvar automaticamente as alterações e manter o histórico de versões.

## 11. Editor de escrita

Desenvolver um editor confortável para textos longos em dispositivos móveis.

Disponibilizar:

- Negrito.
- Itálico.
- Sublinhado.
- Títulos e subtítulos.
- Parágrafos.
- Listas numeradas.
- Listas com marcadores.
- Citações.
- Alinhamento de texto.
- Recuos.
- Desfazer e refazer.
- Localizar palavras.
- Contagem de palavras e caracteres.
- Inserção de imagens.
- Quebras de página para exportação.

Permitir personalização do tamanho da fonte, espaçamento entre linhas e aparência do editor.

Implementar um modo de concentração que oculte elementos desnecessários da interface.

O editor deverá preservar a posição de escrita ao fechar e reabrir um capítulo.

O salvamento automático deverá funcionar mesmo sem internet.

Escolher um editor compatível com React Native, evitando soluções exclusivas de navegador que prejudiquem a experiência mobile.

## 12. Central de ideias

Criar uma área independente para registrar ideias que ainda não pertencem a um livro específico.

Permitir:

- Registrar ideias rapidamente.
- Escrever anotações.
- Gravar pensamentos por voz.
- Adicionar títulos e etiquetas.
- Favoritar ideias.
- Pesquisar ideias.
- Organizar por categorias.
- Vincular uma ideia a um livro.
- Transformar uma ideia em capítulo.
- Vincular uma ideia a um capítulo existente.

O usuário não deverá precisar criar um livro antes de registrar uma ideia.

## 13. Planejamento de livros

Disponibilizar ferramentas para organizar uma obra antes e durante sua escrita.

Incluir:

- Estrutura narrativa.
- Resumo da história.
- Objetivos.
- Temas principais.
- Linha do tempo.
- Organização dos acontecimentos.
- Cenários.
- Conflitos.
- Possíveis finais.
- Lista de tarefas.
- Anotações gerais.
- Mapa de capítulos.

O planejamento deverá ser flexível e não obrigatório, pois nem todos os tipos de livros precisam de uma estrutura narrativa.

## 14. Personagens

Criar fichas personalizadas de personagens.

Permitir registrar:

- Nome.
- Idade.
- Imagem.
- Personalidade.
- Aparência física.
- História.
- Objetivos.
- Medos.
- Qualidades.
- Defeitos.
- Relacionamentos.
- Papel na narrativa.
- Observações adicionais.

Permitir adicionar, editar e excluir personagens, vinculando-os ao livro correspondente.

## 15. Pesquisas e referências

Criar um ambiente para armazenar materiais de pesquisa.

Permitir adicionar:

- Links.
- Textos.
- Citações.
- Imagens.
- Documentos compatíveis.
- Anotações.
- Referências bibliográficas.

Organizar os materiais por livro, capítulo ou categoria.

## 16. Gravação de áudio

Implementar gravação utilizando Expo Audio.

Disponibilizar:

- Iniciar gravação.
- Pausar.
- Continuar.
- Finalizar.
- Reproduzir áudio.
- Alterar posição da reprodução.
- Renomear gravação.
- Excluir gravação mediante confirmação.
- Visualizar duração.
- Visualizar data de criação.
- Associar áudio a uma ideia, livro ou capítulo.

Salvar gravações localmente antes de iniciar qualquer processamento ou sincronização.

Mover arquivos importantes para armazenamento persistente, evitando depender apenas do cache temporário do aplicativo.

Preservar gravações em caso de falha na transcrição ou no envio para a nuvem.

Tratar interrupções, chamadas telefônicas e falta de espaço no dispositivo.

Solicitar permissão de microfone apenas quando necessário.

## 17. Transcrição gratuita de áudio

Utilizar Whisper.cpp por meio da biblioteca whisper.rn.

A transcrição deverá ser executada diretamente no celular, sem depender de APIs pagas.

Implementar:

- Suporte ao português brasileiro.
- Modelos multilíngues leves.
- Download inicial do modelo de transcrição.
- Processamento offline após o download.
- Indicador de progresso.
- Cancelamento do processamento.
- Tentativa de transcrição novamente.
- Tratamento de erros.
- Preservação do áudio original.
- Compatibilidade entre o formato gravado e o formato aceito pelo modelo.

Priorizar modelos Tiny ou Base multilíngues, preferencialmente quantizados para reduzir o consumo de recursos.

Não utilizar modelos exclusivos do idioma inglês.

O usuário deverá conseguir:

- Visualizar a transcrição.
- Corrigir palavras.
- Editar o conteúdo.
- Copiar o texto.
- Transformar a transcrição em uma ideia.
- Adicionar a transcrição a um capítulo.
- Criar um novo capítulo a partir da transcrição.
- Manter ou excluir o áudio original após o processamento.

Nunca excluir automaticamente uma gravação sem consentimento.

Não enviar áudios para serviços externos de inteligência artificial.

Em dispositivos incompatíveis ou com recursos insuficientes, manter a gravação salva e informar a limitação sem bloquear outras funcionalidades.

## 18. Personalização dos livros

Permitir que o usuário personalize a aparência de cada livro.

Disponibilizar:

- Capas prontas originais.
- Capas com cores sólidas.
- Upload de imagem própria.
- Alteração do título da capa.
- Nome do autor.
- Escolha de tipografia.
- Cor do texto.
- Cor de fundo.
- Tamanho de fonte.
- Margens.
- Espaçamento.
- Numeração de páginas.
- Formatação dos capítulos.

Disponibilizar uma prévia das personalizações.

Utilizar fontes e recursos gráficos gratuitos, com licença adequada para uso comercial.

## 19. Prévia do livro

Criar um modo de leitura para visualizar a obra antes da exportação.

Apresentar:

- Capa.
- Folha de rosto.
- Dedicatória, quando cadastrada.
- Agradecimentos, quando cadastrados.
- Sumário.
- Capítulos.
- Numeração de páginas, conforme o formato.

Permitir retornar facilmente ao editor.

A prévia deverá refletir as personalizações escolhidas pelo usuário.

## 20. Exportação

Permitir exportar capítulos individuais ou o livro completo.

Formatos:

- PDF.
- Word (.docx).
- EPUB (.epub).
- Texto simples (.txt).

Preservar, conforme as possibilidades de cada formato:

- Capa.
- Títulos.
- Capítulos.
- Formatação.
- Imagens.
- Nome do autor.
- Sumário.
- Dedicatória.
- Agradecimentos.

Utilizar soluções gratuitas e compatíveis com o ambiente mobile.

Permitir salvar e compartilhar os arquivos gerados utilizando os recursos do dispositivo.

Não simular exportações. Os arquivos deverão ser válidos e abrir corretamente em leitores compatíveis. Caso algum formato ainda não esteja implementado, informar claramente sua indisponibilidade.

## 21. Metas e produtividade

Permitir configurar:

- Meta diária de palavras.
- Meta semanal.
- Meta total por livro.
- Prazo desejado para concluir a obra.
- Lembretes de escrita.

Exibir:

- Palavras escritas.
- Dias de atividade.
- Progresso das metas.
- Histórico de escrita.
- Estatísticas por livro.
- Tempo de escrita, quando mensurável.

Criar um modo de concentração com temporizador opcional.

Evitar notificações excessivas.

## 22. Funcionamento offline-first

O aplicativo deverá funcionar mesmo quando o dispositivo estiver sem internet, após a autenticação inicial e o download dos recursos necessários.

Utilizar SQLite como banco de dados local.

Permitir offline:

- Criar livros.
- Editar capítulos.
- Registrar ideias.
- Gravar áudios.
- Transcrever áudios.
- Consultar dados disponíveis localmente.
- Organizar conteúdos.

Ao recuperar a conexão, sincronizar automaticamente as alterações com o Supabase.

As operações pendentes devem ser persistidas em uma fila local, de modo que não sejam perdidas quando o aplicativo for encerrado.

## 23. Sincronização e tratamento de conflitos

Implementar uma estratégia segura de sincronização entre SQLite e Supabase.

Utilizar:

- Identificadores únicos UUID.
- Controle de versões.
- Datas de atualização.
- Fila persistente de operações.
- Identificadores de operação para evitar duplicações.
- Tentativas automáticas em caso de falha.
- Exclusão lógica quando apropriado.
- Indicadores de sincronização.

Quando a mesma informação for alterada em dispositivos diferentes antes da sincronização, preservar as duas versões.

Não utilizar automaticamente a estratégia em que a última gravação sobrescreve a anterior.

Permitir ao usuário:

- Consultar a versão local.
- Consultar a versão remota.
- Escolher qual versão manter.
- Combinar manualmente conteúdos.
- Restaurar versões anteriores.

Priorizar sempre a preservação dos dados.

Impedir que uma sincronização incompleta seja apresentada como concluída.

## 24. Armazenamento na nuvem

Utilizar inicialmente o plano gratuito do Supabase.

Armazenar:

- Perfis.
- Livros.
- Capítulos.
- Ideias.
- Personagens.
- Planejamentos.
- Pesquisas.
- Metas.
- Histórico de versões.
- Configurações.
- Transcrições.
- Imagens.
- Áudios selecionados para sincronização.

Utilizar Supabase Storage para arquivos de áudio e imagens.

Comprimir arquivos quando adequado.

Monitorar o consumo de armazenamento e apresentar mensagens claras quando os limites forem atingidos.

Não contratar planos pagos automaticamente.

Permitir que o usuário saiba quais arquivos ainda não foram sincronizados e quais já estão protegidos na nuvem.

## 25. Histórico de versões e lixeira

Implementar histórico de alterações em livros e capítulos.

Permitir:

- Consultar versões anteriores.
- Restaurar conteúdos.
- Visualizar datas das alterações.
- Recuperar informações excluídas da lixeira.

Utilizar uma política de retenção configurável para evitar o consumo ilimitado do banco de dados.

Antes de excluir permanentemente informações importantes, solicitar confirmação explícita.

Nunca excluir versões em conflito sem resolução ou autorização do usuário.

## 26. Perfil e configurações

Disponibilizar:

- Foto de perfil.
- Nome.
- E-mail.
- Alteração de senha.
- Preferências de aparência.
- Tema claro ou escuro.
- Preferências de escrita.
- Configurações de notificações.
- Status de sincronização.
- Espaço utilizado.
- Gerenciamento de arquivos.
- Opções de privacidade.
- Exportação dos próprios dados.
- Exclusão da conta.
- Sair.

Antes de encerrar a sessão, alertar sobre alterações ainda não sincronizadas.

Isolar os dados locais por usuário para impedir o acesso às informações de outra conta no mesmo dispositivo.

## 27. Segurança

Configurar Row Level Security (RLS) em todas as tabelas que armazenam informações privadas dos usuários.

Garantir que cada usuário possa acessar exclusivamente seus próprios dados.

Utilizar buckets privados para imagens, documentos e áudios.

Regras obrigatórias:

- Não armazenar senhas manualmente.
- Não expor chaves administrativas do Supabase.
- Não incluir informações sensíveis em commits.
- Não registrar conteúdos privados ou tokens em logs.
- Utilizar HTTPS.
- Validar entradas e arquivos.
- Validar a propriedade dos registros.
- Utilizar URLs assinadas quando necessário.
- Proteger sessões autenticadas.
- Tratar expiração de tokens.
- Não incluir credenciais reais no código-fonte.

Criar arquivos .env.example e .gitignore adequados.

## 28. Estrutura do banco de dados

Planejar as entidades:

- profiles
- books
- chapters
- ideas
- characters
- notes
- references
- recordings
- transcriptions
- book_settings
- files
- writing_goals
- writing_sessions
- document_versions
- sync_operations
- sync_conflicts

Definir relacionamentos, chaves estrangeiras, índices, restrições e políticas RLS.

Criar migrations versionadas para PostgreSQL e SQLite.

Evitar duplicação desnecessária de dados e consultas ineficientes.

Documentar o modelo de dados e as regras de exclusão.

## 29. Arquitetura e organização do código

Utilizar uma arquitetura modular, organizada por funcionalidades, com separação clara de responsabilidades.

Aplicar princípios de Clean Architecture e SOLID de maneira equilibrada, sem complexidade desnecessária.

Estrutura sugerida:

- src/app: rotas e navegação.
- src/features/auth: autenticação.
- src/features/home: início.
- src/features/books: livros.
- src/features/chapters: capítulos.
- src/features/editor: editor.
- src/features/ideas: ideias.
- src/features/characters: personagens.
- src/features/audio: gravações.
- src/features/transcription: transcrição.
- src/features/planning: planejamento.
- src/features/export: exportações.
- src/features/profile: perfil.
- src/features/sync: sincronização.
- src/core/database: banco de dados.
- src/core/supabase: cliente Supabase.
- src/core/storage: armazenamento.
- src/core/security: segurança.
- src/shared/components: componentes reutilizáveis.
- src/shared/hooks: hooks compartilhados.
- src/shared/theme: identidade visual.
- src/shared/utils: utilitários.
- src/shared/types: tipagens.
- assets: fontes, ícones e imagens.
- supabase/migrations: migrations remotas.
- tests: testes.

Nas funcionalidades mais complexas, separar componentes, serviços, repositórios, hooks, regras de negócio e tipos.

Evitar:

- Arquivos excessivamente grandes.
- Código duplicado.
- Regras de negócio dentro das telas.
- Dependências circulares.
- Uso desnecessário de any.
- Valores fixos espalhados pelo código.
- Estados globais desnecessários.
- Chamadas diretas ao banco de dados dentro de componentes visuais.

## 30. Tratamento de erros e experiência do usuário

Todas as funcionalidades deverão possuir:

- Estados de carregamento.
- Estados vazios.
- Mensagens de erro compreensíveis.
- Validação de formulários.
- Feedback de sucesso.
- Opção de tentar novamente.
- Proteção contra cliques duplicados.
- Tratamento de ausência de internet.
- Tratamento de permissões negadas.

Não bloquear o aplicativo inteiro quando uma funcionalidade apresentar falha.

Não apresentar mensagens técnicas diretamente aos usuários.

## 31. Testes e qualidade

Implementar testes unitários e de integração para os fluxos principais.

Priorizar:

- Autenticação.
- Recuperação de senha.
- Criação de livros.
- Edição de capítulos.
- Salvamento automático.
- Persistência offline.
- Sincronização.
- Resolução de conflitos.
- Isolamento entre usuários.
- Gravação de áudio.
- Tratamento de falhas de transcrição.
- Exportação.
- Recuperação de dados após reinstalação.

Configurar:

- ESLint.
- Prettier.
- TypeScript em modo strict.
- Scripts de testes.
- Verificação de tipagem.
- GitHub Actions para validação do código.

Não considerar uma funcionalidade concluída sem validar seu comportamento.

## 32. Documentação

Criar um README completo explicando:

- Objetivo do aplicativo.
- Tecnologias.
- Arquitetura.
- Pré-requisitos.
- Instalação de dependências.
- Configuração do Supabase.
- Variáveis de ambiente.
- Configuração do SQLite.
- Execução no Android.
- Execução no iOS.
- Configuração do Development Build.
- Como testar.
- Como executar migrations.
- Como funciona a sincronização.
- Como funciona a transcrição offline.
- Limitações dos serviços gratuitos.
- Funcionalidades concluídas e pendentes.

Documentar comandos reais e verificados, sem instruções fictícias.

## 33. Etapas de desenvolvimento

Desenvolver por etapas, mantendo o aplicativo executável e testável a cada entrega.

**Etapa 1: Estrutura inicial**

- Configuração do Expo.
- Navegação.
- Arquitetura.
- Identidade visual.
- Componentes compartilhados.
- Ambiente de desenvolvimento.

**Etapa 2: Autenticação**

- Cadastro.
- Login.
- Recuperação de senha.
- Sessão persistente.
- Supabase Auth.
- Segurança inicial.

**Etapa 3: Biblioteca e escrita**

- Biblioteca.
- Criação de livros.
- Capítulos.
- Editor.
- Salvamento automático.
- Persistência local.

**Etapa 4: Sincronização**

- Integração SQLite e Supabase.
- Fila de sincronização.
- Recuperação de dados.
- Conflitos.
- Histórico de versões.

**Etapa 5: Áudio**

- Gravação.
- Reprodução.
- Armazenamento.
- Transcrição offline.
- Associação de conteúdo aos livros.

**Etapa 6: Organização criativa**

- Central de ideias.
- Planejamento.
- Personagens.
- Pesquisas.
- Anotações.
- Metas.

**Etapa 7: Personalização e exportação**

- Capas.
- Fontes.
- Prévia.
- PDF.
- Word.
- EPUB.
- Texto simples.

**Etapa 8: Refinamento**

- Perfil.
- Modo escuro.
- Acessibilidade.
- Desempenho.
- Testes.
- Correções.
- Documentação.
- Preparação para publicação.

## 34. Instruções finais

Antes de iniciar a implementação, apresente um resumo da arquitetura, estrutura de pastas, dependências e planejamento de execução.

Após apresentar o planejamento, inicie a implementação da primeira etapa.

Não criar apenas protótipos ou telas estáticas. Todas as funcionalidades implementadas deverão possuir comportamento real.

Não utilizar dados fictícios como se fossem dados reais de usuários.

Não substituir funcionalidades complexas por botões sem implementação.

Não apagar arquivos, dados ou configurações existentes sem autorização.

Ao finalizar cada etapa:

1. Verifique a tipagem.
2. Execute os testes disponíveis.
3. Valide as funcionalidades implementadas.
4. Corrija os erros encontrados.
5. Informe o que foi concluído.
6. Informe o que ainda está pendente.
7. Atualize a documentação.

O resultado esperado é um aplicativo mobile elegante, seguro, organizado, funcional, acessível e preparado para crescer.

A prioridade máxima do Escreva é garantir que nenhuma ideia, história ou conteúdo do usuário seja perdido.
