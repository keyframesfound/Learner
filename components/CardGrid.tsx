"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Card from "@/components/Card";
import type { CollectionCard } from "@/lib/economy";

/* docs/GAME-LOOP.md §8: ui copy is english, the card's own name and quip are data */
const ERROR_COPY: Record<string, string> = {
  "already-owned": "You already have this card.",
  "not-enough-shards": "Not enough shards yet.",
  "craft-your-first-boss-first": "Beat your first boss to unlock crafting.",
  "unknown-teacher": "That teacher is no longer in the collection.",
  "not-consented": "You need to opt in before you can craft cards.",
};
const GENERIC_ERROR = "Could not craft that card.";

/* the first owned card is the natural anchor; a student with no cards gets the
   first silhouette so the plate is never blank */
function initialSelection(cards: CollectionCard[]): string | null {
  return cards.find((c) => c.owned)?.id ?? cards[0]?.id ?? null;
}

/* the grid never names a teacher the student has not met — the mask lifts once
   they own the card or hold a shard for it */
function gridLabel(card: CollectionCard): string {
  const name = card.owned || card.balance > 0 ? card.name : "Unknown teacher";
  return card.owned ? `${name}, collected` : `${name}, ${card.balance} of ${card.threshold} shards`;
}

export default function CardGrid({ cards }: { cards: CollectionCard[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(() => initialSelection(cards));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /* a ref, not the state above: two clicks in the same tick both see busy=false
     before React re-renders, and the ref is checked synchronously */
  const inFlight = useRef(false);

  /* the plate follows the tapped card; if a refresh removes that card, the
     list's own first row is the fallback rather than an empty panel */
  const selected = cards.find((c) => c.id === selectedId) ?? cards[0] ?? null;
  const owned = selected?.owned === true;

  /* after a successful craft the refresh flips the card to owned. clearing the
     flight flag only then keeps the button out of reach across the gap between
     the 200 and the re-render — the server is transactional, the ui must not
     offer a second tap in the meantime */
  useEffect(() => {
    if (owned) {
      inFlight.current = false;
      setBusy(false);
    }
  }, [owned]);

  const craft = async () => {
    if (!selected || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);

    let settled = false;
    try {
      const res = await fetch("/learner/api/cards/craft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ teacherId: selected.id }),
      });
      const body = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (res.ok && body?.ok) {
        settled = true;
        router.refresh();
        return;
      }
      setError(ERROR_COPY[body?.error ?? ""] ?? GENERIC_ERROR);
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      if (!settled) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  };

  const pick = (id: string) => {
    if (busy) return;
    setSelectedId(id);
    setError(null);
  };

  return (
    <div className="cc-wrap">
      {selected ? (
        <div className="cc-detail" aria-busy={busy}>
          <Card card={selected} variant="full" onCraft={craft} crafting={busy} />
          {error ? (
            <p className="cc-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      <ul className="cc-grid">
        {cards.map((card) => {
          const on = card.id === selected?.id;
          return (
            <li key={card.id} className={"cc-cell" + (on ? " is-on" : "")}>
              <Card card={card} variant="grid" />
              {/* sibling, not a wrapper: the visual card is not a control, and a
                  button inside a button is invalid. the overlay is the tap
                  target for selection and the keyboard affordance */}
              <button
                type="button"
                className="cc-hit"
                aria-pressed={on}
                aria-label={gridLabel(card)}
                disabled={busy}
                onClick={() => pick(card.id)}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
