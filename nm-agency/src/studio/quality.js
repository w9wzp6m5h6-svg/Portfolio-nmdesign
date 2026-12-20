/**
 * Qualité adaptative du plateau 3D.
 *
 * Trois niveaux, choisis au démarrage d'après l'appareil (ui/common.js → detectTier) :
 *   ULTRA        (high) ordinateur : reflet réel du sol, ombres 2048, poussière dense, logo le plus fin ;
 *   BALANCED     (mid)  tablette, petite carte graphique : ombres 1024, reflet simulé du logo ;
 *   PERFORMANCE  (low)  téléphone : sans ombres dynamiques, reflet simulé, logo allégé.
 *
 * Ensuite, la résolution de rendu suit le temps réel de chaque image (mesuré avec requestAnimationFrame,
 * jamais affiché à l'écran) : si l'appareil n'arrive plus à tenir la cadence visée, la résolution baisse
 * par paliers de 15 % jusqu'à un plancher qui garde le logo net ; si la marge revient, elle remonte.
 * Une remontée qui fait rechuter la cadence est annulée et n'est plus retentée (pas d'oscillation).
 */

export const LEVELS = { high: 'ULTRA', mid: 'BALANCED', low: 'PERFORMANCE' };
export const ALIASES = { ultra: 'high', balanced: 'mid', performance: 'low' };

/**
 * Régulateur de résolution. Ne touche à rien lui-même : il appelle onChange(dpr) et onFloor().
 *  dpr / min / max : densité de pixels de départ, plancher et plafond ;
 *  slowMs : temps d'image moyen au-delà duquel on est « en retard » (ex. 19 ms ≈ sous 52 images/s) ;
 *  fastMs : temps d'image moyen sous lequel on a de la marge.
 */
export function createGovernor({ dpr, min, max, slowMs, fastMs, onChange = () => {}, onFloor = () => {} }) {
  const N = 30;
  const buf = new Float32Array(N);
  let n = 0, k = 0, acc = 0;
  let warmUntil = 0, slowFor = 0, fastFor = 0, probeUntil = 0;
  let locked = false, floored = false;
  const s = { dpr, changes: 0, floor: false };
  const round = (v) => Math.round(v * 20) / 20; // paliers de 0,05

  const restart = (now, warm = 1000) => { n = 0; k = 0; acc = 0; slowFor = 0; fastFor = 0; warmUntil = now + warm; };
  const set = (v, now) => { s.dpr = v; s.changes++; onChange(v); restart(now); };

  return {
    state: s,
    /* À appeler après une pause (onglet caché, accueil hors écran) : l'écart de temps ne compte pas. */
    reset: (now) => restart(now),
    /* Un échantillon par image affichée : dt = temps écoulé depuis l'image précédente (ms). */
    sample(dt, now) {
      if (now < warmUntil) return;
      buf[k] = Math.min(dt, 100); k = (k + 1) % N; if (n < N) n++;
      acc += dt;
      // fenêtre : 30 images, ou au moins 6 images couvrant 1,5 s quand l'appareil est très lent
      if (n < N && !(n >= 6 && acc >= 1500)) return;
      let sum = 0; for (let i = 0; i < n; i++) sum += buf[i];
      const mean = sum / n;
      if (mean > slowMs) { slowFor += dt; fastFor = 0; } else { slowFor = 0; fastFor = mean < fastMs ? fastFor + dt : 0; }

      if (slowFor >= 1200) {
        if (now < probeUntil) locked = true; // la dernière remontée était de trop : on n'y revient plus
        probeUntil = 0;
        if (s.dpr > min + 0.001) set(Math.max(min, round(s.dpr * 0.85)), now);
        else if (!floored) { floored = true; s.floor = true; onFloor(); restart(now, 1500); }
        else slowFor = 0;
      } else if (fastFor >= 6000 && !locked && s.dpr < max - 0.001) {
        probeUntil = now + 4000;
        set(Math.min(max, round(s.dpr / 0.85)), now);
      }
    },
  };
}
