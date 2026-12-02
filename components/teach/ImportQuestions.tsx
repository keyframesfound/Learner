"use client";

import { useActionState, useRef, useState } from "react";
import { importQuestionsAction, type ImportState } from "@/app/teach/questions/actions";
import { AGENT_PROMPT, CSV_HEADER, CSV_SAMPLE } from "@/lib/question-csv";

const START: ImportState = { status: "idle", imported: 0, skipped: 0, problems: [], message: "" };

function copyText(text: string) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const box = document.createElement("textarea");
  box.value = text;
  box.style.position = "fixed";
  box.style.opacity = "0";
  document.body.appendChild(box);
  box.select();
  document.execCommand("copy");
  document.body.removeChild(box);
  return Promise.resolve();
}

export default function ImportQuestions({
  lessonId,
  lessonTitle,
}: {
  lessonId: string;
  lessonTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [state, action, pending] = useActionState(importQuestionsAction, START);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setCsv(text);
    setFileName(file.name);
  };

  const downloadTemplate = () => {
    const blob = new Blob([CSV_HEADER + "\n" + CSV_SAMPLE + "\n"], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "learner-questions-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const onCopy = async () => {
    await copyText(AGENT_PROMPT);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="imp">
      <div className="imp-bar">
        <button
          type="button"
          className={"imp-toggle" + (open ? " on" : "")}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <b>{open ? "−" : "+"}</b> Import questions from CSV
        </button>
        <span className="imp-note">one row per question · headers: {CSV_HEADER.split(",").length} columns</span>
        <span className="imp-spacer" />
        <button type="button" className="imp-mini" onClick={onCopy}>
          {copied ? "Copied ✓" : "Copy agent prompt"}
        </button>
        <button type="button" className="imp-mini" onClick={downloadTemplate}>
          Template
        </button>
      </div>

      {open ? (
        <form action={action} className="imp-panel">
          <input type="hidden" name="lessonId" value={lessonId} />

          <div className="imp-row">
            <input
              ref={fileRef}
              id="imp-file"
              type="file"
              accept=".csv,text/csv,text/plain"
              className="imp-file"
              onChange={(event) => void pick(event.target.files?.[0])}
            />
            <label htmlFor="imp-file" className="imp-pick">
              {fileName ?? "Choose a .csv file"}
            </label>
            <span className="imp-hint">
              or paste below — anything that reads as a sheet works, header row optional
            </span>
          </div>

          <textarea
            className="fld imp-text"
            name="csv"
            value={csv}
            onChange={(event) => {
              setCsv(event.target.value);
              if (fileName) setFileName(null);
            }}
            rows={7}
            spellCheck={false}
            placeholder={CSV_HEADER + "\n" + CSV_SAMPLE}
            aria-label="Question CSV"
          />

          <details className="imp-spec">
            <summary>What each column means</summary>
            <div className="imp-cols">
              <div><b>prompt</b> the question stem</div>
              <div><b>option_a…option_e</b> answers, four or five, filled in order</div>
              <div><b>answer</b> letter of the right option, A–E</div>
              <div><b>why</b> one line on why it is right</div>
              <div><b>code</b> optional snippet, one quoted cell</div>
              <div><b>level</b> recognize · recall · apply · construct</div>
            </div>
          </details>

          <div className="imp-actions">
            <button type="submit" className="b sm solid" disabled={pending || !csv.trim()}>
              {pending ? "Importing…" : `Import into ${lessonTitle}`}
            </button>
            {csv.trim() ? (
              <button
                type="button"
                className="imp-mini"
                onClick={() => {
                  setCsv("");
                  setFileName(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                Clear
              </button>
            ) : null}
          </div>

          {state.status !== "idle" ? (
            <div className={"imp-result " + state.status} role="status">
              <b>{state.message}</b>
              {state.problems.length > 0 ? (
                <ul>
                  {state.problems.slice(0, 12).map((problem, index) => (
                    <li key={index}>
                      <span className="imp-line">row {problem.row}</span> {problem.message}
                    </li>
                  ))}
                  {state.problems.length > 12 ? (
                    <li className="imp-more">…and {state.problems.length - 12} more</li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
