"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CHIBI_HEROES as HEROES } from "@/lib/chibi";
import { ROBOT_SVG } from "@/lib/sprites";
import { portraitSvg } from "@/lib/portrait";
import type { PartyView } from "@/lib/party";
import "@/app/party/boss.css";

const API = "/learner/api/party";
const LIVES = 4;
const PIPS = 10;
const PIP_HP = 10;
const BOSS_HP = PIPS * PIP_HP;
const ROUND_MS = 30_000;
const REVEAL_MS = 1800;

type Reveal = {
  round: number;
  q: string;
  a: string[];
  c: number;
  choice: number | null;
};

type Sticker = { id: number; text: string; side: "boss" | "party"; at: number };
type Hero = (typeof HEROES)[number];

function display(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

function heroAt(i: number): Hero {
  return HEROES[i % HEROES.length] ?? HEROES[0]!;
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

export default function BossBattle({ code }: { code: string }) {
  const [view, setView] = useState<PartyView | null>(null);
  const [fatal, setFatal] = useState<"signed-out" | "missing" | "denied" | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [skew, setSkew] = useState(0);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [revealLost, setRevealLost] = useState<string[]>([]);
  const [revealUntil, setRevealUntil] = useState(0);
  const [hits, setHits] = useState<Record<number, number>>({});
  const [bossHit, setBossHit] = useState(0);
  const [lastHit, setLastHit] = useState(0);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [pending, setPending] = useState<number | null>(null);

  const before = useRef<PartyView | null>(null);
  const lastReveal = useRef(0);
  const seq = useRef(0);

  const pushSticker = useCallback((text: string, side: Sticker["side"]) => {
    const at = Date.now();
    const id = seq.current++;
    setStickers((list) => [...list.filter((s) => at - s.at < 1100), { id, text, side, at }]);
  }, []);

  /**
   * Read the strike off two consecutive views: the boss loses a pip for every
   * correct answer the party banked, and every player whose lives fell took a hit.
   */
  const applyDelta = useCallback(
    (previous: PartyView, next: PartyView) => {
      const lost: string[] = [];
      if (previous.status === "lobby" || next.status === "lobby") return lost;

      const hurt: number[] = [];
      next.players.forEach((player, i) => {
        const old = previous.players[i];
        if (old && player.lives < old.lives) {
          hurt.push(i);
          lost.push(player.name);
        }
      });
      if (hurt.length > 0) {
        setHits((h) => {
          const copy = { ...h };
          for (const i of hurt) copy[i] = (copy[i] ?? 0) + 1;
          return copy;
        });
        setLastHit(Date.now());
        pushSticker("-1 life", "party");
      }

      const oldScore = previous.players.reduce((n, p) => n + p.score, 0);
      const newScore = next.players.reduce((n, p) => n + p.score, 0);
      if (newScore > oldScore) {
        setBossHit((s) => s + 1);
        pushSticker(`-${(newScore - oldScore) * PIP_HP}`, "boss");
      }
      return lost;
    },
    [pushSticker],
  );

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`${API}/${code}`, { cache: "no-store" });
      if (r.status === 401) { setFatal("signed-out"); return; }
      if (r.status === 404) { setFatal("missing"); return; }
      if (r.status === 403) { setFatal("denied"); return; }
      if (!r.ok) return;
      const next = (await r.json()) as PartyView;

      setSkew(Date.parse(next.serverTime) - Date.now());
      setError("");
      setView(next);

      const previous = before.current;
      if (!previous) {
        /* a reload mid-raid should not replay an old answer */
        lastReveal.current = next.previous?.round ?? 0;
      } else {
        const lost = applyDelta(previous, next);
        if (next.previous && next.previous.round > lastReveal.current) {
          lastReveal.current = next.previous.round;
          setReveal(next.previous);
          setRevealLost(lost);
          setRevealUntil(Date.now() + REVEAL_MS);
        }
      }
      before.current = next;
    } catch {
      /* a dropped poll: keep the last known state and try again in a second */
    }
  }, [code, applyDelta]);

  /* the poll is the only source of truth; no local game simulation */
  useEffect(() => {
    void poll();
    const id = setInterval(() => { void poll(); }, 1000);
    return () => clearInterval(id);
  }, [poll]);

  /* smooth countdown, driven by serverTime + roundEndsAt */
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const answer = useCallback(
    async (choice: number) => {
      if (!view || pending !== null) return;
      if (view.status !== "live" || !view.you.alive || view.you.answered) return;
      setPending(choice);
      setError("");
      try {
        const r = await fetch(`${API}/${view.code}/answer`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ choice, round: view.round }),
        });
        if (r.status === 401) { setFatal("signed-out"); return; }
        const data = (await r.json().catch(() => null)) as PartyView | { error?: string } | null;
        if (!r.ok || !data || !("code" in data)) {
          setError((data && "error" in data && data.error) || "Could not send that answer.");
          void poll();
          return;
        }
        const lost = applyDelta(view, data);
        if (data.previous && data.previous.round > lastReveal.current) {
          lastReveal.current = data.previous.round;
          setReveal(data.previous);
          setRevealLost(lost);
          setRevealUntil(Date.now() + REVEAL_MS);
        }
        before.current = data;
        setView(data);
      } catch {
        setError("Could not send that answer.");
        void poll();
      } finally {
        setPending(null);
      }
    },
    [view, pending, poll, applyDelta],
  );

  if (fatal) {
    const copy =
      fatal === "signed-out"
        ? { title: "You are signed out", body: "Sign in with your school Google account and rejoin the party." }
        : fatal === "denied"
          ? { title: "You are not in this party", body: "This code belongs to a raid you have not joined." }
          : { title: "That code does not exist", body: "Check the six characters the host read out." };
    return (
      <div className="v-boss">
        <div className="vb-top">
          <Link href="/party" className="vb-x" aria-label="Back to parties">✕</Link>
          <span>Boss battle</span>
        </div>
        <div className="vb-note">
          <b>{copy.title}</b>
          <p>{copy.body}</p>
          <Link href={fatal === "signed-out" ? "/login" : "/party"} className="vb-cta">
            {fatal === "signed-out" ? "Sign in" : "Back to parties"}
          </Link>
        </div>
      </div>
    );
  }

  if (!view) {
    return (
      <div className="v-boss">
        <div className="vb-top">
          <Link href="/party" className="vb-x" aria-label="Back to parties">✕</Link>
          <span>Boss battle · {display(code)}</span>
        </div>
        <div className="vb-note">
          <b>Loading the raid…</b>
          <p>Joining party {display(code)}.</p>
        </div>
      </div>
    );
  }

  if (view.status === "lobby") {
    return (
      <div className="v-boss">
        <div className="vb-top">
          <Link href="/party" className="vb-x" aria-label="Back to parties">✕</Link>
          <span>Boss battle · lobby</span>
        </div>
        <div className="vb-note">
          <b>The host has not started yet</b>
          <p>
            Party {display(view.code)} · {view.players.length} of 5 in. Keep this screen open — the raid
            begins on the host&apos;s word.
          </p>
        </div>
        <div className="vb-seats">
          {view.players.map((p, i) => (
            <div key={`${p.name}-${i}`} className={"vb-seat" + (p.you ? " is-you" : "")}>
              <span className="vb-av">{p.you ? "YOU" : p.name.trim().slice(0, 2).toUpperCase()}</span>
              <div>
                <b>{p.name}</b>
                <i>{p.you ? "You" : "Ready"}</i>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const seats = view.players.length;
  const meIndex = Math.max(0, view.players.findIndex((p) => p.you));
  const hero = heroAt(meIndex);
  const me = view.you;
  const up = view.players.filter((p) => p.alive).length;
  const survivors = up;
  const done = view.status === "done";

  const totalCorrect = view.players.reduce((n, p) => n + p.score, 0);
  const bossHp = Math.max(0, BOSS_HP - totalCorrect * PIP_HP);
  const bossPips = Math.ceil(bossHp / PIP_HP);

  const serverNow = now + skew;
  const endsAt = view.roundEndsAt ? Date.parse(view.roundEndsAt) : 0;
  const live = view.status === "live" && endsAt > 0;
  const left = live ? Math.max(0, endsAt - serverNow) : 0;
  const frac = live ? Math.min(1, left / ROUND_MS) : 0;
  const clock = `0:${String(Math.ceil(left / 1000)).padStart(2, "0")}`;

  const settled = !done && reveal && now < revealUntil ? reveal : null;
  const options = settled ? settled.a : view.question?.a ?? [];
  const chosen = settled ? settled.choice : pending ?? me.choice;
  const promptMarkup = settled ? settled.q : view.question?.q ?? "";
  const canTap =
    !settled && !done && me.alive && !me.answered && pending === null && !!view.question;

  const title = survivors === 0 ? "Party down" : bossHp === 0 ? "Boss cleared" : "Raid over";
  const bossStar = view.boss?.star ?? 1;
  /* a boss may carry a hand-drawn sprite; the generated portrait is the fallback */
  const bossPortrait = view.boss?.portrait as { sprite?: unknown } | undefined;
  const bossSprite =
    bossPortrait && typeof bossPortrait.sprite === "string" ? bossPortrait.sprite : null;
  const track = view.payout?.unlock ?? null;
  const trackPct = track ? Math.min(100, Math.round((track.have / track.need) * 100)) : 0;

  return (
    <div className="v-boss">
      <header className="vb-hud">
        <Link href="/party" className="vb-exit" aria-label="Leave the raid">✕</Link>
        <div className="vb-chip">
          <i>Round</i>
          <b>{view.round}<s>/{view.total}</s></b>
        </div>
        <div className="vb-chip">
          <i>Correct</i>
          <b>{me.score}</b>
        </div>
        <div className="vb-chip vb-chip-wide">
          <i>Standing</i>
          <b>{up}<s>/{seats}</s></b>
        </div>
        <div className={"vb-clock" + (live && left <= 10000 ? " is-low" : "")}>
          <span className="vb-clock-track"><i style={{ width: (frac * 100) + "%" }} /></span>
          <b>{clock}</b>
        </div>
      </header>

      <section className={"vb-stage" + (now - lastHit < 400 ? " vb-shake" : "")}>
        <span className="vb-sun" aria-hidden="true" />
        <svg className="vb-scene" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <g className="vb-hills">
            <path d="M-30 214 V172 Q70 148 150 168 T270 162 T430 166 V214 Z" />
            <path d="M-30 214 V192 Q90 176 180 188 T310 184 T430 186 V214 Z" />
          </g>
        </svg>
        <span className="vb-halftone" aria-hidden="true" />

        <div className="vb-arena">
          <div className="vb-plate">
              <div className="vb-plate-top">
                <span className="vb-boss-name">{view.boss?.name ?? "Segfault"}</span>
                <span className="vb-stars" aria-label={"rarity " + bossStar + " of 5"}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <i key={i} className={i < bossStar ? "is-on" : undefined}>★</i>
                  ))}
                </span>
              </div>
              <div className="vb-hp">
                {Array.from({ length: PIPS }, (_, i) => (
                  <i key={i} className={"vb-pip" + (i >= bossPips ? " is-gone" : "")} />
                ))}
              </div>
              <div className="vb-plate-foot">
                <span>HP {bossHp}</span>
                <span>{bossPips} / {PIPS}</span>
              </div>
          </div>

          <div className="vb-ground" aria-hidden="true" />
          <span className="vb-vs" aria-hidden="true">VS</span>

          <div className="vb-boss-side">
            <div className="vb-boss-art">
              <span className="vb-shadow" aria-hidden="true" />
              {bossSprite ? (
                <img
                  key={bossHit}
                  className={"vb-art vb-boss-img" + (bossHit > 0 ? " vb-hurt" : "")}
                  src={"/learner" + bossSprite}
                  alt=""
                  draggable={false}
                />
              ) : (
                <div
                  key={bossHit}
                  className={"vb-art" + (bossHit > 0 ? " vb-hurt" : "")}
                  dangerouslySetInnerHTML={{
                    __html: view.boss ? portraitSvg(view.boss.portrait, { pose: 1 }) : ROBOT_SVG,
                  }}
                />
              )}
            </div>
          </div>

          <div className="vb-lane">
            {view.players.map((p, i) => {
              const heroI = heroAt(i);
              const hit = hits[i] ?? 0;
              return (
                <div
                  key={p.name + "-" + i}
                  className={
                    "vb-slot" +
                    (p.alive ? "" : " is-down") +
                    (p.you && p.alive ? " is-you" : "")
                  }
                >
                  <span className="vb-slot-tag">
                    {p.you ? "YOU" : firstName(p.name)}
                  </span>
                  <span className="vb-hearts">
                    {Array.from({ length: LIVES }, (_, k) => (
                      <i key={k} className={k >= p.lives ? "is-off" : undefined} />
                    ))}
                  </span>
                  <div className="vb-hero">
                    <span className="vb-shadow" aria-hidden="true" />
                    <div
                      key={i + "-" + hit}
                      className={"vb-art" + (hit > 0 ? " vb-hurt" : "")}
                      dangerouslySetInnerHTML={{ __html: heroI.svg }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {stickers
            .filter((s) => now - s.at < 1100)
            .map((s) => (
              <span
                key={s.id}
                className={"vb-sticker " + (s.side === "boss" ? "vb-sticker-boss" : "vb-sticker-party")}
              >
                {s.text}
              </span>
            ))}

          {now - lastHit < 350 && <div key={lastHit} className="vb-flash" />}
        </div>
      </section>

      <section className="vb-play">
        <div className="vb-ask">
          <div className="vb-ask-meta">
            {settled ? (
              settled.choice === null ? (
                <span>Round {settled.round} settled</span>
              ) : settled.choice === settled.c ? (
                <b className="vb-t">Correct</b>
              ) : (
                <b className="vb-miss">Not quite</b>
              )
            ) : !me.alive ? (
              <span>Spectating · {up} of {seats} still up</span>
            ) : (
              <span>
                <b>Round {view.round} of {view.total}</b> · you are {hero.name}
              </span>
            )}
            <span className="vb-ask-move">{hero.move}</span>
          </div>

          {promptMarkup ? (
            <p className="vb-prompt" dangerouslySetInnerHTML={{ __html: promptMarkup }} />
          ) : (
            <p className="vb-say">{done ? "The raid is over." : "Preparing the next question…"}</p>
          )}

          {settled && (
            <p className="vb-result">
              Answer: <b dangerouslySetInnerHTML={{ __html: settled.a[settled.c] ?? "" }} />
              {revealLost.length > 0 ? " · " + revealLost.join(", ") + " lost a life" : ""}
            </p>
          )}
        </div>

        {done ? null : me.alive ? (
          options.length > 0 ? (
            <div className={"vb-answers" + (settled ? " is-waiting" : "")}>
              {options.map((text, i) => {
                let cls = "vb-answer";
                if (settled) {
                  if (i === settled.c) cls += " is-right";
                  else if (i === settled.choice) cls += " is-wrong";
                } else if (chosen === i) {
                  cls += " is-picked";
                }
                return (
                  <button
                    key={i}
                    type="button"
                    className={cls}
                    disabled={!canTap}
                    onClick={() => { void answer(i); }}
                  >
                    <span className="vb-letter">{"ABCD".charAt(i)}</span>
                    <span className="vb-txt" dangerouslySetInnerHTML={{ __html: text }} />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="vb-spectate">
              <b>Waiting…</b>
              <span>The next question is on its way.</span>
            </div>
          )
        ) : (
          <div className="vb-spectate">
            <b>You are out</b>
            <span>The party fights on without you · {up} of {seats} still up</span>
          </div>
        )}

        {error && <div className="vb-hint is-err">{error}</div>}

        <div className="vb-hint">
          {done
            ? "Party over · back to the lobby for another run"
            : !me.alive
              ? "The party is still fighting · you are watching"
              : settled
                ? "Settling the round…"
                : me.answered
                  ? "Locked in · waiting for the party"
                  : "Tap an answer · 30 seconds a round"}
        </div>
      </section>

      {done && (
        <div className="vb-over">
          <div className={"vb-over-card" + (survivors === 0 ? " is-down" : "")}>
            <span className="vb-over-tag">
              {survivors === 0 ? "Defeat" : bossHp === 0 ? "Raid clear" : "Out of rounds"}
            </span>
            <h2>{title}</h2>
            <p className="vb-over-sub">
              {view.boss?.name ?? "The boss"} · round {view.round} of {view.total}
            </p>

            <div className="vb-stat-grid">
              <div><i>Standing</i><b>{survivors}/{seats}</b></div>
              <div><i>Correct</i><b>{totalCorrect}</b></div>
              <div><i>Shards</i><b>+{view.payout?.shards ?? 0}</b></div>
              <div><i>Banked</i><b>{view.payout?.balance ?? 0}</b></div>
            </div>

            {track ? (
              <div className="vb-track">
                <div className="vb-track-top">
                  <span>Boss track · {track.boss}</span>
                  <b>{track.have}/{track.need}</b>
                </div>
                <div className="vb-track-bar" role="img" aria-label={track.have + " of " + track.need + " boss shards"}>
                  <i style={{ width: trackPct + "%" }} />
                </div>
                <span className="vb-track-note">
                  {track.owned
                    ? "Already in your collection"
                    : track.have >= track.need
                      ? "Ready to synthesise in Cards"
                      : "Win raids to unlock this card"}
                </span>
              </div>
            ) : null}

            <div className="vb-actions">
              {view.payout && view.payout.balance > 0 ? (
                <Link href="/cards" className="vb-btn solid">Open cards</Link>
              ) : null}
              <Link href="/party" className="vb-btn">Back to the lobby</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
