/**
 * The question CSV contract.
 *
 * One flat table, one row per MCQ. This module owns three things so they can
 * never drift apart: the column names, the parser that turns a pasted sheet
 * into blocks, and the prompt teachers copy into an AI agent to generate one.
 */

export const CSV_COLUMNS = [
  "prompt",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "option_e",
  "answer",
  "why",
  "code",
  "level",
] as const;

type Column = (typeof CSV_COLUMNS)[number];

export const CSV_HEADER = CSV_COLUMNS.join(",");

export const CSV_SAMPLE = [
  '"Which Python type stores an ordered, mutable sequence of items?",tuple,list,set,dict,,B,Only a list is both ordered and mutable; tuples are immutable and sets are unordered.,,recall',
  'What does this code print?,5,6,56,TypeError,,B,"a is 5, so a + 1 prints 6.","a = 5\nprint(a + 1)",apply',
].join("\n");

export type QuestionLevel = "recognize" | "recall" | "apply" | "construct";

export type ParsedItem = {
  level: QuestionLevel;
  payload: {
    prompt: string;
    options: { text: string }[];
    answer: number;
    why: string;
    code?: string[];
  };
};

export type RowProblem = { row: number; message: string };
export type CsvParse = { items: ParsedItem[]; problems: RowProblem[] };

/* ── headings ──────────────────────────────────────────────────────────── */

const ALIASES: Record<string, Column> = {
  prompt: "prompt",
  question: "prompt",
  stem: "prompt",
  q: "prompt",
  text: "prompt",

  option_a: "option_a",
  option_b: "option_b",
  option_c: "option_c",
  option_d: "option_d",
  option_e: "option_e",
  a: "option_a",
  b: "option_b",
  c: "option_c",
  d: "option_d",
  e: "option_e",
  option_1: "option_a",
  option_2: "option_b",
  option_3: "option_c",
  option_4: "option_d",
  option_5: "option_e",
  choice_a: "option_a",
  choice_b: "option_b",
  choice_c: "option_c",
  choice_d: "option_d",
  choice_e: "option_e",

  answer: "answer",
  correct: "answer",
  correct_answer: "answer",
  key: "answer",
  ans: "answer",

  why: "why",
  explanation: "why",
  rationale: "why",
  reason: "why",

  code: "code",
  snippet: "code",
  source: "code",

  level: "level",
  difficulty: "level",
};

const LEVELS: Record<string, QuestionLevel> = {
  recognize: "recognize",
  recognition: "recognize",
  core: "recognize",
  easy: "recognize",
  basic: "recognize",
  fact: "recognize",
  recall: "recall",
  remember: "recall",
  definition: "recall",
  apply: "apply",
  application: "apply",
  medium: "apply",
  predict: "apply",
  use: "apply",
  construct: "construct",
  construction: "construct",
  hard: "construct",
  advanced: "construct",
  write: "construct",
};

const normalizeHeading = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/* ── cells ─────────────────────────────────────────────────────────────── */

function codeLines(raw: string): string[] | undefined {
  let value = raw.trim();
  if (!value) return undefined;
  // agents often escape newlines inside a cell; honour that when there are none
  if (!value.includes("\n") && /\\n/.test(value)) value = value.replace(/\\r\\n|\\n/g, "\n");
  const lines = value.split("\n").map((line) => line.replace(/\s+$/, ""));
  while (lines.length > 0 && lines[0] === "") lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines.length > 0 ? lines : undefined;
}

function resolveAnswer(raw: string, options: { text: string }[]): number {
  const value = raw.trim();
  if (!value) return -1;
  if (/^[a-e]$/i.test(value)) return value.toUpperCase().charCodeAt(0) - 65;
  if (/^[1-5]$/.test(value)) return Number(value) - 1;
  return options.findIndex((option) => option.text.trim().toLowerCase() === value.toLowerCase());
}

/* ── the parser ────────────────────────────────────────────────────────── */

