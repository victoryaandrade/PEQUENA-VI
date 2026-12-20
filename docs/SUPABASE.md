# Supabase do Pequena Vi

O cliente já está instalado. `.env.local` contém somente a URL do projeto e a chave
pública fornecidas pelo responsável. O Git ignora esse arquivo. Nunca colocar
`service_role`, secret keys, senha do banco ou senha de usuário no aplicativo.

## Preparar o projeto no painel

A migration 001 foi executada pelo proprietário. A verificação remota confirmou
as três tabelas e a recusa de acesso anônimo às duas RPCs. **Não execute a
migration 001 novamente neste projeto.** As instruções 1–3 abaixo servem para
outros ambientes. Os testes autenticados dependem de contas de teste confirmadas.

1. Abra o projeto `vpgwhecspiosiihnytzp` no painel do Supabase.
2. Entre em **SQL Editor → New query**.
3. Abra o arquivo `supabase/migrations/202612190001_workspace.sql` deste repositório.
   Copie **todo o conteúdo**, cole na consulta e clique em **Run**. Execute uma
   vez. O script é transacional e não altera tabelas de outros aplicativos.
4. Em **Project Settings → Data API**, confirme que a Data API está habilitada e
   que o schema `public` está exposto. As permissões e políticas das três tabelas
   e das duas funções são definidas pelo SQL; não adicionar acesso anônimo.
5. Em **Authentication → Sign In / Providers → Email**, habilite login por e-mail
   e mantenha a confirmação de e-mail habilitada. Configure senha mínima de oito
   caracteres. Não desative RLS para contornar erros de sincronização.
6. Em **Authentication → URL Configuration → Redirect URLs**, adicione
   `escreva://auth/callback` para Development Build. Para Expo Go, execute
   `npm run start:go` e adicione também o endereço exato de callback indicado pela
   tela de login, no formato `exp://SEU_IP:8081/--/auth/callback`. O IP pode mudar.
   Use o mesmo aparelho e instalação que solicitou o e-mail: o fluxo PKCE guarda
   um verificador neste dispositivo.
7. Em **Storage**, confirme os buckets **pv-images** e **pv-audio**, ambos
   **privados**. Não habilite a opção Public. O SQL define limites de 8 MB por
   imagem e 25 MB para áudio/documentos e políticas por pasta de usuário.
