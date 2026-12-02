# Game loop — shards, teacher cards, rarity

Status: **phase 1 built (28 Nov 2026).** Schema, economy, raid payout, cards screen,
flashcards and voice are in the working tree. Decisions below were made 27 Nov 2026.

## 0. School context

Hong Kong St Stephen's College, Stanley. One deployment, one school — already the
stated non-goal in `docs/ARCHITECTURE.md`.

What that changes concretely:

- **English-medium surface, Chinese proper nouns. Do not build an i18n layer.**
  (One deliberate exception: the optional key-word drill in `docs/KEY-WORDS.md` shows
  Chinese *meanings* as answer options. That is content the student is learning, not a
  translated interface.) The
  UI stays English because the school is EMI and the existing design language is
  English; teacher names, quips and event titles stay Chinese because they are data in
  the language the person actually speaks. `「電腦陳 來襲」` is a proper noun, not an
  untranslated string. A quoted Cantonese quip is a quote, not a locale. Half-translated
  UI is worse than either single language, and an i18n layer would double every copy
  change in this document for no gain.
- **F2 to F6, not only DSE candidates.** `db/seed-f2.sql` already ships junior science.
  A 12-year-old and an 18-year-old get the same card and the same copy: no sarcasm, no
  gambling framing, no streak-shaming.
- **Timezone is already solved.** Every date query pins `Asia/Hong_Kong`
  (`lib/repo.ts:252`, `app/board/page.tsx:20`). The 13:45-13:55 and 13:55-14:05 lunch
  windows are a plain comparison, not a DST problem.
- **The campus is a hillside.** Multi-storey blocks, covered walkways, a coastal edge.
  Geofence accuracy on the lower levels will be worse than the allowance in §9.2, and
  that is the single biggest risk to the event phase.
- **"Hall" is ambiguous at this school.** 社 (house) and the boarding residence are both
  called hall. §9.3 does not settle it, because the two are different data models and
  building the wrong one is a rewrite. Confirm the meaning before phase 3.
- **Teachers are colleagues, not content.** Every teacher on the roster needs to have
  said yes. See `teachers.consent` in §5 — a non-consenting teacher is simply absent
  from the game, with no placeholder and no "coming soon" slot.

## 1. The loop, in one line

    answer items → raid a teacher → shards drop → synthesise that teacher's card
    → the card unlocks the next teacher → the next fight is worth taking

Phase 1 is that sentence and nothing else. Everything else in the original pitch
(GPS events, halls, side quests, voice) is additive on top of it and is specced in
§9 only far enough to prove it does not contradict what is built now.

## 2. What already exists (do not rebuild)

| Piece | File | Note |
|---|---|---|
| Raid engine | `lib/party.ts` | rooms by 6-char code, 5 players, 4 lives, 100 HP / 10 pips, 30s rounds, MCQ from `blocks`, all state advanced inside `settle()` under a locked `parties` row |
| Raid UI | `components/BossBattle.tsx` | poll-driven (1s), damage stickers, answer reveal. **No local simulation** — keep it that way |
| Boss art | `lib/sprites.ts` → `BOSS_SVG` | one hardcoded caricature. This is the thing that becomes data |
| Daily board | `app/board/page.tsx` | ranked by items faced, class-scoped |

Consequences:

- The raid already has the right shape. Phase 1 adds an **exit** to it.
- `settle()` runs on **every poll**, so any payout written there must be idempotent
  at the database level, not in application logic.
- The boss is not data. Phase 1 must make it data before shards can mean anything.

## 3. Locked decisions

| Question | Decision | Consequence |
|---|---|---|
| First slice | Shards → cards → rarity only | No GPS, halls, or events in phase 1 |
| Presence check | **Real geofence, GPS required** | Phase 2. One-shot presence proof, no trail stored. See §9.2 |
| Star meaning | **Rarity tier set by admin, not teaching quality** | Copy must say 稀有度 / rarity, never 好唔好 |
| Unlock gate | **Whichever boss you beat first** | The gate is a *sequence*: craft #2 is refused until craft #1 exists. Not an identity check |
| Voice | None in phase 1 | Field reserved on the card, unrendered |
| Canteen reward | No reward for now | Side quest is shards + a badge only, when it is built |

## 4. Economy

Shards are **per teacher**, not a generic currency. Collecting 電腦陳 shards gets you
電腦陳. A universal shard would make every card equally reachable from every fight,
which deletes the reason to fight a specific boss.

### Drop table

