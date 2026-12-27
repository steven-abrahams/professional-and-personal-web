// Moves along the timeline. Without JavaScript it is a plain strip that scrolls sideways.
{
  const strip = document.querySelector('.strip');
  const frames = [...strip.children];
  const marks = [...document.querySelectorAll('.years a')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 0;
  const last = frames.length - 1;
  const room = () => strip.scrollWidth - strip.clientWidth;
  const go = (i) => strip.scrollTo({ left: (Math.max(0, Math.min(last, i)) / last) * room(), behavior: calm ? 'auto' : 'smooth' });
  const mark = () => {
    at = Math.round((strip.scrollLeft / (room() || 1)) * last);
    marks.forEach((m, i) => (i === at ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current')));
  };
  marks.forEach((m, i) => m.addEventListener('click', (e) => { e.preventDefault(); go(i); }));
  document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => go(at + Number(b.dataset.step))));
  strip.addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  mark();
  if (!calm && 'IntersectionObserver' in window) {
    strip.classList.add('waiting');
    const eye = new IntersectionObserver((seen) => seen.forEach((s) => { if (s.isIntersecting) { s.target.classList.add('seen'); eye.unobserve(s.target); } }), { threshold: 0.35 });
    frames.forEach((f) => eye.observe(f));
  }
}
