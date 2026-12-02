/**
 * Parametric teacher portrait.
 *
 * `BOSS_SVG` in lib/sprites.ts is one hand-drawn caricature. This module turns
 * that drawing language into a function of a JSON spec, so adding a teacher is
 * one row instead of one commission.
 *
 * The returned markup is injected with `dangerouslySetInnerHTML` and the spec
 * lives in a jsonb column, so it is untrusted by construction: every slot is
 * whitelisted below, an unknown key is ignored, an unknown value falls back to
 * its slot default, and no caller string is ever interpolated into the SVG
 * (the one free-text argument, `title`, is escaped).
 *
 * Contract: `viewBox="0 0 180 176"` — the same frame as `BOSS_SVG`, so the two
 * are interchangeable on a card. Flat fills, 3px ink strokes, round joins, no
 * filter and no gradient.
 *
 * The eyes are wrapped in `<g class="pt-eyes">` so a card stylesheet can blink
 * them without a timer.
 */

export type PortraitSpec = {
  hair?: "fringe-heavy" | "short" | "bun" | "side-part" | "buzz" | "bob";
  glasses?: "none" | "octagon-gold" | "rect-ink" | "round-thin";
  tie?: "none" | "charcoal" | "maroon" | "stripe";
  extra?: "none" | "lanyard" | "badge" | "scarf";
  skin?: 1 | 2 | 3;
  pose?: 1 | 2 | 3;
};

const INK = "#111";
const HAIR_SHADE = "#3A3A3A";
const MOUTH = "#8A3B36";
const LIME = "#D4FF3F";
const GOLD_FRAME = "#8A7240";
const SCARF = "#C4271B";

/* three flat fills, each legible against --paper (#F2EFE6) */
const SKIN: Record<1 | 2 | 3, string> = {
  1: "#F3D2B3",
  2: "#DDA87C",
  3: "#A9714B",
};

const HAIRS = ["fringe-heavy", "short", "bun", "side-part", "buzz", "bob"] as const;
const GLASSES = ["none", "octagon-gold", "rect-ink", "round-thin"] as const;
const TIES = ["none", "charcoal", "maroon", "stripe"] as const;
const EXTRAS = ["none", "lanyard", "badge", "scarf"] as const;

type Hair = (typeof HAIRS)[number];
type Glasses = (typeof GLASSES)[number];
type Tie = (typeof TIES)[number];
type Extra = (typeof EXTRAS)[number];
type Skin = 1 | 2 | 3;
type Pose = 1 | 2 | 3;

/** Whitelist one string slot. Unknown keys never reach this, unknown values fall back. */
function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof value !== "string") return fallback;
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** jsonb may hand back either a number or a numeric string; both are whitelisted. */
function pickSkin(value: unknown): Skin {
  return value === 2 || value === "2" ? 2 : value === 3 || value === "3" ? 3 : 1;
}

function pickPose(value: unknown): Pose {
  return value === 2 || value === "2" ? 2 : value === 3 || value === "3" ? 3 : 1;
}

function esc(value: string): string {
  let out = "";
  for (const ch of value) {
    out +=
      ch === "&" ? "&amp;"
      : ch === "<" ? "&lt;"
      : ch === ">" ? "&gt;"
      : ch === '"' ? "&quot;"
      : ch === "'" ? "&#39;"
      : ch;
  }
  return out;
}

/**
 * Hair is two layers because it has to sit on both sides of the face:
 * `back` is drawn behind the head (buns, bob panels), `front` is the hairline
 * laid over the forehead. Every top edge follows BOSS_SVG's cap curve
 * (`M37 68C32 30 58 12 90 12s58 18 53 56`) so all six sit on the same skull.
 */
