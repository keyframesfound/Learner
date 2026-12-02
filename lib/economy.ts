import type { PoolClient } from "pg";
import { pool } from "./db";

/**
 * Shards needed to synthesise a card: one raid per star. A broken boss drops a
 * single shard, so a 4★ teacher is won by beating them four times
 * (docs/GAME-LOOP.md §4).
 */
export const SHARD_THRESHOLD: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
};

/**
 * The unlock boss is paid by the boss track, not by farming his own shards:
 * every raid win drops one boss shard and three of them buy 電腦陳. He never
 * appears as a room boss (ord 99 puts him last in pickBossId), so the track is
 * the only way in.
 */
export const UNLOCK_BOSS = "chan-ict";
export const UNLOCK_SHARDS = 3;

/** what one card costs: the rarity table, except the unlock boss */
export function shardThreshold(teacherId: string, star: 1 | 2 | 3 | 4 | 5) {
  return teacherId === UNLOCK_BOSS ? UNLOCK_SHARDS : SHARD_THRESHOLD[star];
}

/* the drop is the kill, not the score: a broken boss pays exactly one shard for
   that teacher, and a raid that does not break the boss pays nothing */
const RAID_DROP = 1;
/* the raid is lost when the party's total correct answers never reach 10 pips,
   which is the same 10 the boss HP bar counts down in components/BossBattle.tsx */
const BOSS_PIPS = 10;

export type Flashcard = { id: string; front: string; back: string };

export type CollectionCard = {
  id: string;
  name: string;
  star: 1 | 2 | 3 | 4 | 5;
  portrait: Record<string, unknown>;
  quip: string;
  owned: boolean;
  wins: number;
  firstWonAt: string | null;
  balance: number;
  threshold: number;
  craftable: boolean;
  track: string;
  moduleName: string | null;
  flashcards: Flashcard[];
};

export type Collection = {
  cards: CollectionCard[];
  firstDefeated: string | null;
  totals: { owned: number; shards: number };
};

export type CraftFailure =
  | "already-owned"
  | "not-enough-shards"
  | "craft-your-first-boss-first"
  | "unknown-teacher"
  | "not-consented";

type TeacherRow = {
  id: string;
  name: string;
  star: number;
  portrait: Record<string, unknown>;
  quip: string;
  status: "active" | "retired";
  consent: boolean;
  track_id: string;
  module_id: string | null;
  module_name: string | null;
};

type CollectionRow = TeacherRow & {
  owned: boolean;
  wins: number;
  first_won_at: Date | null;
  balance: number;
};

type BlockRow = {
  teacher_id: string;
  block_id: string;
  payload: Record<string, unknown> | null;
};

function starOf(value: unknown): 1 | 2 | 3 | 4 | 5 {
  const n = Math.trunc(Number(value));
  return (n >= 1 && n <= 5 ? n : 1) as 1 | 2 | 3 | 4 | 5;
}

/** Payload fields are jsonb; keep only the plain text the card should show. */
function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function flashcardsFrom(rows: BlockRow[]): Map<string, Flashcard[]> {
  const out = new Map<string, Flashcard[]>();
  for (const row of rows) {
    const payload = row.payload ?? {};
    const rawOptions = payload.options;
    const options = Array.isArray(rawOptions) ? rawOptions : [];
    const answer = Number(payload.answer);
    const chosen = Number.isInteger(answer) && answer >= 0 ? options[answer] : undefined;
    const optionText =
      chosen !== null && typeof chosen === "object"
        ? text((chosen as { text?: unknown }).text)
        : "";
    const card: Flashcard = {
      id: row.block_id,
      front: text(payload.prompt),
      back: `${optionText} - ${text(payload.why)}`,
    };
    const list = out.get(row.teacher_id);
    if (list) list.push(card);
    else out.set(row.teacher_id, [card]);
  }
  return out;
}

/**
 * Up to six MCQ answer cards, drawn from lessons in the teacher's module. A
 * teacher with no module (e.g. a subject-wide boss) draws from every module in
 * their track instead. Order is lesson.ord then block.ord.
 */
async function loadFlashcards(
  run: (sql: string, params: unknown[]) => Promise<{ rows: BlockRow[] }>,
  teacherIds: string[],
): Promise<Map<string, Flashcard[]>> {
  if (teacherIds.length === 0) return new Map();
  const { rows } = await run(
    `with picked as (
       select t.id as teacher_id, b.id as block_id, b.payload,
              row_number() over (
                partition by t.id
                order by l.ord, b.ord, b.created_at, b.id
              ) as rn
         from teachers t
         join lessons l
           on l.module_id = t.module_id
           or (t.module_id is null
               and l.module_id in (select m.id from modules m where m.track_id = t.track_id))
         join blocks b on b.lesson_id = l.id and b.kind = 'mcq'
        where t.id = any($1::text[])
     )
     select teacher_id, block_id, payload
       from picked
      where rn <= 6
      order by teacher_id, rn`,
    [teacherIds],
  );
  return flashcardsFrom(rows);
}

