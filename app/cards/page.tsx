import Link from "next/link";
import { redirect } from "next/navigation";
import CardGrid from "@/components/CardGrid";
import { collectionFor } from "@/lib/economy";
import { viewer } from "@/lib/repo";
import "./cards.css";

export default async function Cards() {
  const v = await viewer();
  if (!v) redirect("/login");

  const data = await collectionFor(v.id);

  return (
    <div className="v-cards">
      <div className="bhead">
        <div>
          <h1>Cards</h1>
          <p>
            {data.totals.shards} shards · {data.totals.owned} of {data.cards.length} collected
          </p>
        </div>
      </div>

      {data.cards.length === 0 ? (
        <div className="blank">
          <b>No teachers to collect yet</b>
          <Link href="/party" className="blank-cta">
            Start a raid
          </Link>
        </div>
      ) : (
        <CardGrid cards={data.cards} />
      )}
    </div>
  );
}
