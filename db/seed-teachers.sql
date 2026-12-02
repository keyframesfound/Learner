-- Teacher roster for the card economy. Hand-written: one row per colleague who
-- has actually agreed. A bulk import that assumes consent is a staff-relations
-- incident with a schema (docs/GAME-LOOP.md §5), so add rows one at a time.
-- Run after db/schema.sql (or db/migrate-prod.sql) and db/seed.sql: rows below
-- reference the tracks and modules those files create. Never references users.

begin;

-- ─── the real teacher ────────────────────────────────────────────────────────

-- 電腦陳 is the ★5 event boss ("電腦陳 來襲"), not the routine raid. He is
-- module-matched to ict.e2c by content, but ord 99 puts him behind the ★1 so a
-- student's first craft costs one win (★5 needs 160 shards, ~4 raids).
-- 電腦陳 — the BOSS_SVG caricature from lib/sprites.ts, now data:
-- full black fringe, thin gold octagonal glasses, white shirt, charcoal tie, lanyard.
insert into teachers (id, name, track_id, module_id, star, portrait, quip, status, consent, ord)
values (
  'chan-ict', '電腦陳', 'ict', 'ict.e2c', 5,
  $j${"hair":"fringe-heavy","glasses":"octagon-gold","tie":"charcoal","extra":"lanyard","skin":1}$j$::jsonb,
  $j$唔好死背答案，問吓自己個程式做緊乜。$j$,
  'active', true, 99
)
on conflict (id) do update set
  name      = excluded.name,
  track_id  = excluded.track_id,
  module_id = excluded.module_id,
  star      = excluded.star,
  portrait  = excluded.portrait,
  quip      = excluded.quip,
  status    = excluded.status,
  consent   = excluded.consent,
  ord       = excluded.ord;
-- user_id is deliberately absent from the upsert: null now, set later if this
-- teacher ever gets an account.

-- ─── demo placeholders ───────────────────────────────────────────────────────

-- PLACEHOLDER: replace with a teacher who has agreed before any student sees this
insert into teachers (id, name, track_id, module_id, star, portrait, quip, status, consent, ord)
-- demo-a is the routine ICT raid boss until a real ★1/★2 teacher agrees to it.
values ('demo-a', 'Eric Chan', 'ict', 'ict.e2c', 1,
  '{"sprite":"/scene/boss-eric.png"}'::jsonb, '', 'active', true, 0)
on conflict (id) do update set
  name      = excluded.name,
  track_id  = excluded.track_id,
  module_id = excluded.module_id,
  star      = excluded.star,
  portrait  = excluded.portrait,
  quip      = excluded.quip,
  status    = excluded.status,
  consent   = excluded.consent,
  ord       = excluded.ord;
-- PLACEHOLDER: replace with a teacher who has agreed before any student sees this
insert into teachers (id, name, track_id, module_id, star, portrait, quip, status, consent, ord)
values ('demo-b', 'Teacher B', 'physics', null, 2, '{}'::jsonb, '', 'active', true, 3)
on conflict (id) do update set
  name      = excluded.name,
  track_id  = excluded.track_id,
  module_id = excluded.module_id,
  star      = excluded.star,
  portrait  = excluded.portrait,
  quip      = excluded.quip,
  status    = excluded.status,
  consent   = excluded.consent,
  ord       = excluded.ord;
-- PLACEHOLDER: replace with a teacher who has agreed before any student sees this
insert into teachers (id, name, track_id, module_id, star, portrait, quip, status, consent, ord)
values ('demo-c', 'Teacher C', 'biology', null, 3, '{}'::jsonb, '', 'active', true, 4)
on conflict (id) do update set
  name      = excluded.name,
  track_id  = excluded.track_id,
  module_id = excluded.module_id,
  star      = excluded.star,
  portrait  = excluded.portrait,
  quip      = excluded.quip,
  status    = excluded.status,
  consent   = excluded.consent,
  ord       = excluded.ord;
-- PLACEHOLDER: replace with a teacher who has agreed before any student sees this
insert into teachers (id, name, track_id, module_id, star, portrait, quip, status, consent, ord)
values ('demo-d', 'Teacher D', 'chemistry', null, 4, '{}'::jsonb, '', 'active', true, 5)
on conflict (id) do update set
  name      = excluded.name,
  track_id  = excluded.track_id,
  module_id = excluded.module_id,
  star      = excluded.star,
  portrait  = excluded.portrait,
  quip      = excluded.quip,
  status    = excluded.status,
  consent   = excluded.consent,
  ord       = excluded.ord;
-- PLACEHOLDER: replace with a teacher who has agreed before any student sees this
insert into teachers (id, name, track_id, module_id, star, portrait, quip, status, consent, ord)
values ('demo-e', 'Teacher E', 'geography', null, 1, '{}'::jsonb, '', 'active', true, 6)
on conflict (id) do update set
  name      = excluded.name,
  track_id  = excluded.track_id,
  module_id = excluded.module_id,
  star      = excluded.star,
  portrait  = excluded.portrait,
  quip      = excluded.quip,
  status    = excluded.status,
  consent   = excluded.consent,
  ord       = excluded.ord;

commit;
