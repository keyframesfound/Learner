-- Learner — production migration (idempotent). Safe to run repeatedly.
begin;

-- key-word review: an mcq whose prompt is an english word and whose options are
-- chinese meanings. it gets its own kind so the drill (which filters
-- kind = 'mcq'), the path completion counts and boss raids all ignore it.
alter type block_kind add value if not exists 'vocab';

-- identity: better-auth owns credentials; this table is the school member
alter table users alter column password_hash drop not null;
alter table users alter column password_hash set default '';
alter table users add column if not exists auth_id text;
create unique index if not exists users_auth_id_key on users (auth_id);

-- a class is a group of students pointed at one curriculum
alter table classes add column if not exists module_id text references modules(id) on delete set null;

-- quickbits: what a student has read
create table if not exists reads (
  user_id   uuid not null references users(id) on delete cascade,
  chapter   text not null,
  fragment  text not null,
  read_at   timestamptz not null default now(),
  primary key (user_id, chapter, fragment)
);

-- boss raids
create table if not exists parties (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique,
  host_id        uuid not null references users(id) on delete cascade,
  module_id      text references modules(id) on delete set null,
  status         text not null default 'lobby' check (status in ('lobby','live','done')),
  round          int not null default 0,
  round_started  timestamptz,
  question_ids   text[] not null default '{}',
  created_at     timestamptz not null default now()
);
create index if not exists parties_code_idx on parties (code);

create table if not exists party_players (
  party_id  uuid not null references parties(id) on delete cascade,
  user_id   uuid not null references users(id) on delete cascade,
  lives     int not null default 4,
  score     int not null default 0,
  joined_at timestamptz not null default now(),
  primary key (party_id, user_id)
);

create table if not exists party_answers (
  party_id   uuid not null references parties(id) on delete cascade,
  round      int not null,
  user_id    uuid not null references users(id) on delete cascade,
  choice     int not null,
  correct    boolean not null,
  ms         int not null default 0,
  created_at timestamptz not null default now(),
  primary key (party_id, round, user_id)
);

-- game loop: teacher cards and shards (docs/GAME-LOOP.md §5)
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

create table if not exists shard_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references users(id) on delete cascade,
  teacher_id text not null references teachers(id) on delete cascade,
  delta      int not null,
  reason     text not null check (reason in ('raid','first-clear','event','consolation','craft')),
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

alter table parties add column if not exists boss_teacher_id text references teachers(id) on delete set null;

commit;

-- spending shards on a card is a ledger row ('craft') too: widen the check once
do $$
begin
  if exists (
    select 1 from pg_constraint
     where conrelid = 'shard_ledger'::regclass
       and conname = 'shard_ledger_reason_check'
       and position('craft' in pg_get_constraintdef(oid)) = 0
  ) then
    alter table shard_ledger drop constraint shard_ledger_reason_check;
  end if;
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'shard_ledger'::regclass
       and conname = 'shard_ledger_reason_check'
  ) then
    alter table shard_ledger add constraint shard_ledger_reason_check
      check (reason in ('raid','first-clear','event','consolation','craft'));
  end if;
end $$;


-- the boss track pays one 'unlock' shard per win toward 電腦陳: widen the check
do $$
begin
  if exists (
    select 1 from pg_constraint
     where conrelid = 'shard_ledger'::regclass
       and conname = 'shard_ledger_reason_check'
       and position('unlock' in pg_get_constraintdef(oid)) = 0
  ) then
    alter table shard_ledger drop constraint shard_ledger_reason_check;
  end if;
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'shard_ledger'::regclass
       and conname = 'shard_ledger_reason_check'
  ) then
    alter table shard_ledger add constraint shard_ledger_reason_check
      check (reason in ('raid','first-clear','event','consolation','craft','unlock'));
  end if;
end $$;
