"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { portraitSvg } from "@/lib/portrait";
import type { CollectionCard, Flashcard } from "@/lib/economy";
import "./card.css";

const POSES = [1, 2, 3] as const;
const BLOCKS = 14;

/* Han ideographs — a card sentence is Chinese whenever it contains one, and
   only then does the voice need a zh-HK speaker. */
const HAN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Hong_Kong",
});

function wonOn(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : DATE.format(date);
}

/* zh-HK first, then any Chinese voice. English text prefers en-US, then any
   English voice; a browser with no matching voice still speaks at the default,
   so a missing voice is not an error. */
function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  text: string,
): SpeechSynthesisVoice | null {
  if (HAN.test(text)) {
    return (
      voices.find((v) => /^zh[-_]?hk/i.test(v.lang) || /^zh[-_]?hant/i.test(v.lang)) ??
      voices.find((v) => /^zh/i.test(v.lang)) ??
      null
    );
  }
  return (
    voices.find((v) => /^en[-_]?us/i.test(v.lang)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    null
  );
}

type Speech = {
  /** null until the browser has been checked — never assume support at render */
  available: boolean | null;
  speak: (text: string) => void;
  stop: () => void;
};

function useSpeech(): Speech {
  const [available, setAvailable] = useState<boolean | null>(null);

  /* checked after mount: speech synthesis does not exist on the server and
     rendering the controls differently would be a hydration mismatch */
  useEffect(() => {
    setAvailable(
      "speechSynthesis" in window &&
        typeof window.SpeechSynthesisUtterance === "function",
    );
  }, []);

  const stop = useCallback(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    if (!text.trim()) return;

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(synth.getVoices(), text);
    utterance.lang = voice?.lang ?? (HAN.test(text) ? "zh-HK" : "en-US");
    if (voice) utterance.voice = voice;
    utterance.rate = 0.95;
    synth.speak(utterance);
  }, []);

  /* leaving the card (or the page) must not leave a voice talking */
  useEffect(() => stop, [stop]);

  return { available, speak, stop };
}

