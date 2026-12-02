import "./loading.css";

/* St Stephen's College, Stanley — the campus as a plan.
   Roofs and walks are traced from the real campus (OpenStreetMap), rotated so
   the main corridor runs level, and fitted to a 480 x 300 plate. Nothing here
   is invented. Four runners travel the actual paths: College House to the
   School House, the East Wing Walk out to the halls, the chapel steps, and the
   Ball Courts Path down to the sports field. */

type Roof = { k: string; c: string; d: string };

const ROOFS: Roof[] = [
  { k: 'chapel-00', c: 'chapel', d: 'M225.2 79.4L235.5 62.7L253.9 74L250.6 79.4L244.2 75.4L240.9 80.9L237.3 86.8L225.2 79.4Z' },
  { k: 'hall-01', c: 'hall', d: 'M275.6 117.6L279 111.9L289 95.1L291.6 90.6L278.2 82.7L274 89.9L272.2 88.9L255.3 78.9L251 86.1L246.9 93.2L261.5 101.7L263.2 102.8L259.9 108.3L275.6 117.6Z' },
  { k: 'hall-02', c: 'hall', d: 'M319.9 78.5L326.6 67.2L349.7 80.7L343.1 92L319.9 78.5Z' },
  { k: 'hall-03', c: 'hall', d: 'M344.9 93L351.4 82L375.7 96.8L369 107.8L344.9 93Z' },
  { k: 'hall-04', c: 'hall', d: 'M371.2 109.2L378.1 97.8L383.3 89L406.3 102.6L400.3 112.3L398.6 111.2L389.1 105.3L383 116.3L371.2 109.2Z' },
  { k: 'hall-05', c: 'hall', d: 'M321.4 72.5L319.9 71.6L297.5 58.3L301.9 50.4L316.6 24L317.7 22L341.7 35.8L340.7 37.7L333 51.6L332.5 52.5L325.6 64.9L321.4 72.5Z' },
  { k: 'main-06', c: 'main', d: 'M429.9 121.5L416.9 143.3L414.8 146.8L423.7 152.1L438 128.3L438.8 126.8L442.5 129.1L443.9 126.8L435.6 121.6L434.1 124.1L429.9 121.5Z' },
  { k: 'main-07', c: 'main', d: 'M374.7 193.1L388.5 168.4L402.8 142.8L422.7 153.9L414.3 169L409.2 166.2L403 177.2L397 187.9L401.3 190.3L393.8 203.7L374.7 193.1Z' },
  { k: 'main-08', c: 'main', d: 'M282.6 123.8L316.3 144.2L340.2 158.6L347.9 145.8L325.3 132L332.4 120.2L355.3 134L363.7 120.1L334.8 102.6L320.2 93.8L306 85.2L297.6 99.1L319.5 112.4L312.3 124.4L290.3 111.1L282.6 123.8Z' },
  { k: 'main-09', c: 'main', d: 'M331.7 181L335.7 174L333.1 172.6L331.2 171.5L334.4 165.8L336.4 167L360.5 180.5L353.4 193.2L331.7 181Z' },
  { k: 'main-10', c: 'main', d: 'M257.8 141L263.7 131.9L265.2 129.5L267.4 130.9L299.6 150.3L316.2 160.3L320.2 164.5L322.3 168.4L323.9 173.1L322.6 179L319 184.3L312.9 192.1L288.2 169.5L290.3 167L293.4 163.2L292.3 162.5L290.5 161.4L289.2 160.6L261.6 143.4L257.8 141Z' },
  { k: 'main-11', c: 'main', d: 'M289.8 57.8L285.9 64.2L313.5 80.7L317.3 74.3L289.8 57.8Z' },
  { k: 'main-12', c: 'main', d: 'M434.2 120.7L446.6 98.3L450.3 91.9L447.1 87.2L452.7 83.2L461.2 95.1L443.9 126.8L435.6 121.6L434.2 120.7Z' },
  { k: 'res-13', c: 'res', d: 'M155.3 43.3L157.2 31.4L196.8 37.7L194.9 49.6L175.2 46.4L155.3 43.3Z' },
  { k: 'res-14', c: 'res', d: 'M411.2 195.8L436.4 206.1L443 189.9L428.2 183.8L424.3 193.4L414 189.2L411.2 195.8Z' },
  { k: 'res-16', c: 'res', d: 'M398.2 275.8L423.1 281.8L426.9 265.9L413.2 262.6L410.5 273.9L399.3 271.2L398.2 275.8Z' },
  { k: 'res-17', c: 'res', d: 'M107.1 64.5L113.6 38.3L122.3 40.4L120.5 47.7L129.4 49.9L124.7 68.8L116.4 66.8L107.1 64.5Z' },
  { k: 'res-18', c: 'res', d: 'M52.3 80.3L41.2 66.3L43.5 64.5L38.7 58.4L42.9 55.1L47.4 60.8L52.4 56.9L63.8 71.2L57.9 75.8L52.3 80.3Z' },
  { k: 'res-19', c: 'res', d: 'M73.7 119.6L76.8 108L115.1 118.2L114.2 121.3L150.1 130.9L145.9 146.5L107.3 136.2L93.2 132.4L95.1 125.3L73.7 119.6Z' },
  { k: 'res-20', c: 'res', d: 'M41.3 123.2L44.7 114.3L61.8 120.9L63.2 117.2L69.9 119.8L65 132.4L53 127.8L41.3 123.2Z' },
  { k: 'res-21', c: 'res', d: 'M257 31.9L270.4 3.7L279 7.7L271.9 22.6L271.4 23.6L265.5 36L257 31.9Z' },
  { k: 'res-22', c: 'res', d: 'M389.7 8.2L413.7 42.9L438.2 77.3L451.4 68.1L418.6 21.1L409.2 7.6L403.2 -1L389.7 8.2Z' },
];

