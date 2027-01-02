// The 404 page: the photographs fade, one into the next, about every five seconds.
// Without JavaScript, or with reduced motion, they stand as a grid instead.
// Resting the pointer on the slideshow, or tabbing into it, holds it still.
{
  document.body.classList.add('js');
  const show = document.querySelector('.slideshow');
  const caption = document.querySelector('.slide-caption');
  if (show) {
    const slides = [...show.children];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
    let at = 0;
    let held = false;
    slides[0].classList.add('on');
    show.addEventListener('pointerenter', () => { held = true; });
    show.addEventListener('pointerleave', () => { held = false; });
    show.addEventListener('focusin', () => { held = true; });
    show.addEventListener('focusout', () => { held = false; });
    if (!calm && slides.length > 1) {
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      (async () => {
        for (;;) {
          await wait(5000);
          while (held || document.hidden) await wait(300);
          slides[at].classList.remove('on');
          at = (at + 1) % slides.length;
          slides[at].classList.add('on');
          if (caption) caption.textContent = slides[at].dataset.title ?? '';
        }
      })();
    }
  }
}
