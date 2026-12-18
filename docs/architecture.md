# Arquitetura do Escreva

## Direção visual

Uma biblioteca pessoal com a calma de um caderno aberto. Papel `#F7F3ED`, branco
`#FFFCF8`, tinta `#493630`, linho `#E8DED2`, argila `#B4826D` e texto secundário
`#75645B`. Ações usam tinta escura; argila aparece nas capas e detalhes, com uma
variante mais escura para texto. O modo noturno usa papel marrom escuro e tinta clara.

Lora nos títulos e na escrita; DM Sans na navegação e nos formulários. Fontes
embarcadas, com licenças OFL. Layout alinhado à esquerda, largura máxima de 720,
respeito às áreas seguras, rolagem, teclado e tamanho de fonte do sistema. Alvos de
toque de pelo menos 48 pontos. As capas têm lombada e composição tipográfica próprias.

```
Início                    Biblioteca                Ideias
marca / espaço local      título / adicionar        título / adicionar
convite à escrita         pesquisa / apresentação   pesquisa / favoritas
livro recente ou convite  capas / estado vazio       textos / estado vazio
atalhos                   abrir e editar             editar / favoritar / remover
ideias recentes
               Início · Biblioteca · Ideias · Áudios · Perfil
```

O uso da paleta quente vem do briefing. Para evitar um painel genérico, não há
indicadores inventados, métricas vazias nem dados de demonstração. As capas são o
elemento visual de destaque. Cada área apresenta conteúdo real ou orienta o primeiro passo.

## Camadas implementadas

- `src/app`: somente rotas e composição dos provedores.
- `src/features`: telas, formulários, validação e repositório do espaço local.
- `src/core/database`: abertura via SQLiteProvider e migrations versionadas.
- `src/shared`: componentes, tema, tipos, proteção de navegação e utilitários.

As telas pedem operações ao WorkspaceProvider; ele usa o WorkspaceRepository.
As consultas são parametrizadas. A interface só anuncia sucesso após a gravação.
Os formulários mantêm o texto após uma falha e perguntam antes de descartar alterações.
SQLite usa WAL; a migration inicial e o avanço de `user_version` são transacionais.

O banco `escreva-local-v1.db` é exclusivamente um espaço local sem conta. Não contém
tokens nem senhas. Antes de introduzir autenticação, criar bancos distintos por UUID
de usuário e um fluxo explícito para importar conteúdo local. Não conectar esse banco
diretamente a uma sessão nem exibir suas informações a outra conta automaticamente.

## Modelo local da etapa 1

- `books`: UUID, título, sinopse, cor da capa, datas e exclusão lógica reservada.
- `ideas`: UUID, título derivável, texto, favorito, datas e exclusão lógica.
- `preferences`: linha única, tema e tamanho do texto, com restrições de domínio.

Índices parciais para registros ativos ordenados por atualização. Não há exclusão
definitiva na interface. Remover ideia preenche `deletedAt`; a interface da lixeira
ainda está pendente. Não executar limpeza automática.

## Dependências por etapa

1. Expo, React Native, TypeScript, Router, SQLite, Crypto, fontes, Development Client,
   React Hook Form, Zod, Jest, React Native Testing Library, ESLint e Prettier.
2. Supabase JS e SecureStore: sessão persistente, refresh e callbacks mobile.
3. Editor mobile a selecionar e validar em textos longos; capítulos e versões.
4. NetInfo, sincronização transacional e Supabase PostgreSQL/Storage.
5. Expo Audio, FileSystem e whisper.rn em Development Build. Selecionar Tiny/Base
   multilíngue, validar licença, checksum, memória e compatibilidade de áudio.
6. Organização criativa, personagens, pesquisa e metas.
7. Prévia e geração real dos arquivos PDF, DOCX, EPUB e TXT; bibliotecas a validar.
8. Refinamento, notificações opcionais, testes em dispositivos e publicação.

Dependências das próximas etapas não são instaladas antecipadamente. A configuração
de Development Build já existe; não há integração nativa de Whisper nesta entrega.

## Plano do modelo autenticado (a implementar)

`profiles.id` referencia `auth.users.id`. Cada entidade privada terá `user_id NOT NULL`
e RLS tanto em leitura quanto em escrita com `auth.uid() = user_id`. Chaves estrangeiras
compostas com `user_id` impedirão referências a obras de outra conta.

| Entidade          | Vínculo previsto                                            |
| ----------------- | ----------------------------------------------------------- |
| books             | usuário; título, metadados, status e meta                   |
| chapters          | usuário e livro; posição, conteúdo estruturado e cursor     |
| ideas             | usuário; livro/capítulo opcionais                           |
| characters        | usuário e livro                                             |
| notes             | usuário; livro/capítulo opcionais; planejamento e notas     |
| references        | usuário; livro/capítulo/categoria opcionais                 |
| recordings        | usuário; arquivo persistente, duração e vínculos opcionais  |
| transcriptions    | usuário e gravação; conteúdo editável e status              |
| book_settings     | usuário e livro; restrição única por livro                  |
| files             | usuário; caminho, tipo, tamanho, checksum e estado de envio |
| writing_goals     | usuário; livro opcional e período                           |
| writing_sessions  | usuário; livro/capítulo e atividade medida                  |
| document_versions | usuário, documento, revisão e conteúdo preservado           |
| sync_operations   | usuário, UUID da operação, entidade e versão base           |
| sync_conflicts    | usuário, documento e referências às versões preservadas     |

## Sincronização prevista

Salvar documento, versão e operação pendente na mesma transação SQLite. Cada operação
terá UUID idempotente e revisão base. O servidor deverá verificar propriedade e revisão
em uma transação: se a revisão remota divergir, preservar ambos os conteúdos e registrar
conflito; se coincidir, aplicar e confirmar a operação. Repetir uma operação confirmada
deverá devolver o mesmo resultado. Nunca usar substituição cega pela última atualização.

Pull paginado com cursor estável, exclusões lógicas e reprocessamento após falhas.
Somente avançar o cursor depois de persistir todo o lote. Mostrar estado sincronizado
apenas após confirmar documentos e arquivos. Conflitos não serão eliminados por retenção.
Buckets privados e URLs assinadas; nenhum áudio será enviado a serviços externos de IA.

Essas regras são um plano de implementação, não garantias da versão 0.1.0.