/* walks, traced from the campus roads: North House Drive, North Mount Path,
   Old Lab Road, Ball Courts Road and Path, Sports Path, East and West Wing
   Walks, Martin House Walk, South Mount Path, Woods Path. */
const WALKS = [
  { k: 'north-house-drive', d: 'M147 44.4L163.9 49.1L198.2 53.2L201.1 52.6L204.2 42.5L211.2 34L224.7 24.2L239.7 15.5L256.7 6.9' },
  { k: 'north-mount-path', d: 'M160.1 87.5L150.9 92.6L142.8 92.5L134 88.2L119.2 86.6L99.3 87.1L83.6 91.2L35.9 86.6L29.1 84.8L25.4 80.8' },
  { k: 'old-lab-road', d: 'M301.5 85.4L294.6 78.3L289.1 71.9L282.9 61.2L281.8 50.6L281.6 45.6L283.9 29.3L286.1 20.4L290 8.4' },
  { k: 'ball-courts-road', d: 'M156.3 85.6L163.9 88L193.1 92.8L207.3 95.3L226.2 103.5L235 108.7L250.5 117.8L259.7 122.5L270.3 126.4L277.4 125.8' },
  { k: 'ball-courts-path', d: 'M193.1 92.8L190.9 107.8L193 117.8L200.9 124.2L220.1 132.9L221.8 135.1L221.6 138.1L217.2 145.6L210.3 153.3L202.1 157.9L195 180.2' },
  { k: 'sports-path', d: 'M122.8 161L195 180.2L280.5 205.6' },
  { k: 'east-wing-walk', d: 'M367.4 135.8L369.4 120.2L364.5 117.2L338.6 101.4L314 86.5L308.4 83.1L301.5 85.4' },
  { k: 'west-wing-walk', d: 'M350.1 165.2L341.3 164.9L338.6 163.4L324.1 154.4L304.5 142.4L277.4 125.8' },
  { k: 'martin-house-walk', d: 'M418.8 105.7L414.6 112.7L405 128.2L398.7 138.6L391.5 150.4L382.8 164.6' },
  { k: 'south-mount-path', d: 'M404 261.4L404.8 249.4L403.5 244.8L400.2 236L396.1 228.7L389.6 221L378 214.6' },
  { k: 'woods-path', d: 'M362.5 306.7L362.9 299.7L365.3 289.5L370.3 281.6L374.5 276.4L380 272.6' },
  { k: 'main-corridor', d: 'M295.7 57.9L319.6 72.1L321.7 73.3L319.1 78L343.1 92L344.9 93.2L357.8 68.6' },
  { k: 'hostel-hill-path', d: 'M391.9 15.4L373.3 28.7L389.1 51.3' },
  { k: 'hall-terrace', d: 'M332.6 53.6L340.4 58.3L357.8 68.6L384.3 84.3' },
  { k: 'lab-steps', d: 'M301.5 85.4L297.6 91.8L287.9 108.1L277.4 125.8' },
  { k: 'classroom-approach', d: 'M418.8 105.7L414.6 112.7L405 128.2L398.7 138.6' },
];

const STEPS = [
  'M297.6 91.8L277.2 79.8L273 87L254.4 76.1',
  'M160.1 87.5L154.9 91.2L146.8 93.7L139.9 90.8',
  'M391.9 15.4L373.3 28.7',
];

