// The Essays page: one list for everything or for one topic, chosen by the address as on the Photographs page.
// writing.html is everything, newest first; #work-and-people is a topic. Without JavaScript each topic stands under its
// own heading. On an essay's own page only the row of topics is here.
{
  const names = document.querySelector('.shelf nav');
  // On a phone the names scroll sideways; the current one is brought into view.
  const reveal = () => {
    const a = names.querySelector('[aria-current]');
    if (a) names.scrollLeft = a.offsetLeft - names.offsetLeft - 60;
  };
  const sets = [...document.querySelectorAll('.topic')].map((s) => ({ id: s.id, rows: [...s.querySelectorAll('.titles > li')] }));
  if (sets.length) {
    const all = { id: '', rows: sets.flatMap((s) => s.rows).sort((a, b) => a.dataset.at - b.dataset.at) };
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const list = document.createElement('ul');
    let view;
    list.className = 'titles';
    document.querySelector('.shelf').after(list);
    document.body.classList.add('js');
    const follow = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      const to = sets.find((s) => s.id === id) ?? all;
      if (to === view) return;
      const start = !view;
      view = to;
      list.replaceChildren(...view.rows);
      names.querySelectorAll('a').forEach((a) => {
        if (a.hash.slice(1) === view.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      reveal();
      if (start) return;
      scrollTo(0, 0);
      if (!calm) list.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
    };
    addEventListener('popstate', follow);
    follow();
  }
  reveal();
  document.fonts?.ready.then(reveal);
}