Awarded inside the transaction that flips `parties.status` to `'done'`.

    boss defeated               1   (that teacher's shard, one per party per player)
    anything else               0

The drop is the kill, not the score: a broken boss pays exactly one shard, and a
raid that does not break the boss pays nothing. Correct answers already pay in the
lesson (mastery), so paying them again in the raid would buy cards with grinding
rather than with beating a teacher.

### Craft thresholds

One raid per star: beat a 4★ teacher four times and the card is yours.

    ★1  1   ★2  2   ★3  3   ★4  4   ★5  5
    電腦陳  3   (the unlock boss, see below)

**The unlock boss.** 電腦陳 is bought with a separate track, not by farming him:
every raid win drops **one boss shard** (`reason = 'unlock'`, one per party per
player, so a replayed poll writes nothing). Three boss shards craft him, from any
boss — which makes him the reward for learning the raid rather than for grinding
one teacher. He is never picked as a room boss (ord 99), so this is the only way in.
The raid end screen reports the track: `+1 boss shard · 2/3 toward 電腦陳`.

A 1★ boss therefore pays for itself in one clean raid, and the first card is one
raid away: enough to teach the loop, not enough to make the ladder flat.

### No duplicates, no inflation

Each teacher is owned **once**. Defeating an owned boss adds a win count, not
currency. Replaying is worth it because the count shows on the card, not because it
mints anything.

Star is the teacher's admin rarity and **never changes**. Do not build star-up:
it would either contradict "star = rarity tier" or turn a colleague from a 2★
into a 5★ in front of students.

## 5. Data model

Follows `db/schema.sql`: raw SQL, snake_case, `text` ids where the id is readable.

    create table teachers (
      id          text primary key,                -- 'chan-ict', 'lee-phy' — stable, printed on the card
      user_id     uuid references users(id) on delete set null,  -- null for a retired teacher
      name        text not null,
      track_id    text not null references tracks(id) on delete cascade,
      module_id   text references modules(id) on delete set null,
      star        smallint not null check (star between 1 and 5),
      portrait    jsonb not null default '{}',     -- portrait parts, see §6
      quip        text not null default '',        -- one line on the card; never spoken in phase 1
      status      text not null default 'active' check (status in ('active','retired')),
      consent     boolean not null default false,   -- see below
      ord         int not null default 0,
      created_at  timestamptz not null default now()
    );

`consent` defaults to **false**, and only `consent = true and status = 'active'` rows
can be drawn as a boss or appear in `/cards`. A colleague who declines is not a
disabled card or a silhouette — they do not exist in the game at all. Phase 1 seeds
this by explicit yes, one row at a time; a bulk import that assumes consent is a
staff-relations incident with a schema.

    create table shard_ledger (
      id         bigint generated always as identity primary key,
      user_id    uuid not null references users(id) on delete cascade,
      teacher_id text not null references teachers(id) on delete cascade,
      delta      int not null,
      reason     text not null check (reason in ('raid','first-clear','event','consolation')),
      party_id   uuid references parties(id) on delete set null,
      created_at timestamptz not null default now()
    );
    -- the idempotency guard: settle() may run a hundred times for one party,
    -- the payout lands once
    create unique index shard_raid_once on shard_ledger (party_id, user_id, reason)
      where party_id is not null;
    create index shard_balance on shard_ledger (user_id, teacher_id);

    create table cards (
      user_id     uuid not null references users(id) on delete cascade,
      teacher_id  text not null references teachers(id) on delete cascade,
      first_won_at timestamptz not null default now(),
      wins        int not null default 0,
      primary key (user_id, teacher_id)
    );

    alter table parties add column boss_teacher_id text references teachers(id) on delete set null;

Balance is `sum(delta)`, never a stored counter. A stored counter plus a ledger is
two sources of truth and one of them is always wrong.

## 6. Presentation ladder

The reward is the presentation, so the ladder is ordered by *how much moves*, and
every rung is CSS over an inline SVG — **no art pipeline, no image assets, no
animation library**.

| ★ | Art | Motion | Extras |
|---|---|---|---|
| 1 | 1 frame | none. Flat, honest, like a plain photo | — |
| 2 | 1 frame | idle breath, 3s loop (`translateY 0 → -1.5px`) | — |
| 3 | 1 frame | idle + blink every 6s + shadow pulse | quip line visible |
| 4 | 3 poses, cycled on tap | idle + blink + entrance sweep (3 hard-shadow rays) | name stamp animates in |
| 5 | 3 poses + foil layer | everything above + conic-gradient foil sweep, 8s loop + 2px particle ring | full-screen summon, 1.2s, skippable on tap |

**Portraits are parametric.** `BOSS_SVG` is already a composition of parts (fringe,
glasses, tie, collar). `lib/portrait.ts` turns that into a function of a JSON spec:

    { hair: "fringe-heavy", glasses: "octagon-gold", tie: "charcoal", skin: 2, extra: "lanyard" }

Adding a teacher is one row, not a commission. A hand-drawn override is allowed
later via `portrait.override`, so the generator never becomes a ceiling.

The loading screen (人仔 running between buildings) and voice lines shipped with the
cards screen: `components/LoadingScreen.tsx` + `StartupVeil` and the Speak control on a
flashcard. Neither is load-bearing.

## 7. Phase 1 — build order

Six tasks. Tasks 1–4 are sequential (schema → economy → raid wiring → API).
Tasks 5–6 run in parallel with 4 once the API shape is fixed.

### Task 1 — schema

Owns: `db/schema.sql`, `db/migrate-prod.sql`, `db/seed-teachers.sql`

- Add `teachers`, `shard_ledger`, `cards`, `parties.boss_teacher_id` exactly as §5.
- Seed the roster **from teachers who have agreed**, one row each. Include the
  existing `BOSS_SVG` caricature as teacher #1 so the first raid looks identical to
  today. Start with 6-8 names, not the whole staff list — a small roster proves the
  loop and leaves room for a teacher to decline without a visible gap.
- Done: `psql "$DATABASE_URL" -f db/migrate-prod.sql` applies clean against a copy of prod;
  `select count(*) from teachers` > 0 after seeding.

### Task 2 — economy module

Owns: `lib/economy.ts` (new)

- Constants: thresholds, drop weights, star table.
- `awardRaid(client, partyId, teacherId)` — runs inside the caller's transaction,
  inserts one row per player, relies on the unique index for idempotency.
- `collectionFor(userId)` — owned cards joined to `teachers`, plus per-teacher shard
  balance, plus (if unowned) shards/threshold.
- `craftCard(userId, teacherId)` — transactional; refuses if balance < threshold;
  **refuses if the user owns zero cards and has already been refused once** — i.e.
  the gate is: `owned = 0 and shards(teacher) >= threshold` is always allowed;
  any craft of a *second* teacher requires `owned >= 1`.
- Done: unit-level check via a scratch script; `npm run typecheck`.

### Task 3 — raid wiring

Owns: `lib/party.ts`, `components/BossBattle.tsx`

- `createParty` picks a `teachers` row matching the module (module match first, then
  track, then any active), stores `boss_teacher_id`.
- `PartyView` gains `boss: { id, name, star, portrait, quip }` and, on `done`,
  `payout: { shards, balance, craftable }`.
- `settle()` calls `awardRaid` **once**, in the same transaction as the flip to `done`.
- `BossBattle` renders the boss from `view.boss`; end screen shows shards earned,
  running balance, and a 合成 button that POSTs to the craft endpoint.
- Do **not** add client-side game simulation. The poll stays the only truth.
- Done: two browsers, one raid to completion, shards appear once; refresh 20× and the
  ledger row count stays at 2.

### Task 4 — card API + collection screen

Owns: `app/api/cards/route.ts`, `app/api/cards/craft/route.ts`, `app/cards/page.tsx`,
`app/cards/cards.css`, `components/Card.tsx`

- `GET /api/cards` → collection. `POST /api/cards/craft` `{ teacherId }` → card or a
  named refusal (`not-enough-shards` | `craft-first-card-first` | `already-owned`).
- `/cards`: grid sorted owned-first then star desc; unowned show a silhouette, a
  shard progress bar, and the teacher's name only if the student has met them.
- `<Card>` implements the §6 ladder via a `star` prop.
- Done: craft a 1★, see it in the grid, confirm the second craft is refused.

### Task 5 — tab bar (parallel)

Owns: `components/TabBar.tsx`, `app/globals.css`

- Sixth tab, **Cards**, between Boss and Board. Icons only under 380px so six tabs
  hold at 375. Red badge when any teacher is craftable.
- Done: at 320/375/430px no label clips and no tab wraps.

### Task 6 — teacher roster visibility (parallel)

Owns: `app/me/page.tsx`, `app/teach/page.tsx`

- `/me`: shards collected, cards owned, link to `/cards`.
- `/teach`: read-only roster with star + status. Editing stars is phase 2 and stays
  admin-only — a teacher must not be able to set their own rarity.
- Done: `npm run typecheck && npm run build` clean.

### Definition of done for phase 1

    npm run typecheck                      # clean
    npm run build                          # clean
    # manual, two browsers:
    # raid → win → shards once → craft teacher #1 → craft teacher #2 refused
    # reload the raid 20x → ledger unchanged

## 8. Copy rules

- Star is **稀有度**, never 質素 / 級數. "5★ 稀有" not "5★ 老師".
- One language of interface, two languages on the card. UI strings are English; names,
  quips and event titles are whatever the person is called. Never machine-translate a
  colleague's name, and never render a Chinese name in a Latin font stack —
  `--font-display` is Archivo Black, which has no CJK coverage, so Chinese card text
  takes the system CJK face and must be sized separately or it will fall back to
  Times and look broken.
- A defeated teacher keeps their dignity: the end screen says 擊破, not 擊敗.
- Never rank teachers. Rarity is not a leaderboard.
- No card trading, ever. Trading a colleague's card between students is a
  bullying vector and there is no version of this that is worth it.

## 9. Later phases (specced, not built)

### 9.1 World boss and events

`「電腦陳 來襲」` cannot run on the current room model. 200 students in a 10-minute
lunch window against a 5-player room means 40 rooms and no shared boss.

Needs a second model: `events` (id, teacher_id, opens_at, closes_at, hp_total,
hp_remaining, shard_multiplier) and `event_hits` (event_id, user_id, damage). Damage
accumulates asynchronously; there is no round clock and no lives. The room raid
stays as the private co-op mode; the event is the public one.

復刻 is just a new `events` row pointing at a `teachers.status = 'retired'` row, which
is exactly why `teachers.user_id` is nullable and `status` exists in phase 1.

### 9.2 Geofence check-in (decision: real geofence, GPS required)

    event_visits (event_id, user_id, lat, lng, accuracy_m, created_at)
    -- one row per user per event. Coordinates are hashed after verification;
    -- a location trail is personal data and this app does not keep one.

Rules: HTTPS only, `getCurrentPosition` inside a user gesture, accept `accuracy_m ≤ 50`,
50m radius, one shot per event. Refuse silently rather than showing the target
coordinate — otherwise the coordinate is leaked and the fence is decorative.

**Hong Kong PDPO, and the fact that the users are minors.** Location is personal data
under the Personal Data (Privacy) Ordinance, the school is the data user, and most of
the roster is under 18. Before the first event ships:

- a written purpose statement ("to confirm you were at the event venue, once"),
- a retention rule (hash the coordinate after verification, keep the hash and the
  pass/fail, never the trail),
- a DPO/parent-facing note, because collecting a minor's location needs a lawful basis
  the school can actually point at,
- plus the school's own IT policy on what a student device may be asked to do.

This is the part of the pitch most likely to stop the feature, and it stops it before
code review, not after.

**Known cost, accepted:** iOS permission refusal and indoor accuracy will cost
turnout. There is no QR fallback in the plan because the decision was "GPS
required". If turnout collapses on the first event, adding a staff-scanned code is
a one-day change and should be treated as a policy decision, not an engineering one.

### 9.3 Halls / houses — blocked on one answer

`halls` (id, name) + `users.hall_id`. Every shard awarded also credits a hall ledger.
Two leaderboards: individual cards, hall total. Choice is one-time per term.

**Blocked:** at this school "hall" may mean 社 (house) or the boarding residence.
Those are different models:

- 社 → `users.house_id`, fixed at intake, 6-8 groups, everyone in exactly one.
- boarding hall → `hall_occupancy(user_id, hall_id, term)`, because boarders move and
  day students are in none.

Getting this wrong is a migration, not a rename. Answer it before phase 3 starts.
Either way it does not ship before the card loop is proven — a faction with nothing
to fight over is a worse first impression than no faction.

### 9.4 Side quests

- 新生 quest: the rules, as a 6-item lesson. This one is worth building because it
  replaces the current onboarding, which is a paragraph of text.
- 赤柱餐廳: check-in only, shards + badge, **no meal reward** (decision 27 Nov).
- `English Week` / `Chinese Week`: `events.shard_multiplier = 2`. Already free because
  shards flow through a ledger with a `reason` column.

## 10. Non-goals

- Monetisation of any kind. No paid shards, no loot boxes, no ads.
- Star-up / levelling of cards. Star is rarity, permanently.
- Card trading or gifting.
- Voice in phase 1.
- A server-side game loop. The poll stays authoritative.
- Per-user FSRS weight tuning, mock papers, anything already deferred in
  `docs/ARCHITECTURE.md`.
