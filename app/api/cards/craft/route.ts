import { NextResponse } from "next/server";
import { viewer } from "@/lib/repo";
import { craftCard } from "@/lib/economy";

export const dynamic = "force-dynamic";

/** Buy one teacher's card with that teacher's shards. */
export async function POST(request: Request) {
  const v = await viewer();
  if (!v) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let teacherId: string | undefined;
  try {
    const body = (await request.json()) as unknown;
    if (body && typeof body === "object" && "teacherId" in body) {
      const raw = (body as { teacherId?: unknown }).teacherId;
      if (typeof raw === "string" && raw.trim()) teacherId = raw.trim();
    }
  } catch {
    /* an unreadable body is the same as a missing teacherId */
  }
  if (!teacherId) {
    return NextResponse.json({ ok: false, error: "teacherId is required" }, { status: 400 });
  }

  try {
    const result = await craftCard(v.id, teacherId);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, card: result.card });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not craft that card." }, { status: 500 });
  }
}