const HAIR: Record<Hair, { back: string; front: string }> = {
  "fringe-heavy": {
    back: `<path d="M28 80C16 28 50 6 90 6s74 22 62 74l-10 2V60H38v22z" fill="${INK}"/>`,
    front:
      `<path d="M37 68C32 30 58 12 90 12s58 18 53 56l-7-9-5 5-6-8-6 6-7-8-6 6-7-7-6 6-6-7-7 7-6-6-6 8-6-6-5 6z" fill="${INK}"/>` +
      `<path d="M60 24q8 12 4 26M80 18q6 14 2 30M102 19q-2 14 0 28M122 26q-6 12-2 24" stroke="${HAIR_SHADE}" stroke-width="2" fill="none"/>` +
      `<path d="M87 13c-4-14 4-20 10-18M95 13c4-10 12-10 15-6" fill="none" stroke-width="2.5"/>`,
  },
  short: {
    back: "",
    front:
      `<path d="M37 68C32 30 58 12 90 12s58 18 53 56l-9-5-7 5-8-6-7 6-8-6-7 6-7-6-8 6-6-5-6 5z" fill="${INK}"/>` +
      `<path d="M56 34q10 8 8 20M104 30q-4 12 0 22" stroke="${HAIR_SHADE}" stroke-width="2" fill="none"/>`,
  },
  bun: {
    back: `<circle cx="91" cy="16" r="11" fill="${INK}"/><rect x="83" y="21" width="16" height="7" rx="3" fill="${INK}"/>`,
    front:
      `<path d="M37 66C33 34 58 14 90 14s57 20 53 52l-8-6-7 5-8-7-7 6-8-6-7 6-7-6-7 6-6-5-5 6z" fill="${INK}"/>`,
  },
  "side-part": {
    back: "",
    front:
      `<path d="M37 68C32 30 58 12 90 12s58 18 53 56L118 50C116 48 108 50 96 52C82 54 72 58 64 62C58 65 54 66 52 68Z" fill="${INK}"/>` +
      `<path d="M106 22c-2 12-4 20-8 26" stroke="${HAIR_SHADE}" stroke-width="2" fill="none"/>`,
  },
  buzz: {
    back: "",
    front:
      `<path d="M37 68C32 30 58 12 90 12s58 18 53 56l-9-4c-4-12-23-20-47-20s-43 8-47 20z" fill="${INK}"/>` +
      `<path d="M66 34l-4 8M90 28v10M114 34l4 8" stroke="${HAIR_SHADE}" stroke-width="2" fill="none"/>`,
  },
  bob: {
    back: `<path d="M32 62C30 30 56 8 90 8s60 22 58 54v30c0 8-6 12-13 10-6-2-8-8-8-14V62H53v28c0 6-2 12-8 14-7 2-13-2-13-10z" fill="${INK}"/>`,
    front:
      `<path d="M37 68C32 30 58 12 90 12s58 18 53 56l-9 5-8-7-8 8-8-8-9 7-8-8-8 8-6-6z" fill="${INK}"/>`,
  },
};

function glassesLayer(kind: Glasses): string {
  if (kind === "octagon-gold") {
    return (
      `<g stroke="${GOLD_FRAME}" stroke-width="2.5" fill="#fff" fill-opacity=".2">` +
      `<path d="M61 62h18l6 6v12l-6 6H61l-6-6V68z"/>` +
      `<path d="M101 62h18l6 6v12l-6 6h-18l-6-6V68z"/>` +
      `<path d="M85 70q5-4 10 0M55 68l-15-2M125 68l15-2" fill="none"/>` +
      `</g>`
    );
  }
  if (kind === "rect-ink") {
    return (
      `<g stroke="${INK}" stroke-width="2.5" fill="#fff" fill-opacity=".16">` +
      `<rect x="56" y="64" width="28" height="21" rx="4"/>` +
      `<rect x="96" y="64" width="28" height="21" rx="4"/>` +
      `<path d="M84 71q6-3 12 0M56 69l-14-1M124 69l14-1" fill="none"/>` +
      `</g>`
    );
  }
  if (kind === "round-thin") {
    return (
      `<g stroke="${INK}" stroke-width="2.2" fill="#fff" fill-opacity=".14">` +
      `<circle cx="70" cy="75" r="11"/><circle cx="110" cy="75" r="11"/>` +
      `<path d="M81 74q9-4 18 0M59 73l-15-1M121 73l15-1" fill="none"/>` +
      `</g>`
    );
  }
  return "";
}

function tieLayer(kind: Tie): string {
  if (kind === "none") return "";
  const fill = kind === "maroon" ? "#7A2E2E" : "#3D3D3D";
  const knot = `<path d="M85 122h10l-2 8h-6z" fill="${fill}"/>`;
  const blade = `<path d="M86 130h8l3 44h-14z" fill="${fill}"/>`;
  if (kind !== "stripe") return knot + blade;
  const stripes =
    `<path d="M88 137l4 4M86 147l5 5M85 158l6 5M84 168l7 5" stroke="#EFEAD8" stroke-width="2.5" fill="none"/>`;
  return knot + blade + stripes;
}

function extraLayer(kind: Extra): string {
  if (kind === "lanyard") {
    return (
      `<path d="M74 112L108 138M116 112l4 26" fill="none" stroke-width="3"/>` +
      `<rect x="106" y="138" width="36" height="24" rx="3" fill="#fff"/>` +
      `<path d="M106 144h36" stroke-width="2"/>` +
      `<path d="M112 152h22M112 158h12" stroke-width="2"/>`
    );
  }
  if (kind === "badge") {
    return (
      `<rect x="104" y="136" width="36" height="26" rx="3" fill="#fff"/>` +
      `<path d="M104 142h36" stroke-width="2.5"/>` +
      `<path d="M110 150h24M110 156h14" stroke-width="2"/>`
    );
  }
  if (kind === "scarf") {
    return (
      `<path d="M60 108c18 10 42 10 60 0l-4 12c-16 10-36 10-52 0z" fill="${SCARF}"/>` +
      `<path d="M98 120l10 30-12 4-6-30z" fill="${SCARF}"/>`
    );
  }
  return "";
}

