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
// The slow drawing above the name: a click holds it still, another lets it go on.
document.querySelector('.stage')?.addEventListener('click', (e) => {
  const b = e.currentTarget;
  b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
});
