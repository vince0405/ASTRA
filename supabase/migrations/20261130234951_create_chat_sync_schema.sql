create table public.conversations (
    id uuid primary key,
    user_id uuid not null references auth.users (id) on delete cascade,
    title text not null default 'New conversation',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    deleted_at timestamptz
);

create index conversations_user_updated_at_idx
    on public.conversations (user_id, updated_at desc);

create table public.messages (
    id uuid primary key,
    conversation_id uuid not null
        references public.conversations (id) on delete cascade,
    role text not null check (role in ('user', 'assistant')),
    content text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    deleted_at timestamptz
);

create index messages_conversation_created_at_idx
    on public.messages (conversation_id, created_at);

create index messages_updated_at_idx
    on public.messages (updated_at);

create or replace function public.set_chat_sync_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function public.set_chat_sync_updated_at();

create trigger messages_set_updated_at
before update on public.messages
for each row execute function public.set_chat_sync_updated_at();

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

revoke all on table public.conversations, public.messages from anon, authenticated;
grant select, insert, update on table public.conversations, public.messages to authenticated;

create policy "Users can read their conversations"
on public.conversations
for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users can create their conversations"
on public.conversations
for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "Users can update their conversations"
on public.conversations
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Users can read messages in their conversations"
on public.messages
for select to authenticated
using (
    exists (
        select 1
        from public.conversations
        where conversations.id = messages.conversation_id
          and conversations.user_id = (select auth.uid())
    )
);

create policy "Users can create messages in their conversations"
on public.messages
for insert to authenticated
with check (
    exists (
        select 1
        from public.conversations
        where conversations.id = messages.conversation_id
          and conversations.user_id = (select auth.uid())
    )
);

create policy "Users can update messages in their conversations"
on public.messages
for update to authenticated
using (
    exists (
        select 1
        from public.conversations
        where conversations.id = messages.conversation_id
          and conversations.user_id = (select auth.uid())
    )
)
with check (
    exists (
        select 1
        from public.conversations
        where conversations.id = messages.conversation_id
          and conversations.user_id = (select auth.uid())
    )
);

revoke all on function public.set_chat_sync_updated_at() from public, anon, authenticated;

do $$
declare
    publication_is_all_tables boolean;
begin
    select puballtables
      into publication_is_all_tables
      from pg_publication
     where pubname = 'supabase_realtime';

    if publication_is_all_tables is null then
        raise exception 'Supabase Realtime publication "supabase_realtime" was not found';
    end if;

    if not publication_is_all_tables then
        if not exists (
            select 1 from pg_publication_tables
             where pubname = 'supabase_realtime'
               and schemaname = 'public'
               and tablename = 'conversations'
        ) then
            alter publication supabase_realtime add table public.conversations;
        end if;

        if not exists (
            select 1 from pg_publication_tables
             where pubname = 'supabase_realtime'
               and schemaname = 'public'
               and tablename = 'messages'
        ) then
            alter publication supabase_realtime add table public.messages;
        end if;
    end if;
end;
$$;
