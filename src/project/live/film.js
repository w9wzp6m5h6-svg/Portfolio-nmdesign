/**
 * Film d'une étude de cas (Azuréa) : vraie vidéo, chargée seulement quand le bloc
 * est à l'écran, en pause hors écran, bouton lecture/pause (WCAG 2.2.2).
 * Mouvement réduit ou économie de données : l'image du film, lecture au clic.
 */
import { env } from '../../core/env.js';

export function mountFilm(block) {
  const video = block.querySelector('video');
  const btn = block.querySelector('[data-film-toggle]');
  const conn = navigator.connection;
  const quiet = env.reducedMotion || Boolean(conn?.saveData);
  const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"') !== '';
  let userPaused = quiet;
  let visible = false;

  const label = () => {
    const playing = !video.paused;
    btn.textContent = playing ? 'Pause' : 'Lire le film';
    btn.setAttribute('aria-pressed', String(!playing));
  };
  const load = () => { if (!video.getAttribute('src')) { video.src = mp4 ? video.dataset.mp4 : video.dataset.webm; video.load(); } };
  const play = () => { load(); video.play().then(() => block.classList.add('is-playing'), label); };

  video.addEventListener('playing', () => { block.classList.add('is-playing'); label(); });
  video.addEventListener('pause', label);
  btn.addEventListener('click', () => {
    if (video.paused) { userPaused = false; play(); } else { userPaused = true; video.pause(); }
  });
  label();

  return {
    start() { visible = true; if (!userPaused) play(); },
    stop() { visible = false; video.pause(); },
    destroy() { video.pause(); video.removeAttribute('src'); video.load(); },
    get visible() { return visible; },
  };
}
