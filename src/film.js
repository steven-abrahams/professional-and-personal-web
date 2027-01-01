// RiRi's film of things being made. It starts by itself, without sound, unless the visitor asks for less motion or less data.
// Each button under it loops its own part of the film. Without JavaScript the film has the browser's own controls.
{
  const film = document.querySelector('.film video'), button = document.querySelector('.film button');
  const row = document.querySelector('.scenes'), scenes = [...row.querySelectorAll('button')];
  let now = scenes[0];
  const play = () => film.play().catch(() => {});
  const label = () => { button.textContent = film.paused ? 'Play' : 'Pause'; };
  const start = () => { film.currentTime = Number(now.dataset.from); };
  film.controls = false;
  button.hidden = row.hidden = false;
  film.addEventListener('play', label);
  film.addEventListener('pause', label);
  film.addEventListener('timeupdate', () => { if (film.currentTime >= Number(now.dataset.to) || film.currentTime < Number(now.dataset.from) - .5) start(); });
  button.addEventListener('click', () => film.paused ? play() : film.pause());
  for (const scene of scenes) scene.addEventListener('click', () => {
    now = scene;
    for (const s of scenes) s.setAttribute('aria-pressed', s === now);
    start();
    play();
  });
  label();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) play();
}