8. Confira **Authentication → Email → SMTP Settings**. Sem SMTP próprio, o
   serviço padrão envia mensagens somente aos e-mails dos membros da organização.
   Para o primeiro teste, use o e-mail do proprietário do projeto. O cadastro e a
   recuperação para outros usuários dependem de configurar um SMTP próprio,
   disponível também no plano Free. Nenhum provedor foi contratado ou configurado
   automaticamente. Credenciais SMTP ficam no painel, nunca no aplicativo.
   [Documentação oficial de envio de e-mails](https://supabase.com/docs/guides/auth/auth-smtp).

Não é necessário habilitar Realtime nem contratar plano pago. A fila sincroniza
após edições, ao recuperar a rede, ao retornar ao app, manualmente e a cada minuto
enquanto o aplicativo está ativo. O aplicativo não altera o plano do projeto.
As cotas do plano gratuito continuam sendo administradas pelo proprietário no painel.

## O que o SQL cria

- `pv_documents`: documentos privados com tipo de entidade, payload JSON, revisão
  e sequência. Armazena livros, capítulos, ideias, planejamento, arquivos,
  gravações, preferências e sessões de escrita sem mudar o modelo SQLite existente.
- `pv_operations`: recibos de operações UUID para repetição idempotente.
- `pv_sync_state`: contador transacional por conta para o cursor de recuperação.
- `pv_push`: confere proprietário, identificador e revisão; divergência devolve
  conflito, sem substituir o conteúdo remoto. Um UUID não pode ser reutilizado
  com outro payload. Relações compostas impedem referências entre contas.
- `pv_pull`: pagina mudanças e inclui as dependências necessárias para recriar
  relações no SQLite mesmo quando um livro foi atualizado depois de seus capítulos.
- Buckets e políticas de imagens e áudio/documentos. Arquivos recebem UUID e não
  podem ser sobrescritos por upload; novas versões usam outro arquivo.

As tabelas aceitam leitura somente da própria conta. Escritas passam pelas RPCs;
não liberar INSERT/UPDATE/DELETE diretamente para os papéis do aplicativo.
Exclusões são tombstones, para que outro dispositivo receba a remoção e possa
usar a lixeira. Conflitos preservam ambas as versões no histórico local.

## Testar

```powershell
cd 'C:\PEQ. VI\escreva'
node scripts/check-supabase.mjs
npm run check
npm run start:go -- --clear --max-workers 2
```

O diagnóstico remoto consulta Auth e verifica a recusa de acesso anônimo; não
cria contas nem publica conteúdos de teste. Os testes locais verificam a migration
em PostgreSQL embarcado e o ciclo SQLite → RPC → SQLite. Isso não substitui os
seguintes testes com o projeto real e dois dispositivos:

1. Cadastrar uma conta, confirmar o e-mail no mesmo dispositivo e entrar.
2. Criar livro/capítulo; conferir a fila em **Perfil → Minha conta → Sincronização**.
3. Desligar a rede, escrever e reabrir o app. Reconectar e sincronizar.
4. Entrar na mesma conta em outra instalação; sincronizar e baixar as imagens.
5. Editar o mesmo capítulo sem rede nos dois aparelhos e sincronizar ambos.
   Confirmar que ambas as versões são preservadas e escolher explicitamente uma.
6. Sair e entrar em uma segunda conta: livros, arquivos e rascunhos da primeira
   não podem aparecer. A segunda conta não pode ler seus registros ou arquivos.
7. Solicitar recuperação, abrir o link no mesmo aparelho e definir nova senha.

O espaço local anterior permanece em `escreva-local-v1.db`. Cada conta usa outro
banco e outra pasta de arquivos. Não há importação ou envio automático do espaço
local para uma conta. Sessões ficam no SecureStore, em partes pequenas com troca
atômica do ponteiro; senhas não são persistidas pelo aplicativo.

## Teste autenticado no projeto real

O teste remoto usa o mesmo cliente Auth, adaptador de sessão e transporte de
sincronização do aplicativo, com bancos SQLite reais. Somente o acesso ao arquivo
local é adaptado para o Node. Testar a seleção/gravação de mídia e o SecureStore
do aparelho ainda requer Android/iOS.

O comando é opt-in e precisa de dois e-mails **sob controle do responsável**,
ainda sem cadastro no aplicativo. Alteração de senha e limpeza são restritas às
contas identificadas como criadas nesta execução. Senhas de
teste são geradas somente em memória e nunca são impressas ou gravadas em disco.
Você precisa abrir as mensagens de confirmação no navegador deste computador.

1. No painel, em **Authentication → URL Configuration → Redirect URLs**, acrescente
   temporariamente `http://127.0.0.1:8787/auth/callback/**`. Esse endereço serve
   somente para o teste Node. Preserve também os callbacks do aplicativo.
2. Crie `.expo/supabase-integration.json` com o conteúdo abaixo, substituindo os
   dois e-mails por endereços reais de teste. A pasta `.expo` é ignorada pelo Git.

   ```json
   { "emails": ["PRIMEIRO_EMAIL_DE_TESTE", "SEGUNDO_EMAIL_DE_TESTE"], "recovery": true }
   ```

3. Execute:

   ```powershell
   npm run test:supabase:live
   ```

4. Quando o terminal indicar uma confirmação pendente, abra o e-mail **neste
   computador** e clique no link. Não cole códigos, senhas nem tokens no chat.
5. O teste cria somente conteúdos marcados com o UUID desta execução. Valida
   cadastro, login, reabertura/refresh da sessão, livros/capítulos, upload/download
   de PNG e WAV, arquivos privados, isolamento entre contas e conflitos offline.
   A recuperação de senha também é tentada, com nova confirmação por e-mail.
6. O relatório é salvo em `.expo/integration/UUID/report.json`, sem credenciais.
   Os arquivos de teste são removidos pelo SDK ao finalizar. Para retirar também
   as contas e documentos temporários, confira e execute o `cleanup.sql` gerado
   nessa mesma pasta pelo SQL Editor. Ele é restrito aos UUIDs e à marca desta execução.
7. Remova o redirect local do painel após terminar, se não pretender repetir o teste.

Código de saída 0 significa todos os cenários executados; 1 indica falha; 2
indica bloqueio por configuração ou confirmação pendente. O teste não declara
cenários bloqueados como aprovados. Sem `--signup`, o script não cria contas.

O envio padrão do Supabase tem destinatários e taxa limitados. Dois cadastros e
uma recuperação podem exceder o limite de mensagens disponível. Nesse caso, o
relatório registra o bloqueio; não desativa confirmação de e-mail, não usa chaves
administrativas e não contrata SMTP. Para repetir todos os fluxos na mesma rodada,
configure um SMTP próprio compatível com o plano gratuito e confira os limites
em **Authentication → Rate Limits**.
Consulte a [documentação oficial do SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
