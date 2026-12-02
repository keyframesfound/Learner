import { enrolledModuleIds, viewer } from "@/lib/repo";
import { createParty, partyForUser } from "@/lib/party";

export const dynamic = "force-dynamic";

/** The signed-in player's most recent party, or null. */
export async function GET() {
  const v = await viewer();
  if (!v) return Response.json({ error: "signed out" }, { status: 401 });

  try {
    const party = await partyForUser(v.id);
    return Response.json({ party });
  } catch {
    return Response.json({ error: "Could not load your party." }, { status: 500 });
  }
}

/** Create a party and get its code back. */
export async function POST(request: Request) {
  const v = await viewer();
  if (!v) return Response.json({ error: "signed out" }, { status: 401 });

  let moduleId: string | undefined;
  let teacherId: string | undefined;
  try {
    const body = (await request.json()) as unknown;
    if (body && typeof body === "object") {
      const pick = (key: string) => {
        const raw = (body as Record<string, unknown>)[key];
        return typeof raw === "string" && raw.trim() ? raw.trim() : undefined;
      };
      moduleId = pick("moduleId");
      teacherId = pick("teacherId");
    }
  } catch {
    /* an empty body is fine: the default module is used */
  }

  /* a raid is only offered for a curriculum the student is enrolled in */
  const allowed = await enrolledModuleIds(v.id);
  if (allowed.length > 0 && moduleId && !allowed.includes(moduleId)) {
    return Response.json({ error: "That curriculum is not one of your classes." }, { status: 403 });
  }

  try {
    const result = await createParty(v.id, moduleId, teacherId);
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
    return Response.json(result.view, { status: 201 });
  } catch {
    return Response.json({ error: "Could not create a party." }, { status: 500 });
  }
}
