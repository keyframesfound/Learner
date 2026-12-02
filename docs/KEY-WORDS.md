# Key words — the optional per-chapter vocabulary drill

Every chapter carries a small optional drill that shows an **English word** and asks
the student to pick its **Chinese meaning**. It exists for the student who follows the
lesson but does not know the vocabulary: they review the words without touching the
chapter's questions or its completion state.

## Where it lives

| piece | path |
| --- | --- |
| content (source of truth) | `content/vocab/<lesson-slug>.json` |
| generator | `scripts/gen-vocab-seed.mjs` |
| generated seed | `db/seed-vocab.sql` |
| reader | `lib/repo.ts` → `getLesson()` returns `vocab` |
| screen | `app/drill/[lesson]/words/page.tsx` |
| player | `components/ItemPlayer.tsx`, `variant="vocab"` |

## Storage

A key word is a block row with its own kind:

    blocks.kind = 'vocab'

It reuses the mcq payload shape, so the player, the attempt log and the spaced
repetition table all work unchanged:

    { "prompt": "mixture",                // the english word
      "options": [{"text":"混合物"}, …],   // four chinese meanings
      "answer": 0,                        // index into options
      "why": "混合物 — Air is a mixture of gases, not a compound.",
      "wrongWhy": "The meaning is 混合物 — …" }

The kind is what keeps the drill honest. Every query that counts or serves the
chapter's questions filters `kind = 'mcq'`:

- `lib/repo.ts` `getLesson()` — the drill's item list
- `lib/repo.ts` `getPath()` — the "x of y done" completion counts
- `lib/party.ts` `start` — the boss raid question pool

so adding key words can never make a chapter harder to finish or leak a vocabulary
question into a raid. Attempts are logged with the block's own kind, so stats can
tell a word review from a question.

## Content rules

- Six words per chapter, taken from the terms the chapter already bolds in its notes.
- `meaning` is Traditional Chinese as used in Hong Kong textbooks (混合物, 光合作用,
  電阻). No Simplified characters, no Mandarin colloquialisms.
- **The six meanings in one chapter must be distinct**, because each question's three
  wrong options are the chapter's other meanings. Never put two near-synonyms in one
  set: `rheostat` / `variable resistor` and `cell` / `battery` were removed for this
  reason, and `reassign` was replaced because the chapter defines rebinding as the
  same act.
- `example` is one short English sentence from the chapter's own ideas.
- The correct index rotates 0,1,2,3 across the chapter so a student cannot win by
  pressing A.

## Regenerating

    node scripts/gen-vocab-seed.mjs          # content/vocab/*.json -> db/seed-vocab.sql
    psql "$DATABASE_URL" -f db/seed-vocab.sql

The generator is deterministic: the same JSON always produces the same seed file, and
the seed deletes a chapter's existing `vocab` blocks before inserting, so re-running
it is safe.

## Adding a chapter

1. Write `content/vocab/<lesson-slug>.json` with `slug`, `module` and six `words`.
2. `node scripts/gen-vocab-seed.mjs` and apply the seed.
3. Open `/drill/<lesson-slug>` — the "Key words · 6 — optional" row appears on the
   read-first screen, an `Aa` chip appears in the player's top bar, and the lesson's
   completion screen links back to it.

## Not covered yet

- The teacher CSV importer (`lib/question-csv.ts`) writes `kind='mcq'` only.
- The teach dashboard lists notes and mcq blocks, so `vocab` blocks are not visible
  or editable there. Authoring is via the JSON + generator until that UI grows a
  key-word editor.
