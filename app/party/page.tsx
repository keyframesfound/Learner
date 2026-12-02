import PartyGate from "@/components/PartyGate";
import { raidSources, viewer } from "@/lib/repo";
import "./party.css";

export const dynamic = "force-dynamic";

export default async function PartyPage() {
  const v = await viewer();
  const sources = v ? await raidSources(v.id) : [];
  return <PartyGate sources={sources} />;
}
