-- Pequena Vi: executar uma vez, integralmente, no SQL Editor do projeto correto.
-- Sem credenciais administrativas no aplicativo. Sem recursos pagos.
begin;

create table public.pv_documents (
  owner_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('books','chapters','ideas','entries','recordings','files','settings','writing_sessions')),
  entity_id text not null check (length(entity_id) between 1 and 160),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  version bigint not null check (version > 0),
  sequence bigint not null check (sequence > 0),
  updated_at timestamptz not null default now(),
  book_kind text generated always as ('books'::text) stored,
  chapter_kind text generated always as ('chapters'::text) stored,
  file_kind text generated always as ('files'::text) stored,
  idea_kind text generated always as ('ideas'::text) stored,
  book_id text generated always as (nullif(data->>'bookId','')) stored,
  chapter_id text generated always as (nullif(data->>'chapterId','')) stored,
  idea_id text generated always as (nullif(data->>'ideaId','')) stored,
  file_id text generated always as (case
    when entity_type = 'recordings' then nullif(data->>'fileId','')
    when entity_type = 'books' then nullif((data->>'details')::jsonb->>'coverFileId','')
    when entity_type = 'settings' then nullif((data->>'details')::jsonb->>'avatarFileId','') end) stored,
  primary key (owner_id, entity_type, entity_id),
  unique (owner_id, sequence),
  foreign key (owner_id, book_kind, book_id) references public.pv_documents(owner_id,entity_type,entity_id) deferrable initially deferred,
  foreign key (owner_id, chapter_kind, chapter_id) references public.pv_documents(owner_id,entity_type,entity_id) deferrable initially deferred,
  foreign key (owner_id, file_kind, file_id) references public.pv_documents(owner_id,entity_type,entity_id) deferrable initially deferred,
  foreign key (owner_id, idea_kind, idea_id) references public.pv_documents(owner_id,entity_type,entity_id) deferrable initially deferred
);
create index pv_documents_owner_kind on public.pv_documents(owner_id, entity_type);
create table public.pv_sync_state (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0)
);
create table public.pv_operations (
  owner_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  entity_type text not null,
  entity_id text not null,
  base_version bigint not null,
  payload_digest bytea not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, operation_id)
);

alter table public.pv_documents enable row level security;
alter table public.pv_operations enable row level security;
alter table public.pv_sync_state enable row level security;
create policy pv_read_documents on public.pv_documents for select to authenticated using ((select auth.uid()) = owner_id);
create policy pv_read_operations on public.pv_operations for select to authenticated using ((select auth.uid()) = owner_id);
create policy pv_read_state on public.pv_sync_state for select to authenticated using ((select auth.uid()) = owner_id);
revoke all on public.pv_documents, public.pv_operations, public.pv_sync_state from anon, authenticated;
grant select on public.pv_documents, public.pv_operations, public.pv_sync_state to authenticated;

