# Arquitetura atual — Pequena Vi

## Aplicativo

Expo Router mantém Stack e cinco abas. AuthProvider restaura a sessão e coordena
a troca de espaço somente após guardar as alterações. Durante a transição,
um modal impede acesso à interface anterior. Uma falha mantém o espaço montado
para permitir nova tentativa sem descartar a escrita.

ScopedWorkspace abre SQLiteProvider com chave e nome derivados do UUID da conta.
Sem conta, abre o banco local original. WorkspaceProvider instancia um
StudioRepository por banco; ThemeProvider e SyncProvider ficam dentro desse escopo.
Conta e alteração de senha usam Stack.Protected e também verificam a sessão.

Tokens ficam no SecureStore. O adaptador serializa operações por chave, divide
sessões grandes em partes pequenas e troca o ponteiro apenas após a gravação
completa. A sessão anterior permanece legível se a substituição falhar.
Uma falha transitória de rede pode abrir a cópia local de uma sessão previamente
autenticada; o servidor continua exigindo uma sessão válida para todas as RPCs.

## Persistência e escrita

Migrations SQLite 001 e 002 são versionadas e transacionais; não há reset.
StudioRepository serializa mutações em WriteQueue. Conteúdo, histórico e operação
de sincronização são gravados na mesma transação. Rascunhos mantêm a revisão de
origem; uma edição baseada em conteúdo antigo não substitui silenciosamente uma
versão remota recebida depois.

TenTap edita HTML em WebView. O aplicativo sanitiza conteúdo, bloqueia navegação
externa e usa imagens locais com referências canônicas asset:UUID. DurableWriter
mantém o snapshot mais recente após falhas e serializa autosaves. Leituras do
editor têm sequência para ignorar respostas antigas. Salvar explicitamente
suspende a edição da WebView durante a captura final. Entrar no histórico e voltar
reabre o conteúdo atualizado. A versão de origem do editor avança apenas com
confirmações de suas próprias operações.

Ao enviar o aplicativo ao fundo, as filas registradas tentam concluir as gravações.
Isso não garante execução após encerramento abrupto pelo sistema. Falhas ficam
visíveis e permitem repetir. Rascunhos, lixeira e versões têm telas próprias.

## Sincronização

As entidades SQLite são representadas por documentos tipados na tabela privada
pv_documents, mantendo o esquema local existente. pv_operations guarda recibos
com digest e resposta, sem duplicar o texto inteiro a cada autosave,
idempotentes; pv_sync_state fornece sequência por conta. As relações compostas
incluem proprietário e tipo, impedindo vínculos entre contas.

pv_push obtém o usuário por auth.uid(), nunca por um parâmetro enviado pelo
aplicativo. Confere UUID da operação, payload e revisão base. A revisão só avança
se coincidir com a remota. Um lock transacional por conta impede o cursor de
ignorar uma revisão cuja transação ainda não confirmou.

pv_pull inclui dependências de livros, capítulos, ideias e arquivos na página.
O cursor avança somente pela página principal, depois de todo o lote ser gravado
no SQLite. Exclusões são lógicas. Documentos com mudanças ou rascunhos locais
geram conflito; ambas as versões são preservadas. A resolução exige escolha
explícita. Recibos de operações e versões protegidas não são limpos automaticamente.

A fila compacta apenas operações nunca tentadas. Uma tentativa ambígua mantém
UUID e payload e bloqueia operações posteriores da mesma entidade até receber
resposta. O motor valida a conta antes de cada etapa e pode interromper requisições
na troca de espaço. Eventos de rede, edições, retorno ao aplicativo e uma consulta
por minuto fazem novas tentativas; não é necessário Realtime.

## Arquivos e exportação

Arquivos ficam em diretórios por conta. Apenas caminhos do diretório aberto são
aceitos. Buckets privados usam a pasta UUID do proprietário, políticas de leitura,
inserção e remoção e nenhuma política de sobrescrita. localUri não é enviado ao
servidor; cada dispositivo mantém seu caminho local ao receber metadados.

Downloads são explícitos e gravam outra cópia antes de atualizar o banco.
Uma falha não sobrescreve o arquivo original. O plano gratuito é usado sem upgrades
ou contratação pelo aplicativo; erros de limite preservam a cópia local.

Exportações usam pdf-lib/fontkit, docx e fflate. O modelo de blocos mantém
parágrafos, marcas, listas, imagens e quebras. PDF e EPUB incorporam fontes.
Arquivos são gravados no diretório de exportações da conta e compartilhados pelo
sistema. Os geradores são independentes de recursos nativos e testados com arquivos
reais. A prévia usa outra WebView, com JavaScript desabilitado.

## Pendências

A migration foi aplicada pelo proprietário e a API recusou acesso anônimo às
tabelas e RPCs. A validação autenticada depende de contas de teste confirmadas e
callbacks/e-mails. Consulte SUPABASE.md. Gravação, Whisper, notificações e exclusão de
conta ainda não estão implementados. Testes em Android/iOS e teste completo no
projeto remoto são necessários antes de publicação.
