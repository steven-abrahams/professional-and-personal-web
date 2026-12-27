// The Photographs page: one grid for all of them or for one collection, in three sizes, and the full-screen view.
// The address decides what shows: photographs.html is everything, #japan a collection, #tokyo-tower a photograph.
// Without JavaScript each collection stands under its own heading and the links open the image files.
{
  const page = document.body;
  const shelf = document.querySelector('.shelf');
  const tabs = [...shelf.querySelectorAll('nav a')];
  const sizes = [...shelf.querySelectorAll('[data-size]')];
  const box = document.getElementById('viewer');
  const pic = box.querySelector('img');
  const film = box.querySelector('video');
  const playing = box.querySelector('[data-play]');
  let shown = pic; // the one of the two that shows
  const label = box.querySelector('p');
  const count = box.querySelector('.count');
  const wall = document.createElement('div');
  const sets = [...document.querySelectorAll('.series')].map((s) => ({ id: s.id, ground: s.dataset.ground, gear: s.querySelector('.to-gear'), links: [...s.querySelectorAll('.wall a')] }));
  const all = { id: '', links: sets.flatMap((s) => s.links) };
  const gear = { id: 'equipment', links: [] };
  let view; // what shows: one of the above
  let links = []; // its photographs
  let at = 0;
  let chosen; // the size the visitor picked, if any
  try { chosen = localStorage.getItem('photo-size'); } catch { /* Private windows may refuse. */ }
  if (!'sml'.includes(chosen || '?')) chosen = undefined;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.22, .8, .2, 1)';
  wall.className = 'wall';
  shelf.after(wall);
  sets.forEach((s) => s.gear && wall.after(s.gear));
  page.classList.add('js');

  // ---- The grid. Rows are always even and photographs whole. ----
  // Small shows the most at once. Medium fits a collection to the window. Large is a deck: one photograph in front, the
  // rest waiting behind it.
  // Everything together starts small, a collection medium.
  const size = () => chosen ?? (view === all ? 's' : 'm');
  function split(ratios, n) {
    // best[k][i]: the most even way to put the first i photographs in k rows.
    const sums = ratios.reduce((s, r) => [...s, s.at(-1) + r], [0]);
    const goal = sums.at(-1) / n;
    const best = [[{ cost: 0, cuts: [] }]];
    for (let k = 1; k <= n; k++) {
      best[k] = [];
      for (let i = k; i <= ratios.length; i++) {
        for (let j = k - 1; j < i; j++) {
          const before = best[k - 1][j];
          if (!before) continue;
          const cost = before.cost + (sums[i] - sums[j] - goal) ** 2;
          if (!best[k][i] || cost < best[k][i].cost) best[k][i] = { cost, cuts: [...before.cuts, i] };
        }
      }
    }
    return best[n][ratios.length].cuts;
  }
  function arrange() {
    const s = size();
    page.dataset.size = wall.dataset.size = s;
    sizes.forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === s));
    if (!links.length) return;
    if (s === 'l') return deal();
    wall.style.height = '';
    const css = getComputedStyle(wall);
    const gap = parseFloat(css.columnGap);
    const width = wall.clientWidth - 2 * parseFloat(css.paddingLeft);
    const phone = innerWidth <= 700;
    const ratios = links.map((a) => Number(a.style.getPropertyValue('--r')));
    const sum = ratios.reduce((t, r) => t + r, 0);
    // Splits the photographs into n rows and gives the height of each at full width.
    const rows = (n) => {
      const cuts = split(ratios, n);
      return cuts.map((end, i) => {
        const from = cuts[i - 1] ?? 0;
        return { from, end, h: (width - gap * (end - from - 1)) / ratios.slice(from, end).reduce((t, r) => t + r, 0) };
      });
    };
    const near = (h) => rows(Math.min(links.length, Math.max(1, Math.round((h * sum) / width))));
    let pick;
    if (s === 's') {
      const h = phone ? 74 : Math.min(130, Math.max(84, innerHeight * 0.11));
      pick = near(h).map((r) => ({ ...r, h: Math.min(r.h, h * 1.4) }));
    } else if (phone) {
      pick = near(width / 2.3);
    } else if (links.length > 20) {
      pick = near(Math.max(180, innerHeight * 0.25));
    } else {
      // The number of rows that fills the most of the window. Very low rows are avoided; the page scrolls a little instead.
      const space = innerHeight - (wall.getBoundingClientRect().top + scrollY) - Math.max(gap, 16);
      let most = -Infinity;
      for (let n = 1; n <= links.length; n++) {
        const set = rows(n);
        const tall = set.reduce((t, r) => t + r.h, 0);
        const gaps = (n - 1) * gap;
        const scale = Math.min(1, Math.max((space - gaps) / tall, 150 / Math.min(...set.map((r) => r.h))));
        const score = scale * scale * tall - Math.max(0, tall * scale + gaps - space) * width;
        if (score > most) { most = score; pick = set.map((r) => ({ ...r, h: r.h * scale })); }
      }
    }
    wall.replaceChildren(...pick.map(({ from, end, h }) => {
      const row = document.createElement('div');
      row.className = 'rank';
      for (let i = from; i < end; i++) {
        const w = Math.floor(h * ratios[i] * 100) / 100;
        links[i].style.cssText = `--r:${ratios[i]};width:${w}px`;
        links[i].querySelector('img').sizes = `${Math.ceil(w)}px`;
        row.append(links[i]);
      }
      return row;
    }));
    wall.classList.add('set');
  }
  // Runs a change of layout so that every photograph travels from where it was to where it goes.
  function travel(change) {
    if (calm) return change();
    const inView = (r) => r.width && r.bottom > 0 && r.top < innerHeight;
    const was = new Map(links.map((a) => [a, a.isConnected ? a.getBoundingClientRect() : null]));
    change();
    links.forEach((a, i) => {
      const now = a.getBoundingClientRect();
      const old = was.get(a);
      if (!inView(now)) return;
      const end = getComputedStyle(a).transform;
      const base = end === 'none' ? '' : end;
      const from = old && inView(old)
        ? { transform: `translate(${old.x + old.width / 2 - now.x - now.width / 2}px, ${old.y + old.height / 2 - now.y - now.height / 2}px) ${base} scale(${old.width / now.width})` }
        : { transform: `translateY(60px) ${base} scale(.8)`, opacity: 0 };
      a.animate([from, { transform: base || 'none' }], { duration: 750, delay: Math.min(i, 24) * 8, easing: EASE, fill: 'backwards' });
    });
  }

  // ---- Large: the deck. A photograph comes forward from one side while the last one falls back to the other. ----
  let place = 0; // where the deck is, in photographs; between whole numbers while it moves
  let goal = 0;
  let clock = 0;
  let rest;
  const inDeck = () => size() === 'l' && links.length > 0;
  // How far photograph i is from the front, the short way round.
  const depth = (i) => { const n = links.length; return ((((i - place) % n) + 1.5 * n) % n) - n / 2; };
  function deal() {
    const foot = document.querySelector('.foot').offsetHeight;
    const tall = Math.max(260, innerHeight - shelf.offsetHeight - (shelf.offsetTop > 0 ? document.querySelector('.top').offsetHeight : 0) - foot);
    const wide = wall.clientWidth;
    const share = innerWidth <= 700 ? 0.86 : 0.72;
    wall.style.height = `${tall}px`;
    wall.classList.add('set');
    links.forEach((a) => {
      const ratio = Number(a.style.getPropertyValue('--r'));
      const h = Math.min(tall - 16, (wide * share) / ratio);
      a.style.cssText = `--r:${ratio};width:${h * ratio}px;height:${h}px;left:${(wide - h * ratio) / 2}px;top:${(tall - h) / 2}px`;
    });
    wall.replaceChildren(...links);
    draw();
  }
  function draw() {
    const wide = wall.clientWidth;
    const tall = wall.clientHeight;
    links.forEach((a, i) => {
      const d = depth(i);
      const far = Math.abs(d);
      a.hidden = far > 3.6;
      if (a.hidden) return;
      const im = a.querySelector('img'); // Only photographs near the front fetch their larger files.
      const w = `${Math.ceil(a.offsetWidth)}px`;
      if (im.sizes !== w) im.sizes = w;
      const back = Math.min(far, 1); // 0 in front, 1 once behind
      const scale = (1 - 0.56 * back) * 0.8 ** Math.max(0, far - 1);
      const x = Math.sign(d) * wide * (0.37 * back + 0.06 * Math.max(0, far - 1));
      const y = tall * back * [0.16, -0.2, 0.05, 0.24, -0.1][i % 5];
      a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      a.style.zIndex = 100 - Math.round(far * 10);
      a.style.opacity = Math.min(1, Math.max(0, 3.6 - far));
    });
  }
  function run(now) {
    const dt = Math.min(0.05, (now - clock) / 1000);
    clock = now;
    place += (goal - place) * (1 - Math.exp(-6 * dt));
    if (Math.abs(goal - place) < 0.001) place = goal;
    if (!inDeck()) { clock = 0; return; }
    draw();
    if (place === goal) clock = 0;
    else requestAnimationFrame(run);
  }
  function move(to) {
    goal = to;
    if (calm) { place = goal; draw(); } else if (!clock) { clock = performance.now(); requestAnimationFrame(run); }
  }
  const step = (by) => move(Math.round(goal) + by);
  const front = () => links[((Math.round(goal) % links.length) + links.length) % links.length];
  const settle = () => move(Math.round(goal));
  // Scrolling moves the deck: the faster the scroll, the faster the photographs come.
  wall.addEventListener('wheel', (e) => {
    if (!inDeck() || e.ctrlKey) return;
    e.preventDefault();
    const by = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1);
    if (calm) { if (Math.abs(by) > 20 && e.timeStamp - (rest ?? 0) > 300) { rest = e.timeStamp; step(Math.sign(by)); } return; }
    move(goal + Math.max(-0.8, Math.min(0.8, by / 260)));
    clearTimeout(rest);
    rest = setTimeout(settle, 140);
  }, { passive: false });
  // A finger or the mouse can drag it.
  let hold = null;
  let dragged = false;
  wall.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (inDeck() && e.isPrimary && e.button === 0) hold = { x: e.clientX, goal };
  });
  addEventListener('pointermove', (e) => {
    if (!hold || !e.isPrimary) return;
    const dx = e.clientX - hold.x;
    if (Math.abs(dx) > 8) dragged = true;
    if (dragged) move(hold.goal - dx / (wall.clientWidth * 0.45));
  });
  const drop = (e) => {
    if (!hold) return;
    const dx = e.clientX - hold.x;
    if (dragged) move(Math.abs(dx) > 40 && Math.round(goal) === hold.goal ? hold.goal - Math.sign(dx) : Math.round(goal));
    hold = null;
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', () => { if (hold) { hold = null; settle(); } });
  wall.addEventListener('dragstart', (e) => { if (inDeck()) e.preventDefault(); });
  addEventListener('keydown', (e) => {
    if (!inDeck() || box.open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  const bring = (i) => move(Math.round(goal + ((((i - goal) % links.length) + 1.5 * links.length) % links.length) - links.length / 2));

  // A new size keeps the visitor's place.
  sizes.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.size === size()) return;
    const line = shelf.getBoundingClientRect().bottom;
    const first = inDeck() ? front() : scrollY > 0 ? links.find((a) => a.getBoundingClientRect().bottom > line + 20) : links[0];
    chosen = b.dataset.size;
    try { localStorage.setItem('photo-size', chosen); } catch { /* It lasts for this visit only. */ }
    travel(() => {
      place = goal = Math.max(0, links.indexOf(first));
      links.forEach((a) => { a.hidden = false; });
      arrange();
      if (inDeck()) scrollTo(0, 0);
      else if (first !== links[0]) scrollBy(0, first.getBoundingClientRect().top - shelf.offsetHeight - 10);
    });
  }));

  function turn(to) {
    if (view === to) return;
    const start = !view;
    const before = links;
    view = to;
    links = view.links;
    place = goal = 0;
    page.dataset.view = view.id;
    page.dataset.ground = view.ground ?? '';
    page.toggleAttribute('data-gear', Boolean(view.gear));
    tabs.forEach((a) => {
      if (a.hash.slice(1) !== view.id) return a.removeAttribute('aria-current');
      a.setAttribute('aria-current', 'true');
      a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 60; // On a phone the names scroll sideways.
    });
    const change = () => {
      before.forEach((a) => { a.hidden = false; if (!links.includes(a)) a.remove(); });
      arrange();
      scrollTo(0, 0);
    };
    if (start) change();
    else travel(change);
  }

  // ---- Timelapses. ----
  const isFilm = (a) => 'still' in a.dataset;
  const small = (a) => a.href.replace('.mp4', '-small.mp4');
  const fetchStill = (a) => { new Image().src = a.dataset.still ?? a.href; };
  const stop = () => { film.pause(); film.removeAttribute('src'); film.load(); };
  film.muted = true;
  film.addEventListener('play', () => { playing.textContent = 'Pause'; });
  film.addEventListener('pause', () => { playing.textContent = 'Play'; });
  // In the grid one plays, without sound, while the mouse rests on it.
  wall.addEventListener('pointerover', (e) => {
    const a = e.target.closest('a');
    if (calm || e.pointerType !== 'mouse' || !a || !isFilm(a) || a.querySelector('video')) return;
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, src: small(a), currentTime: Number(a.dataset.at) });
    v.setAttribute('aria-hidden', 'true');
    v.addEventListener('playing', () => v.classList.add('on'), { once: true });
    const wait = setTimeout(() => { a.append(v); v.play().catch(() => {}); }, 200);
    a.addEventListener('pointerleave', () => {
      clearTimeout(wait);
      v.classList.remove('on');
      setTimeout(() => { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }, 600);
    }, { once: true });
  });

  // ---- Full screen. ----
  const show = (i) => {
    at = (i + links.length) % links.length;
    const a = links[at];
    const { alt } = a.querySelector('img');
    const moving = isFilm(a);
    shown = moving ? film : pic;
    pic.hidden = moving;
    film.hidden = playing.hidden = !moving;
    if (moving) {
      film.poster = a.dataset.still;
      film.setAttribute('aria-label', alt);
      film.src = matchMedia('(max-width: 700px)').matches ? small(a) : a.href;
      film.currentTime = Number(a.dataset.at); // It starts from its still.
      playing.textContent = 'Play';
      if (!calm) film.play().catch(() => { /* The Play button starts it. */ });
    } else {
      stop();
      pic.src = a.href;
      pic.alt = alt;
    }
    label.textContent = links[at].dataset.title ?? '';
    count.textContent = `${at + 1} of ${links.length}`;
    for (const step of [1, -1]) fetchStill(links[(at + step + links.length) % links.length]);
  };
  wall.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (dragged) { dragged = false; return; } // The end of a drag is not a click.
    if (inDeck() && a !== front()) return bring(links.indexOf(a));
    show(links.indexOf(a));
    history.pushState({ opened: true }, '', `#${a.id}`);
    box.showModal();
    grow(a);
  });
  // The large file starts loading as soon as the pointer is over a photograph.
  wall.addEventListener('pointerover', (e) => {
    const a = e.target.closest('a');
    if (a) fetchStill(a);
  });
  // The photograph grows out of its place in the grid.
  function grow(a) {
    if (calm) return;
    box.animate([{ backgroundColor: 'transparent' }, {}], { duration: 350, easing: 'ease-out' });
    const from = a.getBoundingClientRect();
    const run = () => {
      const r = shown.getBoundingClientRect();
      const css = getComputedStyle(shown);
      const wide = shown.naturalWidth || Number(a.querySelector('img').getAttribute('width'));
      const tall = shown.naturalHeight || Number(a.querySelector('img').getAttribute('height'));
      const room = { x: parseFloat(css.paddingLeft), y: parseFloat(css.paddingTop) };
      const w = Math.min(wide, r.width - 2 * room.x, ((r.height - room.y) * wide) / tall);
      const cx = r.x + r.width / 2;
      const cy = r.y + room.y + (r.height - room.y) / 2;
      shown.style.transformOrigin = `${cx - r.x}px ${cy - r.y}px`;
      shown.animate([{ transform: `translate(${from.x + from.width / 2 - cx}px, ${from.y + from.height / 2 - cy}px) scale(${from.width / w})` }, { transform: 'none' }], { duration: 550, easing: EASE });
    };
    if (shown === film || pic.complete) run();
    else pic.addEventListener('load', () => pic.animate([{ opacity: 0 }, { opacity: 1 }], 250), { once: true });
  }
  // Moving between photographs replaces the address, so Back always leaves the full-screen view.
  const go = (step) => {
    show(at + step);
    history.replaceState(history.state, '', `#${links[at].id}`);
  };
  // The left third of the photograph goes back; the rest goes on.
  const back = (e) => e.clientX < innerWidth / 3;
  for (const it of [pic, film]) it.addEventListener('mousemove', (e) => it.classList.toggle('back', back(e)));
  box.addEventListener('click', (e) => {
    if (e.target === shown) go(back(e) ? -1 : 1);
    else if (e.target === playing) film.paused ? film.play() : film.pause();
    else if (e.target.dataset.go) go(Number(e.target.dataset.go));
    else if ('close' in e.target.dataset) box.close();
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  });
  // Swipe left or right on a phone. A two-finger pinch is left alone.
  let from = null;
  box.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.clientX;
    const dy = e.changedTouches[0].clientY - from.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
    from = null;
  });

  // On arrival, and on every link, Back and Forward.
  const follow = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const has = (s) => s?.links.some((a) => a.id === id);
    // A photograph opens over the grid it was chosen from, or else over its collection.
    turn([...sets, gear].find((s) => s.id === id) ?? (has(view) ? view : sets.find(has)) ?? all);
    const i = links.findIndex((a) => a.id === id);
    if (i < 0) return box.close();
    show(i);
    if (!box.open) box.showModal();
  };
  addEventListener('popstate', follow);
  follow();
  // Browsers move to the address themselves once the page has loaded; the grid starts at the top.
  addEventListener('load', () => requestAnimationFrame(() => scrollTo(0, 0)));
  // Closing goes back to the collection, or shows it if the visitor arrived at the photograph.
  box.addEventListener('close', () => {
    stop();
    if (inDeck()) place = goal = at, draw();
    if (links.some((a) => a.id === location.hash.slice(1))) {
      if (history.state?.opened) history.back();
      else history.replaceState(null, '', `#${page.dataset.view}`);
    }
    links[at]?.focus({ preventScroll: inDeck() });
  });
  addEventListener('resize', arrange);
  document.fonts?.ready.then(arrange);

  // ---- The opening, once a visit. The grid opens out softly from its middle, each photograph easing forward into place. ----
  async function opening() {
    const near = links.filter((a) => a.getBoundingClientRect().top < innerHeight);
    wall.style.visibility = 'hidden';
    await Promise.race([Promise.all(near.map((a) => a.querySelector('img').decode().catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]);
    wall.style.visibility = '';
    if (view !== all || box.open || inDeck()) return;
    const cx = innerWidth / 2;
    const cy = (shelf.getBoundingClientRect().bottom + Math.min(innerHeight, wall.getBoundingClientRect().bottom)) / 2;
    const moves = near.flatMap((a) => {
      const r = a.getBoundingClientRect();
      const x = cx - r.x - r.width / 2;
      const y = cy - r.y - r.height / 2;
      const delay = 900 * Math.min(1, Math.hypot(x / cx, y / cy) / 1.4); // the middle first, the corners last
      return [
        a.animate([{ transform: `translate(${x * 0.07}px, ${y * 0.07}px) scale(.9)` }, { transform: 'none' }], { duration: 2200, delay, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }),
        a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1500, delay, easing: 'ease-in-out', fill: 'backwards' }),
      ];
    });
    // Anything the visitor does ends it.
    const end = () => moves.forEach((m) => m.finish());
    const signs = ['pointerdown', 'wheel', 'keydown', 'resize'];
    signs.forEach((t) => addEventListener(t, end, { once: true, passive: true }));
    await Promise.allSettled(moves.map((m) => m.finished));
    signs.forEach((t) => removeEventListener(t, end));
  }
  let seen = calm;
  try { seen ||= sessionStorage.getItem('photo-opening'); sessionStorage.setItem('photo-opening', '1'); } catch { /* It plays each time. */ }
  if (!seen && view === all && !inDeck()) opening();
}
