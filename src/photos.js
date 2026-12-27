// Opens photographs full screen. Without JavaScript the links open the image file.
{
  const links = [...document.querySelectorAll('.wall a')];
  const box = document.getElementById('viewer');
  const pic = box.querySelector('img');
  const label = box.querySelector('p');
  let at = 0;
  const show = (i) => {
    at = (i + links.length) % links.length;
    pic.src = links[at].href;
    pic.alt = links[at].querySelector('img').alt;
    label.textContent = links[at].dataset.title || '';
  };
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    show(i);
    box.showModal();
  }));
  box.addEventListener('click', (e) => {
    if (e.target.dataset.go) show(at + Number(e.target.dataset.go));
    else if ('close' in e.target.dataset || e.target === box) box.close();
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') show(at + 1);
    if (e.key === 'ArrowLeft') show(at - 1);
  });
  // Swipe left or right on a phone. A two-finger pinch is left alone.
  let from = null;
  box.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.clientX;
    const dy = e.changedTouches[0].clientY - from.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) show(at + (dx < 0 ? 1 : -1));
    from = null;
  });
  // A link from the home page names the photograph to open.
  const named = links.findIndex((a) => location.hash && a.getAttribute('href').startsWith(`img/${location.hash.slice(1)}-`));
  if (named >= 0) { show(named); box.showModal(); history.replaceState(null, '', location.pathname); }
  box.addEventListener('close', () => links[at].focus());
}