export function parseQuestionCsv(rows: string[][]): CsvParse {
  const items: ParsedItem[] = [];
  const problems: RowProblem[] = [];
  if (rows.length === 0) return { items, problems: [{ row: 1, message: "The file is empty." }] };

  const head = rows[0] ?? [];
  const mapped = head.map((cell) => ALIASES[normalizeHeading(cell)] ?? null);
  const hasHeader = mapped.filter(Boolean).length >= 3 && mapped.includes("prompt");
  const order: (Column | null)[] = hasHeader ? mapped : [...CSV_COLUMNS];
  const body = hasHeader ? rows.slice(1) : rows;

  if (body.length === 0) {
    return {
      items,
      problems: [{ row: 1, message: "Only a header row was found — add at least one question." }],
    };
  }

  const seen = new Set<string>();

  body.forEach((cells, index) => {
    const row = hasHeader ? index + 2 : index + 1;
    const get = (key: Column) => {
      const column = order.indexOf(key);
      return column >= 0 ? (cells[column] ?? "").trim() : "";
    };

    const prompt = get("prompt");
    if (!prompt) {
      problems.push({ row, message: "No question text in the prompt column." });
      return;
    }

    const keys = ["option_a", "option_b", "option_c", "option_d", "option_e"] as const;
    const rawOptions = keys.map((key) => get(key));
    const options: { text: string }[] = [];
    for (const text of rawOptions) {
      if (!text) break;
      options.push({ text });
    }
    if (options.length < 2) {
      problems.push({ row, message: "Needs at least options a and b filled in." });
      return;
    }
    if (rawOptions.slice(options.length).some(Boolean)) {
      problems.push({
        row,
        message: "Options must be filled in order, a then b then c — there is a gap.",
      });
      return;
    }

    const answer = resolveAnswer(get("answer"), options);
    if (answer < 0 || answer >= options.length) {
      const letters = options.map((_, i) => String.fromCharCode(65 + i)).join("/");
      problems.push({
        row,
        message: 'Answer "' + (get("answer") || "(blank)") + '" is not one of ' + letters + ".",
      });
      return;
    }

    const why = get("why");
    if (!why) {
      problems.push({ row, message: "Write why the answer is right (the why column)." });
      return;
    }

    const key = prompt.toLowerCase().replace(/\s+/g, " ").trim();
    if (seen.has(key)) {
      problems.push({ row, message: "Duplicate question in this file — skipped." });
      return;
    }
    seen.add(key);

    const code = codeLines(get("code"));
    items.push({
      level: LEVELS[normalizeHeading(get("level"))] ?? "recognize",
      payload: code ? { prompt, options, answer, why, code } : { prompt, options, answer, why },
    });
  });

  return { items, problems };
}

/* ── what a teacher hands to an AI agent ───────────────────────────────── */

export const AGENT_PROMPT = [
  "You are writing multiple-choice questions for a Hong Kong secondary school class using the Learner app.",
  "",
  "Return ONE CSV file and nothing else. The first row is this exact header:",
  "",
  CSV_HEADER,
  "",
  "Column rules",
  "- prompt — the question stem, one idea per item, exam register. No numbering, no 'Q1.'.",
  "- option_a … option_e — four or five options. Every option must be plausible. Leave option_e blank when you only have four. Never use 'all of the above', 'none of the above' or joke options.",
  "- answer — the letter of the correct option, A–E. Exactly one answer.",
  "- why — one sentence, at most 30 words, saying why the answer is right and, where possible, the misconception the distractors are testing.",
  "- code — optional. Leave blank for text-only questions. For code questions put the snippet in ONE quoted cell; real line breaks inside the quotes are fine. Never split code across cells.",
  "- level — exactly one of: recognize, recall, apply, construct.",
  "    recognize = spot or describe what a thing is",
  "    recall = define or remember a fact",
  "    apply = predict the output, or use a rule in a new case",
  "    construct = write the code or the procedure",
  "",
  "Quality bar",
  "- Distractors must encode real student misconceptions, not random wrong values.",
  "- One concept per question. No duplicates.",
  "- Assume Python 3 with the standard library only, unless the topic says otherwise.",
  "- Keep each stem under about 200 characters.",
  "- Quote any cell that contains a comma, a double quote, or a line break. Write a literal quote inside a quoted cell as two quotes: \"\".",
  "",
  "Example (copy this shape exactly):",
  "",
  CSV_HEADER,
  CSV_SAMPLE,
  "",
  "Deliver the whole set in one file. Do not wrap it in markdown fences. Do not add a summary.",
].join("\n");