function cardOf(
  row: CollectionRow,
  ownedCount: number,
  firstDefeated: string | null,
  flashcards: Flashcard[],
): CollectionCard {
  const star = starOf(row.star);
  const threshold = shardThreshold(row.id, star);
  const balance = Number(row.balance);
  const owned = row.owned === true;
  return {
    id: row.id,
    name: row.name,
    star,
    portrait: row.portrait ?? {},
    quip: row.quip,
    owned,
    wins: Number(row.wins),
    firstWonAt: row.first_won_at ? row.first_won_at.toISOString() : null,
    balance,
    threshold,
    /* the gate is a sequence, not an identity check: the first card may only be
       the boss you actually beat first, after that any teacher with enough shards */
    craftable:
      !owned &&
      balance >= threshold &&
      (ownedCount > 0 || row.id === firstDefeated || row.id === UNLOCK_BOSS),
    track: row.track_id,
    moduleName: row.module_name ?? null,
    flashcards: owned ? flashcards : [],
  };
}

/**
 * Write the raid payout for every player seated in the party. Recomputes from
 * party_answers, so the result cannot be spoofed by a client. Runs inside the
 * caller's transaction, which already holds the parties row for update.
 *
 * settle() can reach the 'done' transition on many polls, so the inserts rely on
 * the unique indexes rather than on a read-then-write check: shard_raid_once makes
 * a replay of this party a no-op.
 */
export async function awardRaid(
  client: PoolClient,
  args: { partyId: string; teacherId: string },
): Promise<void> {
  const { partyId, teacherId } = args;

  const { rows: tally } = await client.query<{ user_id: string; correct: number }>(
    `select user_id, (count(*) filter (where correct))::int as correct
       from party_answers
      where party_id = $1
      group by user_id`,
    [partyId],
  );
  const totalCorrect = tally.reduce((n, r) => n + Number(r.correct), 0);
  const bossDefeated = totalCorrect >= BOSS_PIPS;

  const { rows: roster } = await client.query<{ user_id: string }>(
    "select user_id from party_players where party_id = $1 order by joined_at",
    [partyId],
  );

  /* a raid that does not break the boss drops nothing, so there is no row to
     write and no balance to explain */
  if (!bossDefeated) return;

  for (const { user_id } of roster) {
    const { rows: written } = await client.query<{ id: string }>(
      `insert into shard_ledger (user_id, teacher_id, delta, reason, party_id)
       values ($1, $2, $3, 'raid', $4)
       on conflict do nothing
       returning id`,
      [user_id, teacherId, RAID_DROP, partyId],
    );

    /* the insert result is the replay guard: a second poll for the same party
       returns no row, so neither the win count nor the boss shard can inflate */
    if (written.length === 0) continue;

    await client.query(
      "update cards set wins = wins + 1 where user_id = $1 and teacher_id = $2",
      [user_id, teacherId],
    );

    /* one boss shard per win toward the unlock boss: beat any boss three times
       and 電腦陳 becomes craftable. The same unique index makes a replayed poll
       write nothing, so the counter cannot inflate. */
    if (teacherId !== UNLOCK_BOSS) {
      await client.query(
        `insert into shard_ledger (user_id, teacher_id, delta, reason, party_id)
         values ($1, $2, 1, 'unlock', $3)
         on conflict do nothing`,
        [user_id, UNLOCK_BOSS, partyId],
      );
    }
  }
}

/*
 * Every teacher the student should know about, with the shard balance that buys
 * them. A withdrawn consent row is absent, not greyed out. A retired teacher only
 * appears to someone who already met them: a teacher who left the school should
 * not show up as an unreachable silhouette.
 */
export async function collectionFor(userId: string): Promise<Collection> {
  const { rows: firstRows } = await pool.query<{ teacher_id: string }>(
    /* a consolation row is a loss, so only a win can set the first boss */
    `select teacher_id
       from shard_ledger
      where user_id = $1 and reason = 'raid'
      order by created_at, id
      limit 1`,
    [userId],
  );
  const firstDefeated = firstRows[0]?.teacher_id ?? null;

  const { rows } = await pool.query<CollectionRow>(
    `with bal as (
       select teacher_id, coalesce(sum(delta), 0)::int as balance
         from shard_ledger
        where user_id = $1
        group by teacher_id
     )
     select t.id, t.name, t.star, t.portrait, t.quip, t.status, t.consent,
            t.track_id, t.module_id, m.name as module_name,
            (c.teacher_id is not null) as owned,
            coalesce(c.wins, 0) as wins,
            c.first_won_at,
            coalesce(bal.balance, 0) as balance
       from teachers t
       left join modules m on m.id = t.module_id
       left join cards c on c.user_id = $1 and c.teacher_id = t.id
       left join bal on bal.teacher_id = t.id
      where t.consent = true
        and (t.status = 'active' or c.teacher_id is not null or bal.teacher_id is not null)
      order by (c.teacher_id is not null) desc, t.star desc, t.ord, t.name`,
    [userId],
  );

  const ownedCount = rows.filter((r) => r.owned).length;
  const ownedIds = rows.filter((r) => r.owned).map((r) => r.id);
  const flashcards = await loadFlashcards(
    (sql, params) => pool.query<BlockRow>(sql, params),
    ownedIds,
  );
  const cards = rows.map((r) =>
    cardOf(r, ownedCount, firstDefeated, flashcards.get(r.id) ?? []),
  );

  /* a shard count that includes currency on an invisible teacher is a number the
     ui cannot explain, so the same consent filter applies. joining the ledger
     already proves the student has a row for the teacher, which is exactly
     collectionFor's condition for showing a retired one */
  const { rows: sumRows } = await pool.query<{ shards: number }>(
    `select coalesce(sum(l.delta), 0)::int as shards
       from shard_ledger l
       join teachers t on t.id = l.teacher_id
      where l.user_id = $1 and t.consent = true`,
    [userId],
  );

  return {
    cards,
    firstDefeated,
    totals: { owned: ownedCount, shards: Number(sumRows[0]?.shards ?? 0) },
  };
}