const FIELD =
  'M178.3 187.7L167.3 191.9L159.4 196.2L151.1 204L145.6 212.5L143.3 221.4L145.5 233L151.9 244.8L158.6 251.2L167.3 256.2L232.6 275L247.1 277.8L255.6 278L263.8 276.7L273.4 270.4L278.2 265.3L281.2 262.1L284.9 255.5L286.9 247.2L285.9 236.3L280.9 225.6L277.5 220.3L272.4 216.2L261.1 209.2L178.3 187.7Z';

/* the field's inner line, so the oval reads as a track and not a blank */
const FIELD_INNER =
  'M186.9 197.4L178.1 200.7L171.7 204.2L165.1 210.4L160.7 217.2L158.9 224.3L160.6 233.6L165.7 243.1L171.1 248.2L178.1 252.2L230.3 267.2L241.9 269.5L248.7 269.6L255.3 268.6L262.9 263.5L266.8 259.5L269.2 256.9L272.1 251.6L273.7 245L272.9 236.3L268.9 227.7L266.2 223.5L262.1 220.2L253.1 214.6L186.9 197.4Z';

/* terrace lines: the college is cut into a hillside, so the lawn steps down */
const CONTOURS = [
  'M-8 58Q46 48 96 58T184 50',
  'M-8 118Q40 96 92 102T186 94',
  'M-8 196Q34 214 54 248T64 310',
  'M196 -8Q236 22 296 18T404 -4',
  'M420 30Q452 74 444 126T470 202',
  'M292 302Q330 272 372 268T486 232',
];

const ROUTES = [
  { id: 1, dur: '12.6s', delay: '-2.1s', d: 'M142 118L150 104L156.3 85.6L163.9 88L193.1 92.8L207.3 95.3L226.2 103.5L235 108.7L250.5 117.8L259.7 122.5L270.3 126.4L277.4 125.8' },
  { id: 2, dur: '9.4s', delay: '-5.6s', d: 'M301.5 85.4L308.4 83.1L314 86.5L338.6 101.4L364.5 117.2L369.4 120.2L367.4 135.8L376 128L386 118' },
  { id: 3, dur: '6.8s', delay: '-1.4s', d: 'M301.5 85.4L297.6 91.8L277.2 79.8L273 87L254.4 76.1' },
  { id: 4, dur: '13.2s', delay: '-8.3s', d: 'M193.1 92.8L190.9 107.8L193 117.8L200.9 124.2L220.1 132.9L221.8 135.1L217.2 145.6L210.3 153.3L202.1 157.9L195 180.2L240 191L280.5 205.6' },
];

const LABELS = [
  { text: 'school house', left: '66%', top: '46%' },
  { text: 'chapel', left: '46%', top: '22%' },
  { text: 'sports field', left: '45%', top: '94%' },
];

const TREES: Array<[number, number, number]> = [
  [30, 44, 6],
  [50, 62, 5],
  [22, 96, 5],
  [16, 150, 6],
  [26, 168, 5],
  [36, 214, 6],
  [58, 240, 6],
  [84, 262, 6],
  [112, 276, 5],
  [136, 288, 5],
  [300, 226, 5],
  [330, 250, 6],
  [354, 274, 7],
  [386, 292, 6],
  [452, 148, 5],
  [466, 176, 6],
  [470, 96, 5],
  [440, 40, 5],
  [206, 22, 4],
];

/* A student on the way to class, drawn as pixel art on a half-unit grid: hair,
   face, blazer, shorts, and two legs that take turns. Seen from three-quarters,
   because a true plan view of a walk is a blob — nothing about a leg is visible
   from straight up, and the old sprite read as a crawl for exactly that reason.
   Feet are the origin, so a path coordinate lands the student on the walk rather
   than through it. */
function Sprite() {
  return (
    <g className="vl-fig" transform="scale(1.35)">
      <ellipse className="vl-fig-shadow" cx="0" cy=".6" rx="4.6" ry="1.6" />

      <g className="vl-fig-leg b">
        <rect className="vl-fig-leg-skin" x=".6" y="-3.4" width="1.8" height="2.6" />
        <rect className="vl-fig-shoe" x=".4" y="-1" width="2.4" height="1" />
      </g>
      <g className="vl-fig-leg a">
        <rect className="vl-fig-leg-skin" x="-2.4" y="-3.4" width="1.8" height="2.6" />
        <rect className="vl-fig-shoe" x="-2.8" y="-1" width="2.4" height="1" />
      </g>

      <rect className="vl-fig-shorts" x="-3" y="-6.4" width="6" height="3.6" />
      <rect className="vl-fig-torso" x="-3" y="-11.4" width="6" height="5.4" />
      <rect className="vl-fig-shade" x="1.4" y="-11.4" width="1.6" height="5.4" />
      <path className="vl-fig-hair" d="M-2.5 -11.4H2.5V-14.4H1.5V-15H-1.5V-14.4H-2.5Z" />
      <rect className="vl-fig-face" x="-2" y="-12.6" width="4" height="2.2" />
      <rect className="vl-fig-fringe" x="-2.5" y="-13.4" width="5" height=".8" />
      <rect className="vl-fig-eye" x="-1.5" y="-12.2" width=".8" height=".8" />
      <rect className="vl-fig-eye" x=".7" y="-12.2" width=".8" height=".8" />
      <rect className="vl-fig-hair-light" x="-1.9" y="-14.5" width="1.6" height=".7" />

      <g className="vl-fig-arm b">
        <rect className="vl-fig-sleeve" x="3" y="-11" width="1.6" height="4" />
        <rect className="vl-fig-hand" x="3" y="-7" width="1.6" height="1.3" />
      </g>
      <g className="vl-fig-arm a">
        <rect className="vl-fig-sleeve" x="-4.6" y="-11" width="1.6" height="4" />
        <rect className="vl-fig-hand" x="-4.6" y="-7" width="1.6" height="1.3" />
      </g>
    </g>
  );
}