function mouthLayer(kind: "smile" | "grin" | "open"): string {
  if (kind === "grin") {
    return (
      `<path d="M71 98q19 17 38 0q-19 3-38 0z" fill="${MOUTH}"/>` +
      `<path d="M74 99.2q16 3 32 0l-2 4.5q-14 3-28 0z" fill="#fff" stroke="none"/>`
    );
  }
  if (kind === "open") {
    return `<ellipse cx="90" cy="101" rx="7.5" ry="5.5" fill="${MOUTH}"/>`;
  }
  return `<path d="M74 99q16 10 32 0" fill="none" stroke-width="2.5"/>`;
}

/**
 * A pose moves exactly three things: the head tilt, the mouth, and the right
 * arm/hand. The left arm is fixed, so the three frames are comparable.
 */
const POSES: Record<Pose, { tilt: number; mouth: "smile" | "grin" | "open"; arm: number }> = {
  1: { tilt: 0, mouth: "smile", arm: 0 },
  2: { tilt: -3.5, mouth: "grin", arm: -30 },
  3: { tilt: 3.5, mouth: "open", arm: -58 },
};

export function portraitSvg(
  input: Record<string, unknown>,
  opts: { pose?: 1 | 2 | 3; title?: string } = {},
): string {
  const hair = pick(input.hair, HAIRS, "fringe-heavy");
  const glasses = pick(input.glasses, GLASSES, "none");
  const tie = pick(input.tie, TIES, "charcoal");
  const extra = pick(input.extra, EXTRAS, "none");
  const skin = SKIN[pickSkin(input.skin)];
  const pose = pickPose(opts.pose ?? input.pose);
  const p = POSES[pose];

  /* the raised arm swings in toward the chest: 48px from the shoulder pivot */
  const rad = (p.arm * Math.PI) / 180;
  const handX = (155 + 48 * Math.sin(rad)).toFixed(1);
  const handY = (122 + 48 * Math.cos(rad)).toFixed(1);
  const raised = p.arm !== 0;

  const title = typeof opts.title === "string" && opts.title.trim() ? opts.title.trim() : "";
  const a11y = title
    ? ` role="img" aria-label="${esc(title)}"`
    : ` aria-hidden="true" focusable="false"`;

  /* arms that hang at the side sit behind the shirt; a raised one has to sit in
     front of it or the chest would swallow it */
  const rightArm = raised
    ? `<rect x="142" y="120" width="26" height="50" rx="13" fill="#fff" transform="rotate(${p.arm} 155 122)"/>`
    : `<rect x="142" y="120" width="26" height="50" rx="13" fill="#fff"/>`;

  return `<svg viewBox="0 0 180 176"${a11y}>${title ? `<title>${esc(title)}</title>` : ""}<g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
${raised ? "" : rightArm}
<rect x="12" y="120" width="26" height="50" rx="13" fill="#fff"/>
<rect x="78" y="98" width="24" height="20" fill="${skin}"/>
<rect x="30" y="112" width="120" height="64" rx="26" fill="#fff"/>
<path d="M90 132v44" stroke-width="2"/><circle cx="96" cy="148" r="1.6" fill="${INK}" stroke="none"/><circle cx="96" cy="164" r="1.6" fill="${INK}" stroke="none"/>
<path d="M66 112l24 20-11-26z" fill="#fff"/><path d="M114 112l-24 20 11-26z" fill="#fff"/>
${tieLayer(tie)}
${extraLayer(extra)}
<g transform="rotate(${p.tilt} 90 100)">
${HAIR[hair].back}
<circle cx="37" cy="80" r="8" fill="${skin}"/><circle cx="143" cy="80" r="8" fill="${skin}"/>
<path d="M40 58c0-24 100-24 100 0v22c0 24-24 36-50 36S40 104 40 80z" fill="${skin}"/>
<circle cx="54" cy="92" r="7" fill="#FF4D1C" opacity=".22" stroke="none"/><circle cx="126" cy="92" r="7" fill="#FF4D1C" opacity=".22" stroke="none"/>
${HAIR[hair].front}
<g class="pt-eyes"><ellipse cx="70" cy="75" rx="4.2" ry="3" fill="${INK}" stroke="none"/><ellipse cx="110" cy="75" rx="4.2" ry="3" fill="${INK}" stroke="none"/></g>
<path d="M63 71q7-4.5 14 0M103 71q7-4.5 14 0" fill="none" stroke-width="2"/>
${glassesLayer(glasses)}
<path d="M90 82q-4 8 2 10" fill="none" stroke-width="2.5"/>
${mouthLayer(p.mouth)}
</g>
${raised ? rightArm : ""}
<circle cx="25" cy="170" r="9" fill="${skin}"/><circle cx="${handX}" cy="${handY}" r="9" fill="${skin}"/>
</g></svg>`;
}
