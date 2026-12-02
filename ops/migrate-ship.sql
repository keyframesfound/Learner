-- Ship migration: the cards + shards build on top of the raid build's database.
-- Idempotent; safe to run on every deploy. psql -v ON_ERROR_STOP=1 -f this.
begin;

-- The raid build kept staff in "teachers" (email, role, added_by). The card
-- economy needs that name for the game roster, so the staff table moves aside
-- and keeps its rows.
do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'teachers' and column_name = 'email'
  ) then
    alter table teachers rename to staff;
  end if;
end $$;

create table if not exists teachers (
  id          text primary key,
  user_id     uuid references users(id) on delete set null,
  name        text not null,
  track_id    text not null references tracks(id) on delete cascade,
  module_id   text references modules(id) on delete set null,
  star        smallint not null check (star between 1 and 5),
  portrait    jsonb not null default '{}',
  quip        text not null default '',
  status      text not null default 'active' check (status in ('active','retired')),
  consent     boolean not null default false,
  ord         int not null default 0,
  created_at  timestamptz not null default now()
);

-- the defeated teacher is what pays the shard; the old boss_id column stays for
-- the raid build's rows and is simply no longer read
alter table parties add column if not exists boss_teacher_id text references teachers(id) on delete set null;

create table if not exists shard_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references users(id) on delete cascade,
  teacher_id text not null references teachers(id) on delete cascade,
  delta      int not null,
  reason     text not null check (reason in ('raid','first-clear','event','consolation','craft','unlock')),
  party_id   uuid references parties(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists shard_raid_once on shard_ledger (party_id, user_id, reason)
  where party_id is not null;
create unique index if not exists shard_first_clear_once on shard_ledger (user_id, teacher_id)
  where reason = 'first-clear';
create index if not exists shard_balance on shard_ledger (user_id, teacher_id);

create table if not exists cards (
  user_id      uuid not null references users(id) on delete cascade,
  teacher_id   text not null references teachers(id) on delete cascade,
  first_won_at timestamptz not null default now(),
  wins         int not null default 0,
  primary key (user_id, teacher_id)
);

commit;

-- its own statement: postgres will not add an enum value in the transaction that
-- later uses it, and the key-word blocks need this label
alter type block_kind add value if not exists 'vocab';
