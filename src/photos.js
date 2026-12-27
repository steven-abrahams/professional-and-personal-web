// Opens photographs full screen. Without JavaScript the links open the image file.
// Each photograph has its own address, photographs.html#name, where the name is the link's id.
{
  const links = [...document.querySelectorAll('.wall a')];
  const box = document.getElementById('viewer');
  const pic = box.querySelector('img');
  const label = box.querySelector('p');
  let at = 0;
  const named = () => links.findIndex((a) => a.id === location.hash.slice(1));
  const show = (i) => {
    at = (i + links.length) % links.length;
    pic.src = links[at].href;
    pic.alt = links[at].querySelector('img').alt;
    label.textContent = links[at].querySelector('.caption')?.textContent || '';
  };
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    show(i);
    history.pushState({ opened: true }, '', `#${a.id}`);
    box.showModal();
  }));
  // Moving between photographs replaces the address, so Back always leaves the full-screen view.
  const go = (step) => {
    show(at + step);
    history.replaceState(history.state, '', `#${links[at].id}`);
  };
  box.addEventListener('click', (e) => {
    if (e.target.dataset.go) go(Number(e.target.dataset.go));
    else if ('close' in e.target.dataset || e.target === box) box.close();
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
  // The address decides what is open: on arrival, and on Back and Forward.
  const follow = () => {
    const i = named();
    if (i < 0) return box.close();
    show(i);
    if (!box.open) box.showModal();
  };
  addEventListener('popstate', follow);
  follow();
  // Closing goes back to the page as it was, or only clears the address if the visitor arrived at the photograph.
  box.addEventListener('close', () => {
    if (named() >= 0) {
      if (history.state?.opened) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    links[at].focus();
  });
}
