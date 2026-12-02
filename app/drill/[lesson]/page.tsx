import { notFound } from "next/navigation";
import ItemPlayer from "@/components/ItemPlayer";
import { getLesson, getPath, isStaff, viewer } from "@/lib/repo";

/* the chapter's visibility is read per request: a hidden chapter must 404 the
   moment a teacher flips the switch, not when the next deploy happens */
export const dynamic = "force-dynamic";

export default async function ItemPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson: slug } = await params;
  const v = await viewer();
  const data = await getLesson(slug, { allowHidden: isStaff(v) });
  if (!data) notFound();

  const { lesson, items, notes, vocab } = data;

  let nextSlug: string | undefined;
  let nextTitle: string | undefined;
  let lessonNumber: number | undefined;
  if (v) {
    const path = await getPath(v.id, lesson.module_id);
    const idx = path.lessons.findIndex((l) => l.slug === lesson.slug);
    if (idx >= 0) lessonNumber = idx + 1;
    const next = idx >= 0 ? path.lessons[idx + 1] : undefined;
    if (next) {
      nextSlug = next.slug;
      nextTitle = next.title;
    }
  }

  return (
    <ItemPlayer
      items={items}
      lessonId={lesson.id}
      moduleId={lesson.module_id}
      lessonTitle={lesson.title}
      nextSlug={nextSlug}
      nextTitle={nextTitle}
      lessonNumber={lessonNumber}
      notes={notes}
      wordsHref={vocab.length ? `/drill/${lesson.slug}/words` : undefined}
      wordsCount={vocab.length}
    />
  );
}