create function public.pv_push(p_operation_id uuid, p_entity_type text, p_entity_id text, p_base_version bigint, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  previous public.pv_operations%rowtype;
  remote public.pv_documents%rowtype;
  revision bigint;
  response jsonb;
  parent_book text;
  child_book text;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_entity_type not in ('books','chapters','ideas','entries','recordings','files','settings','writing_sessions')
    or p_entity_id is null or length(p_entity_id) not between 1 and 160 or p_base_version < 0
    or p_operation_id is null or p_data is null or jsonb_typeof(p_data) <> 'object'
    or octet_length(p_data::text) > 6000000 then raise exception 'Invalid operation' using errcode = '22023'; end if;
  if (p_entity_type = 'settings' and (p_entity_id <> uid::text or p_data->>'id' <> '1'))
    or (p_entity_type <> 'settings' and (p_data->>'id' is distinct from p_entity_id)) then
    raise exception 'Invalid record identifier' using errcode = '22023';
  end if;
  if p_entity_type = 'files' and (
    coalesce(p_data->>'localUri','') <> '' or coalesce(p_data->>'remotePath','') !~ ('^' || uid::text || '/[a-zA-Z0-9-]+\.(png|jpg|wav|m4a|mp4|pdf|docx|txt)$')
    or split_part(split_part(p_data->>'remotePath','/',2),'.',1) <> p_entity_id
    or coalesce((p_data->>'size')::bigint,-1) not between 1 and 26214400
  ) then raise exception 'Invalid private file' using errcode = '22023'; end if;
  -- Todas as escritas desta conta usam o mesmo lock até o commit: o cursor não
  -- avança sobre revisões ainda não confirmadas por outra transação.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
  select * into previous from public.pv_operations where owner_id=uid and operation_id=p_operation_id;
  if found then
    if previous.entity_type <> p_entity_type or previous.entity_id <> p_entity_id or previous.base_version <> p_base_version or previous.payload_digest <> pg_catalog.sha256(pg_catalog.convert_to(p_data::text,'UTF8')) then
      raise exception 'Operation identifier reused with different data' using errcode = '22023';
    end if;
    return previous.result;
  end if;
  select * into remote from public.pv_documents where owner_id=uid and entity_type=p_entity_type and entity_id=p_entity_id;
  if coalesce(remote.version,0) <> p_base_version then
    response := jsonb_build_object('applied',false,'version',coalesce(remote.version,0),'data',remote.data);
  else
    -- Capítulos vinculados precisam pertencer ao mesmo livro da entidade.
    if nullif(p_data->>'chapterId','') is not null then
      select data->>'bookId' into child_book from public.pv_documents where owner_id=uid and entity_type='chapters' and entity_id=p_data->>'chapterId';
      parent_book := nullif(p_data->>'bookId','');
      if child_book is null or child_book is distinct from parent_book then raise exception 'Chapter does not belong to book' using errcode = '23503'; end if;
    end if;
    insert into public.pv_sync_state(owner_id,revision) values(uid,1)
      on conflict(owner_id) do update set revision=public.pv_sync_state.revision+1 returning pv_sync_state.revision into revision;
    insert into public.pv_documents(owner_id,entity_type,entity_id,data,version,sequence)
      values(uid,p_entity_type,p_entity_id,p_data,p_base_version+1,revision)
      on conflict(owner_id,entity_type,entity_id) do update set data=excluded.data,version=excluded.version,sequence=excluded.sequence,updated_at=now();
    response := jsonb_build_object('applied',true,'version',p_base_version+1);
  end if;
  -- O recibo conserva o digest e a resposta, sem duplicar o capítulo inteiro em
  -- cada autosave. O conteúdo corrente permanece em pv_documents.
  insert into public.pv_operations(owner_id,operation_id,entity_type,entity_id,base_version,payload_digest,result)
    values(uid,p_operation_id,p_entity_type,p_entity_id,p_base_version,pg_catalog.sha256(pg_catalog.convert_to(p_data::text,'UTF8')),response);
  return response;
end;
$$;

create function public.pv_pull(p_cursor bigint default 0, p_limit integer default 100)
returns jsonb language sql stable security definer set search_path = '' as $$
  with recursive page as (
    select * from public.pv_documents where owner_id=auth.uid() and sequence>greatest(0,p_cursor)
      order by sequence limit least(200,greatest(1,p_limit))
  ), dependencies(owner_id,entity_type,entity_id,data,version,sequence,book_id,chapter_id,file_id,idea_id) as (
    select owner_id,entity_type,entity_id,data,version,sequence,book_id,chapter_id,file_id,idea_id from page
    union
    select parent.owner_id,parent.entity_type,parent.entity_id,parent.data,parent.version,parent.sequence,parent.book_id,parent.chapter_id,parent.file_id,parent.idea_id
      from public.pv_documents parent join dependencies child on parent.owner_id=child.owner_id and (
        (parent.entity_type='books' and parent.entity_id=child.book_id) or
        (parent.entity_type='chapters' and parent.entity_id=child.chapter_id) or
        (parent.entity_type='files' and parent.entity_id=child.file_id) or
        (parent.entity_type='ideas' and parent.entity_id=child.idea_id)
      ) where parent.owner_id=auth.uid()
  ) select jsonb_build_object(
    'records',coalesce((select jsonb_agg(jsonb_build_object('entityType',entity_type,'entityId',entity_id,'data',data,'version',version,'sequence',sequence) order by sequence) from dependencies),'[]'::jsonb),
    'cursor',coalesce((select max(sequence) from page),greatest(0,p_cursor)),
    'hasMore',exists(select 1 from public.pv_documents where owner_id=auth.uid() and sequence>coalesce((select max(sequence) from page),greatest(0,p_cursor)))
  );
$$;
revoke all on function public.pv_push(uuid,text,text,bigint,jsonb) from public, anon;
revoke all on function public.pv_pull(bigint,integer) from public, anon;
grant execute on function public.pv_push(uuid,text,text,bigint,jsonb) to authenticated;
grant execute on function public.pv_pull(bigint,integer) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('pv-images','pv-images',false,8388608,array['image/jpeg','image/png']),
  ('pv-audio','pv-audio',false,26214400,array['audio/wav','audio/x-wav','audio/mp4','audio/m4a','audio/x-m4a','audio/mpeg','application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain'])
  on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy pv_private_read on storage.objects for select to authenticated
  using (bucket_id in ('pv-images','pv-audio') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text));
create policy pv_private_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('pv-images','pv-audio') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text));
create policy pv_private_delete on storage.objects for delete to authenticated
  using (bucket_id in ('pv-images','pv-audio') and (storage.foldername(name))[1]=(select auth.uid()::text) and owner_id=(select auth.uid()::text));
-- Não há política UPDATE: cada arquivo recebe um UUID e é imutável.
commit;
