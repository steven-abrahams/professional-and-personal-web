// The prints on the home page start as a neat stack and open out when they scroll into view.
// Without JavaScript, or with reduced motion, they are simply laid out.
{
  const table = document.querySelector('.prints');
  if (table && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const turns = [0, 1.6, -1.4, 2.2, -2, 1, -1.2, 2];
    [...table.children].forEach((a, i) => {
      a.style.setProperty('--x', `${table.clientWidth / 2 - a.offsetLeft - a.offsetWidth / 2}px`);
      a.style.setProperty('--y', `${table.clientHeight / 2 - a.offsetTop - a.offsetHeight / 2}px`);
      a.style.setProperty('--turn', `${turns[i % turns.length]}deg`);
      a.style.setProperty('--wait', `${i * 50}ms`);
      a.style.setProperty('--top', table.children.length - i);
    });
    table.classList.add('pile');
    new IntersectionObserver((seen, watch) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      watch.disconnect();
      table.classList.add('deal');
      table.classList.remove('pile');
      setTimeout(() => table.classList.remove('deal'), 50 * table.children.length + 1500);
    }, { threshold: 0.45 }).observe(table);
  }
}
// Beside the introduction, one picture fades in over the last, about every five seconds. Each is fetched shortly
// before its turn and shown only once it has loaded. A click on the picture, or on the slow drawing above the name, holds
// both still; another lets them go on.
{
  const stage = document.querySelector('.stage');
  const place = document.querySelector('.hero-photo');
  const held = () => stage.getAttribute('aria-pressed') === 'true';
  const hold = () => stage.setAttribute('aria-pressed', !held());
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  stage.addEventListener('click', hold);
  if (!calm) {
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    // Inside the template nothing is fetched; a copy made with importNode is.
    const first = place.querySelector('img');
    const set = [first, ...place.querySelector('template').content.children];
    place.addEventListener('click', hold);
    (async () => {
      let now = first;
      await now.decode().catch(() => {});
      for (let i = 1; set.length > 1; i++) {
        const next = document.importNode(set[i % set.length]);
        const [ready] = await Promise.all([next.decode().then(() => true, () => false), wait(3400)]);
        while (held() || document.hidden) await wait(300);
        if (!ready) continue;
        next.className = 'pass';
        now.after(next);
        await wait(1900);
        now.remove();
        now = next;
      }
    })();
  }
}
