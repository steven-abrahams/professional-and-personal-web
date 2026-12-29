// A project page's short film. It starts by itself, without sound, unless the visitor asks for less motion or less data.
// Without JavaScript it has the browser's own controls.
{
  const film = document.querySelector('.film video'), button = document.querySelector('.film button');
  film.controls = false;
  button.hidden = false;
  const label = () => { button.textContent = film.paused ? 'Play' : 'Pause'; };
  film.addEventListener('play', label);
  film.addEventListener('pause', label);
  button.addEventListener('click', () => film.paused ? film.play().catch(() => {}) : film.pause());
  label();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) film.play().catch(() => {});
}
