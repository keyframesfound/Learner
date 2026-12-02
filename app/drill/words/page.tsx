import Link from "next/link";
import { getWordIndex } from "@/lib/repo";
import "../path.css";
import "./words.css";

/* Every chapter's key words in one list. Unlocked or not: the drill is where a
   student proves the chapter, the vocabulary is what they need to read it. */
export const dynamic = "force-dynamic";

export default async function WordsIndex() {
  const all = await getWordIndex();

  const groups: { module: string; chapters: typeof all }[] = [];
  for (const row of all) {
    const g = groups.find((x) => x.module === row.module);
    if (g) g.chapters.push(row);
    else groups.push({ module: row.module, chapters: [row] });
  }
  const total = all.reduce((n, r) => n + r.words, 0);

  return (
    <div className="v-path v-words-page">
      <div className="hd">
        <Link href="/drill" className="mod">← Drills</Link>
        <span className="mod dim">English → 中文</span>
        <span />
      </div>

      {all.length === 0 ? (
        <div style={{ padding: "18px" }}>
          <div className="empty">
            <b>No key words yet</b>
            <p>A teacher can add them to a chapter.</p>
          </div>
        </div>
      ) : (
        <>
          <p className="wint">
            <b>{total} key words</b> across {all.length} chapters. Pick any chapter and
            review the words it uses — this never affects your drill progress.
          </p>

          <div className="rows">
            {groups.map((g) => (
              <section key={g.module} className="wgroup">
                <h2 className="wgroup-h">{g.module}</h2>
                {g.chapters.map((c) => (
                  <Link key={c.slug} href={`/drill/${c.slug}/words`} className="row">
                    <span className="no">{c.words}</span>
                    <span className="txt">
                      <b>{c.title}</b>
                      <span>{c.words} words · optional</span>
                    </span>
                    <span className="end" aria-hidden="true">→</span>
                  </Link>
                ))}
              </section>
            ))}
          </div>
        </>
      )}
      <div style={{ height: 28 }} />
    </div>
  );
}
