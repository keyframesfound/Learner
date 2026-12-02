import { notFound } from "next/navigation";
import ItemPlayer from "@/components/ItemPlayer";
import { getLesson, isStaff, viewer } from "@/lib/repo";

export const dynamic = "force-dynamic";

/* The optional key-word review for one chapter: the same words the notes bold,
   as an english word → chinese meaning mcq. It is not part of the drill, so it
   never counts toward the chapter's completion. */
export default async function WordsPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson: slug } = await params;
  const v = await viewer();
  const data = await getLesson(slug, { allowHidden: isStaff(v) });
  if (!data || data.vocab.length === 0) notFound();

  return (
    <ItemPlayer
      items={data.vocab}
      lessonId={data.lesson.id}
      moduleId={data.lesson.module_id}
      lessonTitle={data.lesson.title}
      variant="vocab"
      backHref={`/drill/${slug}`}
      backLabel="Back to the chapter"
    />
  );
}
