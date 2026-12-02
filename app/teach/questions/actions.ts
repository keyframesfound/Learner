"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/lib/db";
import { isStaff, viewer, type Viewer } from "@/lib/repo";
import { importMcqBlocks, lessonById, ownLesson } from "@/lib/teach";
import { parseCsv } from "@/lib/csv";
import { parseQuestionCsv, type RowProblem } from "@/lib/question-csv";

export type ImportState = {
  status: "idle" | "ok" | "error";
  imported: number;
  skipped: number;
  problems: RowProblem[];
  message: string;
};

const MAX_BYTES = 400_000;
const MAX_ROWS = 500;

const clean = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

export async function importQuestionsAction(
  _prev: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const fail = (message: string, problems: RowProblem[] = []): ImportState => ({
    status: "error",
    imported: 0,
    skipped: 0,
    problems,
    message,
  });

  const v = await viewer();
  if (!isStaff(v)) return fail("Sign in as a teacher to import questions.");
  const staff = v as Viewer;

  const lessonId = String(formData.get("lessonId") ?? "");
  if (!lessonId) return fail("Choose a chapter first.");

  const lesson = (await lessonById(lessonId)) as { title?: string } | null;
  if (!lesson) return fail("That chapter no longer exists.");
  if (!(await ownLesson(staff, lessonId))) return fail("That chapter is not yours to edit.");

  const raw = String(formData.get("csv") ?? "");
  if (!raw.trim()) return fail("Paste a CSV or pick a file first.");
  if (raw.length > MAX_BYTES) return fail("That file is too big — split it into smaller imports.");

  const { items, problems } = parseQuestionCsv(parseCsv(raw));
  if (items.length > MAX_ROWS) {
    return fail(`That is ${items.length} questions — import ${MAX_ROWS} or fewer at a time.`, problems);
  }

  const { rows: existingRows } = await pool.query(
    "select payload->>'prompt' as prompt from blocks where lesson_id = $1 and kind = 'mcq'",
    [lessonId],
  );
  const existing = new Set(existingRows.map((row) => clean(String(row.prompt ?? ""))));

  const fresh = items.filter((item) => {
    const key = clean(item.payload.prompt);
    if (existing.has(key)) return false;
    existing.add(key);
    return true;
  });
  const skipped = items.length - fresh.length;

  if (fresh.length === 0) {
    return {
      status: "error",
      imported: 0,
      skipped,
      problems,
      message: problems.length
        ? "Nothing imported — the rows below need a fix."
        : "Every question in that file is already in this chapter.",
    };
  }

  await importMcqBlocks(
    lessonId,
    fresh.map((item) => ({ level: item.level, payload: item.payload })),
  );
  revalidatePath("/teach/questions");
  revalidatePath("/teach/curriculum");

  const parts = [`Imported ${fresh.length} ${fresh.length === 1 ? "question" : "questions"}`];
  if (lesson.title) parts.push(`into ${lesson.title}`);
  if (skipped > 0) parts.push(`${skipped} already there, skipped`);

  return {
    status: "ok",
    imported: fresh.length,
    skipped,
    problems,
    message: parts.join(" ") + ".",
  };
}
