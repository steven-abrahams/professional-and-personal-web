// One small poster per essay or prototype, in the family of src/timeline-art.js: black, white and one grey, with the same
// circle in the middle of every one. Shown at about 120 pixels, so each has one plain idea and no fine lines.
const range = (n) => [...Array(n).keys()];
const n1 = (x) => Math.round(x * 10) / 10;
const at = (deg, r) => [n1(200 + r * Math.cos((deg * Math.PI) / 180)), n1(200 + r * Math.sin((deg * Math.PI) / 180))];
const K = '#000', W = '#fff', G = '#666';
const poster = (bg, behind, fill, front = '') => `<svg viewBox="0 0 400 400" aria-hidden="true"><rect width="400" height="400" fill="${bg}"/>${behind}<circle cx="200" cy="200" r="70" fill="${fill}"/>${front}</svg>`;

export const essayArt = {
  // A new year coming up, with seven rays for the seven hopes.
  sunrise: poster(K, `<path d="M0 200H400V400H0Z" fill="${G}"/>${range(7).map((i) => { const a = 180 + (i + 0.5) * (180 / 7); return `<path d="M200 200 ${at(a - 6, 320)} ${at(a + 6, 320)}Z" fill="${W}"/>`; }).join('')}<circle cx="200" cy="200" r="96" fill="${K}"/><path d="M96 200H304V304H96Z" fill="${G}"/>`, W),
  // Made partly by hand and partly by machine: half a circle, half squares.
  halves: poster(W, '', K, `<path d="M200 120H280V280H200Z" fill="${W}"/>${range(8).flatMap((x) => range(12).map((y) => [x, y])).filter(([x, y]) => { const d = Math.hypot(x + 0.5, y - 5.5); return d < 3.4 || (d < 8 && (x * 5 + y * 3) % 7 < 4 - d / 2.6); }).map(([x, y]) => `<rect x="${204 + x * 24}" y="${58 + y * 24}" width="20" height="20" fill="${Math.hypot(x + 0.5, y - 5.5) < 3.4 ? K : G}"/>`).join('')}`),
  // A compass, for going where there is no map yet.
  compass: poster(K, range(4).map((i) => `<g transform="rotate(${i * 90} 200 200)"><path d="M200 200 140 140 200 0Z" fill="${W}"/><path d="M200 200 260 140 200 0Z" fill="${G}"/></g>`).join('') + `<circle cx="200" cy="200" r="86" fill="${K}"/>`, W),
  // Growing, fading and beginning again.
  cycle: poster(W, range(9).map((i) => { const [x, y] = at(i * 40 - 90, 142); return `<circle cx="${x}" cy="${y}" r="${7 + i * 4.6}" fill="${i > 5 ? K : G}"/>`; }).join(''), K),
  // A runway, for the school's name.
  runway: poster(W, `<path d="M0 270H400V400H0Z" fill="${G}"/><path d="M176 270H224L330 400H70Z" fill="${K}"/><path d="M196 282H204L206 304H194ZM192 320H208L211 348H189ZM187 366H213L217 400H183Z" fill="${W}"/>`, K),
};
