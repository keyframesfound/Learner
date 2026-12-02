import { NextResponse } from "next/server";
import { viewer } from "@/lib/repo";
import { collectionFor } from "@/lib/economy";

export const dynamic = "force-dynamic";

/** The signed-in student's collection: cards, the first boss, and the totals. */
export async function GET() {
  const v = await viewer();
  if (!v) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  try {
    return NextResponse.json(await collectionFor(v.id));
  } catch {
    return NextResponse.json({ error: "Could not load your cards." }, { status: 500 });
  }
}
