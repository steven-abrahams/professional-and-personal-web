// One poster per role. The same circle sits in the middle of every one; only its surroundings change.
const range = (n) => [...Array(n).keys()];
const n1 = (x) => Math.round(x * 10) / 10;
const circle = (fill) => `<circle cx="200" cy="200" r="70" fill="${fill}"/>`;
const poster = (bg, behind, fill, front = '') => `<svg viewBox="0 0 400 400" aria-hidden="true"><rect width="400" height="400" fill="${bg}"/><g class="around">${behind}</g>${circle(fill)}<g class="around">${front}</g></svg>`;

const K = '#000', W = '#fff', G = '#666';

export const art = {
  // A lens and its beam, between two edges of film.
  film: poster(W, `<path d="M200 130 400 60V340L200 270Z" fill="${G}"/><path d="M0 0h400v52H0zM0 348h400v52H0z" fill="${K}"/>${range(8).map((i) => `<rect x="${i * 50 + 13}" y="15" width="24" height="22" fill="${W}"/><rect x="${i * 50 + 13}" y="363" width="24" height="22" fill="${W}"/>`).join('')}`, K, `<circle cx="200" cy="200" r="42" fill="none" stroke="${W}" stroke-width="3"/><circle cx="200" cy="200" r="14" fill="${W}"/>`),
  // The three basic shapes.
  studio: poster(K, `<rect x="40" y="200" width="160" height="160" fill="${G}"/><path d="M200 200 360 200 360 40Z" fill="${W}"/><path d="M200 0V400M0 200H400" stroke="${W}" stroke-width="2"/>`, W),
  // A sheet of pictures with one chosen.
  pictures: poster(W, range(9).map((i) => [i % 3, Math.floor(i / 3)]).filter(([x, y]) => x !== 1 || y !== 1).map(([x, y]) => `<rect x="${x * 180 - 70}" y="${y * 180 - 70}" width="160" height="160" fill="${(x + y) % 2 ? G : K}"/>`).join('') + `<rect x="110" y="110" width="180" height="180" fill="${W}" stroke="${K}" stroke-width="6"/>`, K, `<path d="M113 238h174v49H113z" fill="${W}"/><path d="M113 238h174" stroke="${K}" stroke-width="6"/>`),
  // Savings that climb.
  shares: poster(K, range(5).map((i) => `<rect x="${i * 80 + 8}" y="${360 - i * 45 - (i > 2 ? 45 : 0)}" width="64" height="400" fill="${i > 2 ? W : G}"/>`).join('') + `<circle cx="200" cy="200" r="80" fill="${K}"/>`, W),
  // Two people talking.
  chat: poster(W, `<circle cx="302" cy="112" r="70" fill="${G}"/><path d="M330 150 384 200 356 120Z" fill="${G}"/>`, K, `<path d="M140 225 96 288 178 266Z" fill="${K}"/>${range(3).map((i) => `<circle cx="${172 + i * 28}" cy="200" r="7" fill="${W}"/>`).join('')}`),
  // A clip that lasts six seconds.
  clip: poster(K, range(6).map((i) => { const a = (s) => ((i * 60 + s - 90) * Math.PI) / 180, p = (t) => `${n1(200 + 125 * Math.cos(t))} ${n1(200 + 125 * Math.sin(t))}`; return `<path d="M${p(a(5))}A125 125 0 0 1 ${p(a(55))}" fill="none" stroke="${i < 5 ? W : G}" stroke-width="22"/>`; }).join(''), W, `<path d="M182 166 236 200 182 234Z" fill="${K}"/>`),
  // Everyone on the call.
  meeting: poster(W, range(9).map((i) => [i % 3, Math.floor(i / 3)]).filter(([x, y]) => x !== 1 || y !== 1).map(([x, y]) => `<circle cx="${x * 156 + 44}" cy="${y * 156 + 44}" r="70" fill="${(x + y) % 2 ? W : G}" stroke="${(x + y) % 2 ? K : G}" stroke-width="6"/>`).join(''), K),
  // Eighty partners, one line each.
  network: poster(K, range(80).map((i) => { const a = (i * 4.5 * Math.PI) / 180, r = [112, 150, 178, 130, 192][i % 5], x = n1(200 + r * Math.cos(a)), y = n1(200 + r * Math.sin(a)); return `<path d="M200 200 ${x} ${y}" stroke="${G}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="4.5" fill="${W}"/>`; }).join(''), W),
  // Different makers, one centre.
  makers: poster(W, `<rect x="40" y="40" width="160" height="160" fill="${K}"/><path d="M200 200V40A160 160 0 0 1 360 200Z" fill="${G}"/><path d="M200 200V360L40 200Z" fill="${G}"/><circle cx="280" cy="280" r="80" fill="${K}"/><circle cx="200" cy="200" r="82" fill="${W}"/>`, K),
};
