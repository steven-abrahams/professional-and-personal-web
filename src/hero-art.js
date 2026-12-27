// The slow drawing above the name on the home page: one pale circle that stays, while eight scenes come and go around it.
// Five are from the essay posters (src/essay-art.js), three are about photographs. The middle of the drawing is 0 0.
const range = (n) => [...Array(n).keys()];
const n1 = (x) => Math.round(x * 10) / 10;
const at = (deg, r) => [n1(r * Math.cos((deg * Math.PI) / 180)), n1(r * Math.sin((deg * Math.PI) / 180))];
const DARK = '#d9d9d9', MID = '#e6e6e6', LIGHT = '#f1f1f1';
// `from` is where a part starts; it drifts to where it is drawn, or to `to`, for as long as its scene shows.
const drift = (from, body, to = 'none') => `<g class="drift" style="--from:${from};--to:${to}">${body}</g>`;
const arc = (r, a, b) => `<path d="M${at(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b, r)}"/>`;
const ridge = (points, fill) => `<path d="M${points}Z" fill="${fill}"/>`;

const scenes = [
  // Sunrise, from Manifesting 2027.
  drift('rotate(0deg)', range(14).map((i) => { const a = (i + 0.5) * (360 / 14); return `<path d="M${at(a - 5, 96)} ${at(a - 5, 188)} ${at(a + 5, 188)} ${at(a + 5, 96)}Z" fill="${i % 2 ? MID : LIGHT}"/>`; }).join(''), 'rotate(25.7deg)'),
  // Two peaks and the lake below them.
  drift('translateX(-16px)', ridge('-370 90 -262 18 -226 34 -140 -72 -104 -40 -84 -48 20 62 60 90', '#ececec')) + drift('translateX(16px)', ridge('-120 90 -30 40 6 58 112 -26 138 -4 160 -18 262 58 296 44 370 90', '#e3e3e3'))
    + drift('translateX(-16px)', ridge('-370 98 -262 141 -226 132 -140 195 -104 176 -84 181 20 115 60 98', '#f6f6f6')) + drift('translateX(16px)', ridge('-120 98 -30 128 6 117 112 168 138 154 160 163 262 117 296 126 370 98', LIGHT)),
  // A flower, from Humans, desire.
  drift('rotate(-24deg) scale(.8)', range(8).map((i) => `<ellipse cy="-141" rx="42" ry="52" fill="${i % 2 ? LIGHT : MID}" transform="rotate(${i * 45})"/>`).join('')),
  // Star trails round the pole.
  drift('rotate(0deg)', `<g fill="none" stroke-width="5" stroke-linecap="round">${[[96, 20, 95], [96, 200, 250], [112, 120, 215], [112, 300, 350], [128, 0, 70], [128, 170, 262], [144, 80, 150], [144, 230, 330], [160, 10, 60], [160, 140, 240], [176, 60, 130], [176, 270, 350], [191, 170, 230], [191, 5, 45]].map(([r, a, b], i) => `<g stroke="${i % 3 ? MID : DARK}">${arc(r, a, b)}</g>`).join('')}</g>`, 'rotate(28deg)'),
  // The moon on its way to full, from Do agents have product truth yet?
  [[-300, 34, -1], [-180, 34, 0], [180, 34, 0.55], [300, 34, 1]].map(([x, r, lit]) => drift(`translateX(${-x * 0.2}px)`, `<g transform="translate(${x} 0)"><circle r="${r}" fill="${LIGHT}"/><path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${Math.abs(lit) === 1 && lit > 0 ? r : n1(Math.max(Math.abs(lit), 0.01) * r * (lit < 0 ? 0.7 : 1))} ${r} 0 0 ${lit < 0 ? 0 : 1} 0 ${-r}Z" fill="${DARK}"/></g>`)).join(''),
  // An aperture closing round the light.
  drift('rotate(-20deg)', range(7).map((i) => { const s = 360 / 7, a = i * s; return `<path d="M${at(a, 86)} ${at(a + s, 86)} ${at(a + s + 58, 186)}A186 186 0 0 0 ${at(a + 58, 186)}Z" fill="${[MID, LIGHT, DARK][i === 6 ? 1 : i % 2 ? 0 : 1]}" stroke="#fff" stroke-width="4"/>`; }).join(''), 'rotate(14deg)'),
  // Growing, fading and beginning again, from Ecosystems.
  drift('rotate(0deg)', range(9).map((i) => { const [x, y] = at(i * 40 - 90, 146); return `<circle cx="${x}" cy="${y}" r="${n1(7 + i * 4.6)}" fill="${i > 5 ? DARK : i > 2 ? MID : LIGHT}"/>`; }).join(''), 'rotate(60deg)'),
  // A compass, from The Value Explorer Framework.
  drift('rotate(-40deg)', range(4).map((i) => `<g transform="rotate(${i * 90})"><path d="M0 -195 ${at(-128, 86)}A86 86 0 0 1 0 -86Z" fill="${MID}"/><path d="M0 -195 ${at(-52, 86)}A86 86 0 0 0 0 -86Z" fill="${DARK}"/></g>`).join('')),
];
export const heroArt = `<button type="button" class="stage" aria-label="Pause the drawing" style="--count:${scenes.length}"><svg viewBox="-380 -200 760 400" aria-hidden="true"><circle class="still" r="70" fill="${DARK}"/>${scenes.map((s, i) => `<g class="scene" style="--n:${i}">${s}</g>`).join('')}</svg></button>`;