/**
 * Buy one teacher's card with that teacher's shards. The balance read and the
 * insert share one transaction: without it a poll landing between the read and
 * the insert could double-spend a balance that is only ever sum(delta).
 */
export async function craftCard(
  userId: string,
  teacherId: string,
): Promise<{ ok: true; card: CollectionCard } | { ok: false; error: CraftFailure }> {
  const client = await pool.connect();
  let failure: CraftFailure | null = null;
  let card: CollectionCard | null = null;

  try {
    await client.query("begin");

    const { rows: teacherRows } = await client.query<TeacherRow>(
      `select t.id, t.name, t.star, t.portrait, t.quip, t.status, t.consent,
              t.track_id, t.module_id, m.name as module_name
         from teachers t
         left join modules m on m.id = t.module_id
        where t.id = $1`,
      [teacherId],
    );
    const teacher = teacherRows[0];

    if (!teacher) {
      failure = "unknown-teacher";
    } else if (!teacher.consent) {
      failure = "not-consented";
    } else {
      const star = starOf(teacher.star);
      const threshold = shardThreshold(teacher.id, star);

      const { rows: ownedRows } = await client.query(
        "select 1 from cards where user_id = $1 and teacher_id = $2",
        [userId, teacherId],
      );

      if (ownedRows.length > 0) {
        failure = "already-owned";
      } else {
        /* the gate runs before the balance check: a student who has never won a
           raid must be told to win one, not that they are short of shards. a null
           firstDefeated (losses only) compares unequal to every id and refuses */
        const { rows: firstRows } = await client.query<{ teacher_id: string }>(
          `select teacher_id
             from shard_ledger
            where user_id = $1 and reason = 'raid'
            order by created_at, id
            limit 1`,
          [userId],
        );
        const firstDefeated = firstRows[0]?.teacher_id ?? null;
        const { rows: countRows } = await client.query<{ n: number }>(
          "select count(*)::int as n from cards where user_id = $1",
          [userId],
        );
        const ownedCount = Number(countRows[0]?.n ?? 0);

        if (ownedCount === 0 && firstDefeated !== teacher.id && teacher.id !== UNLOCK_BOSS) {
          failure = "craft-your-first-boss-first";
        } else {
          const { rows: balRows } = await client.query<{ balance: number }>(
            `select coalesce(sum(delta), 0)::int as balance
               from shard_ledger
              where user_id = $1 and teacher_id = $2`,
            [userId, teacherId],
          );
          const balance = Number(balRows[0]?.balance ?? 0);

          if (balance < threshold) {
            failure = "not-enough-shards";
          } else {
            const { rows: cardRows } = await client.query<{ first_won_at: Date }>(
              `insert into cards (user_id, teacher_id)
               values ($1, $2)
               on conflict (user_id, teacher_id) do nothing
               returning first_won_at`,
              [userId, teacherId],
            );
            const won = cardRows[0];
            if (!won) {
              /* lost a race with a concurrent craft for the same teacher */
              failure = "already-owned";
            } else {
              /* spending shards is a ledger row, so the balance stays sum(delta) */
              await client.query(
                `insert into shard_ledger (user_id, teacher_id, delta, reason)
                 values ($1, $2, $3, 'craft')`,
                [userId, teacherId, -threshold],
              );
              const flashcards = await loadFlashcards(
                (sql, params) => client.query<BlockRow>(sql, params),
                [teacher.id],
              );
              card = cardOf(
                {
                  ...teacher,
                  owned: true,
                  wins: 0,
                  first_won_at: won.first_won_at,
                  balance: balance - threshold,
                },
                ownedCount,
                firstDefeated,
                flashcards.get(teacher.id) ?? [],
              );
            }
          }
        }
      }
    }

    await client.query(failure ? "rollback" : "commit");
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  if (failure) return { ok: false, error: failure };
  if (!card) throw new Error("craft committed without a card");
  return { ok: true, card };
}