function Stars({ n, large }: { n: number; large?: boolean }) {
  return (
    <span
      className={"tc-stars" + (large ? " is-lg" : "")}
      role="img"
      aria-label={`Rarity ${n} of 5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= n ? "is-on" : undefined} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

function Segments({ value, max, label }: { value: number; max: number; label: string }) {
  /* one cell per shard when the card is cheap, ten cells for the big ones: a
     3-shard card must not read as fourteen empty boxes */
  const cells = Math.max(1, Math.min(BLOCKS, max));
  const filled = max > 0 ? Math.min(cells, Math.round((value / max) * cells)) : 0;
  return (
    <span className="tc-bar" role="img" aria-label={label}>
      {Array.from({ length: cells }, (_, i) => (
        <i key={i} className={i < filled ? "is-on" : undefined} />
      ))}
    </span>
  );
}

/* one flashcard deck per owned card. The deck is deliberately not autoplaying:
   nothing is spoken until the student presses Speak. */
function Flashcards({ cards, speech }: { cards: readonly Flashcard[]; speech: Speech }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const at = Math.min(index, cards.length - 1);
  const card = cards[at] ?? null;

  const go = (next: number) => {
    if (next < 0 || next >= cards.length) return;
    speech.stop();
    setIndex(next);
    setFlipped(false);
  };

  const flip = () => {
    speech.stop();
    setFlipped((f) => !f);
  };

  if (!card) return null;

  const text = flipped ? card.back : card.front;

  return (
    <section className="tc-flash" aria-label="Flashcards">
      <div className="tc-flash-head">
        <h3>Flashcards</h3>
        <span className="tc-flash-count" aria-live="polite">
          {at + 1} / {cards.length}
        </span>
      </div>

      <div className="tc-flash-face">
        <span className="tc-flash-side">{flipped ? "Back" : "Front"}</span>
        <p className="tc-flash-text" lang={HAN.test(text) ? "zh-HK" : "en-US"}>
          {text}
        </p>
      </div>

      <div className="tc-flash-actions">
        <button
          type="button"
          onClick={() => go(at - 1)}
          disabled={at === 0}
          aria-label="Previous flashcard"
        >
          Prev
        </button>
        <button type="button" onClick={flip} aria-pressed={flipped}>
          {flipped ? "Show front" : "Flip"}
        </button>
        <button
          type="button"
          onClick={() => go(at + 1)}
          disabled={at === cards.length - 1}
          aria-label="Next flashcard"
        >
          Next
        </button>
        <button
          type="button"
          onClick={() => speech.speak(text)}
          disabled={speech.available !== true}
          aria-label={`Speak the ${flipped ? "back" : "front"} of this flashcard`}
        >
          Speak
        </button>
      </div>

      {speech.available === false ? (
        <p className="tc-voice-off" role="status">
          Voice is not available in this browser.
        </p>
      ) : null}
    </section>
  );
}

export default function Card({
  card,
  variant = "grid",
  onCraft,
  crafting = false,
}: {
  card: CollectionCard;
  variant?: "grid" | "full";
  onCraft?: () => void;
  crafting?: boolean;
}) {
  const [poseIndex, setPoseIndex] = useState(0);
  const [tapped, setTapped] = useState(false);
  const titleId = useId();
  const speech = useSpeech();

  const full = variant === "full";
  const multi = full && card.owned && card.star >= 4;
  const poses: readonly (1 | 2 | 3)[] = multi ? POSES : [1];
  const pose = poses[poseIndex] ?? 1;

  const name = card.owned || card.balance > 0 ? card.name : "？？？";
  const won = wonOn(card.firstWonAt);

  const tap = () => {
    setTapped(true);
    if (multi) setPoseIndex((i) => (i + 1) % POSES.length);
  };

  const cls = [
    "v-card",
    full ? "is-full" : "is-grid",
    `is-star-${card.star}`,
    card.owned ? "is-own" : "is-locked",
    tapped ? "is-tapped" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const artInner = (
    <>
      {poses.map((p) => (
        <span
          key={p}
          className={"tc-frame" + (p === pose ? " is-on" : "")}
          dangerouslySetInnerHTML={{ __html: portraitSvg(card.portrait, { pose: p }) }}
        />
      ))}
      {card.owned ? null : <span className="tc-wash" aria-hidden="true" />}
    </>
  );

  const artClass = "tc-art" + (card.owned ? "" : " is-locked");

  const art =
    multi ? (
      <button
        type="button"
        className={artClass + " is-btn"}
        onClick={tap}
        aria-label={`${card.name}, rarity ${card.star} of 5. Change pose`}
      >
        {artInner}
      </button>
    ) : (
      <div className={artClass}>{artInner}</div>
    );

  const quipRow =
    card.owned && card.star >= 3 && card.quip ? (
      <div className="tc-quip-row">
        <p className="tc-quip">{card.quip}</p>
        {speech.available === true ? (
          <button
            type="button"
            className="tc-say"
            onClick={() => speech.speak(card.quip)}
            aria-label="Speak the card's line"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
              <path d="M15.5 8.6a5 5 0 0 1 0 6.8M18 6a8.5 8.5 0 0 1 0 12" />
            </svg>
          </button>
        ) : null}
      </div>
    ) : null;

  const body = full ? (
    <div className="tc-body">
      <div className="tc-head">
        <h2 className="tc-name" id={titleId}>
          {name}
        </h2>
        <Stars n={card.star} large />
      </div>

      {quipRow}

      {card.owned ? (
        <p className="tc-meta">
          <span>
            Wins <b>{card.wins}</b>
          </span>
          <span>
            First won <b>{won ?? "—"}</b>
          </span>
        </p>
      ) : (
        <div className="tc-prog">
          <span className="tc-count">
            {card.balance} / {card.threshold}
          </span>
          <Segments
            value={card.balance}
            max={card.threshold}
            label={`${card.balance} of ${card.threshold} shards`}
          />
        </div>
      )}

      {card.owned ? null : card.craftable && onCraft ? (
        <button
          type="button"
          className="tc-craft"
          onClick={onCraft}
          disabled={crafting}
          aria-busy={crafting}
        >
          {crafting ? "合成中…" : "合成"}
        </button>
      ) : null}

      {card.owned && card.flashcards.length > 0 ? (
        <Flashcards key={card.id} cards={card.flashcards} speech={speech} />
      ) : null}
    </div>
  ) : (
    <div className="tc-body">
      <b className="tc-name">{name}</b>
      <Stars n={card.star} />
      {card.owned ? null : (
        <div className="tc-prog">
          <span className="tc-count">
            {card.balance} / {card.threshold}
          </span>
          <Segments
            value={card.balance}
            max={card.threshold}
            label={`${card.balance} of ${card.threshold} shards`}
          />
        </div>
      )}
    </div>
  );

  const inner = (
    <>
      {art}
      {body}
      {card.owned && card.star === 5 ? <span className="tc-foil" aria-hidden="true" /> : null}
    </>
  );

  const Root = full ? "section" : "div";

  return (
    <Root className={cls} aria-labelledby={full ? titleId : undefined}>
      {card.owned && card.star >= 4 ? (
        <span className="tc-rays" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      ) : null}

      <div className="tc-surface">{inner}</div>

      {card.owned && card.star === 5 ? <span className="tc-ring" aria-hidden="true" /> : null}
    </Root>
  );
}