export default function LoadingScreen() {
  return (
    <div className="v-loading" aria-busy="true">
      <div className="vl-shell">
        <header className="vl-head">
          <div>
            <span className="vl-kicker">HKDSE · Revision</span>
            <h1 className="vl-word">Learner</h1>
          </div>
          <span className="vl-badge">Campus</span>
        </header>

        <div className="vl-scene">
          <svg
            className="vl-plan"
            viewBox="0 0 480 300"
            preserveAspectRatio="none"
            role="img"
            aria-label="Plan of St Stephen's College, Stanley — the School House, chapel, halls, residences and sports field, with runners moving along the campus walks."
          >
            {TREES.map(([x, y, r]) => (
              <g key={x + "-" + y} className="vl-tree">
                <circle cx={x + 1.6} cy={y + 1.9} r={r} className="vl-tree-shadow" />
                <circle cx={x} cy={y} r={r} className="vl-tree-canopy" />
                <circle cx={x - r * 0.3} cy={y - r * 0.36} r={r * 0.36} className="vl-tree-light" />
              </g>
            ))}

            <g className="vl-contours" aria-hidden="true">
              {CONTOURS.map((d) => <path key={d} d={d} />)}
            </g>

            <g className="vl-walks">
              {WALKS.map((w) => <path key={w.k} className="vl-walk" d={w.d} />)}
              {STEPS.map((d) => <path key={d} className="vl-steps" d={d} />)}
            </g>

            <g className="vl-routes" aria-hidden="true">
              {ROUTES.map((r) => (
                <path key={r.id} className={"vl-route r" + r.id} d={r.d} />
              ))}
            </g>

            <g className="vl-roofs">
              {ROOFS.map((r) => <path key={r.k} className={"vl-roof " + r.c} d={r.d} />)}
            </g>

            <path className="vl-field" d={FIELD} />
            <path className="vl-field-inner" d={FIELD_INNER} />
            <g className="vl-field-lines" aria-hidden="true">
              <path d="M231.3 202.5L211.6 267.5" />
              <circle cx="221.1" cy="236.1" r="13" />
            </g>

            <g className="vl-movers">
              {ROUTES.map((r) => (
                <g key={r.id} className={"vl-mover r" + r.id}>
                  <animateMotion
                    path={r.d}
                    dur={r.dur}
                    begin={r.delay}
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0;1;1;0"
                    keyTimes="0;0.05;0.93;1"
                    dur={r.dur}
                    begin={r.delay}
                    repeatCount="indefinite"
                  />
                  <Sprite />
                </g>
              ))}
            </g>

            <g className="vl-parked" aria-hidden="true">
              <g transform="translate(277 126)"><Sprite /></g>
              <g transform="translate(367 136)"><Sprite /></g>
              <g transform="translate(254 76)"><Sprite /></g>
              <g transform="translate(280 206)"><Sprite /></g>
            </g>
          </svg>

          <span className="vl-place">campus plan</span>
          <span className="vl-north" aria-hidden="true">
            <b>N</b>
            <i />
          </span>

          {LABELS.map((l) => (
            <span key={l.text} className="vl-tag" style={{ left: l.left, top: l.top }}>
              {l.text}
            </span>
          ))}
        </div>

        <div className="vl-foot">
          <div className="vl-status" role="status" aria-live="polite">
            <b className="vl-loading">Loading</b>
            <span className="vl-say">four runners · one corridor</span>
          </div>

          <div className="vl-bar" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ animationDelay: i * 320 + "ms" }} />
            ))}
          </div>

          <div className="vl-meta" aria-hidden="true">
            <span>st stephen's college · stanley</span>
            <span>22.216 n / 114.216 e</span>
          </div>
        </div>
      </div>
    </div>
  );
}
