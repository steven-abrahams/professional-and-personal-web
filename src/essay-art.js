// One small poster per essay or prototype, in the family of src/timeline-art.js: black, white and one grey, with the same
// circle in the middle of every one. Shown at about 120 pixels, so each has one plain idea and no fine lines.
const range = (n) => [...Array(n).keys()];
const n1 = (x) => Math.round(x * 10) / 10;
const at = (deg, r) => [n1(200 + r * Math.cos((deg * Math.PI) / 180)), n1(200 + r * Math.sin((deg * Math.PI) / 180))];
const K = '#000', W = '#fff', G = '#666';
// What moves when a row is pointed at, and where it goes: the only motion is the transform in `to`, played by src/style.css.
const move = (to, body, from) => `<g class="move" style="--to:${to}${from ? `;--from:${from}` : ''}">${body}</g>`;
const middle = (fill) => `<circle cx="200" cy="200" r="70" fill="${fill}"/>`;
// A row taller than the poster is wide shows more above and below, so grounds and rays carry on past the 400 by 400 square.
const poster = (bg, body) => `<svg viewBox="0 0 400 400" aria-hidden="true"><rect y="-600" width="400" height="1600" fill="${bg}"/>${body}</svg>`;

export const essayArt = {
  // A new year coming up, with seven rays for the seven hopes. The rays turn.
  sunrise: poster(K, move(`rotate(${360 / 14}deg)`, range(14).map((i) => { const a = (i + 0.5) * (360 / 14); return `<path d="M200 200 ${at(a - 6, 900)} ${at(a + 6, 900)}Z" fill="${W}"/>`; }).join('')) + `<circle cx="200" cy="200" r="96" fill="${K}"/><path d="M0 200H400V1000H0Z" fill="${G}"/>${middle(W)}`),
  // Made partly by hand and partly by machine: half a circle, half squares. The loose squares drift off.
  halves: poster(W, (() => {
    const far = ([x, y]) => Math.hypot(x + 0.5, y - 5.5);
    const cells = range(8).flatMap((x) => range(12).map((y) => [x, y]));
    const squares = (list, fill) => list.map(([x, y]) => `<rect x="${204 + x * 24}" y="${58 + y * 24}" width="20" height="20" fill="${fill}"/>`).join('');
    const loose = cells.filter((c) => far(c) >= 3.4 && far(c) < 8 && (c[0] * 5 + c[1] * 3) % 7 < 4 - far(c) / 2.6);
    return move('scale(1.3)', squares(loose, G)) + `<path d="M200 130A70 70 0 0 0 200 270Z" fill="${K}"/>` + squares(cells.filter((c) => far(c) < 3.4), K);
  })()),
  // A compass, for going where there is no map yet. The needle swings round.
  compass: poster(K, move('rotate(90deg)', range(4).map((i) => `<g transform="rotate(${i * 90} 200 200)"><path d="M200 200 140 140 200 0Z" fill="${W}"/><path d="M200 200 260 140 200 0Z" fill="${G}"/></g>`).join('')) + `<circle cx="200" cy="200" r="86" fill="${K}"/>${middle(W)}`),
  // Growing, fading and beginning again. The cycle goes on.
  cycle: poster(W, move('rotate(120deg)', range(9).map((i) => { const [x, y] = at(i * 40 - 90, 142); return `<circle cx="${x}" cy="${y}" r="${n1(7 + i * 4.6)}" fill="${i > 5 ? K : G}"/>`; }).join('')) + middle(K)),
  // A runway, for the school's name. The circle takes off.
  runway: poster(W, `<path d="M0 270H400V1000H0Z" fill="${G}"/><path d="M176 270H224L819 1000H-419Z" fill="${K}"/><path d="M196 282H204L206 304H194ZM192 320H208L211 348H189ZM187 366H213L217 400H183Z" fill="${W}"/>${move('translateY(-80px)', middle(K))}`),
  // Speech with room around it. The room grows.
  room: poster(K, move('scale(1.15)', `<circle cx="200" cy="200" r="150" fill="${W}"/><path d="M75 260 40 372 165 335Z" fill="${W}"/>`) + middle(K)),
  // Something standing on a base made for it. The base gains a step.
  platform: poster(W, move('translateY(-44px)', `<path d="M97 314H303V360H97Z" fill="${K}"/><path d="M130 270H270V314H130Z" fill="${G}"/>${middle(K)}`) + `<path d="M65 314H335V358H65Z" fill="${K}"/><path d="M0 358H400V1000H0Z" fill="${G}"/>`),
  // A reel of film, running out toward something else. The reel turns.
  reel: poster(W, `<path d="M200 334H400V366H200Z" fill="${G}"/><circle cx="200" cy="200" r="166" fill="${K}"/>${move('rotate(72deg)', range(5).map((i) => { const [x, y] = at(i * 72 - 90, 118); return `<circle cx="${x}" cy="${y}" r="29" fill="${W}"/>`; }).join(''))}${middle(W)}`),
  // On the way to full, but not there yet. The light grows, and still falls short.
  phases: poster(K, `<circle cx="60" cy="200" r="34" fill="${G}"/><path d="M60 166A34 34 0 0 1 60 234A44 44 0 0 0 60 166Z" fill="${W}"/><circle cx="340" cy="200" r="34" fill="${W}"/>${middle(G)}<path d="M200 130A70 70 0 0 1 200 270Z" fill="${W}"/>${move('scaleX(.7)', middle(W), 'scaleX(0)')}`),
  // An eye with a square pupil: a person looking at a machine, or the other way round. It looks toward the title.
  eye: poster(W, `<path d="M10 200Q200 -10 390 200Q200 410 10 200Z" fill="${K}"/>${move('translateX(48px)', `${middle(W)}<rect x="172" y="172" width="56" height="56" fill="${K}"/>`)}`),
  // Apps in their places, and agents among them. The agents leave their places and come to work.
  agents: poster(W, range(25).map((i) => [i % 5, Math.floor(i / 5)]).filter(([x, y]) => Math.abs(x - 2) > 1 || Math.abs(y - 2) > 1).map(([x, y]) => (x * 3 + y * 2) % 7 === 2 ? move(`translate(${(2 - x) * 28}px,${(2 - y) * 28}px)`, `<circle cx="${40 + x * 80}" cy="${40 + y * 80}" r="27" fill="${K}"/>`) : `<rect x="${15 + x * 80}" y="${15 + y * 80}" width="50" height="50" fill="${G}"/>`).join('') + middle(K)),
  // A flower, after The Botany of Desire. The petals turn.
  flower: poster(K, move('rotate(45deg)', range(8).map((i) => `<ellipse cx="200" cy="82" rx="40" ry="66" fill="${i % 2 ? G : W}" transform="rotate(${i * 45} 200 200)"/>`).join('')) + `<circle cx="200" cy="200" r="86" fill="${K}"/>${middle(W)}`),
  // For an essay without a poster of its own yet.
  plain: poster(W, move('scale(1.15)', middle(K))),
};
