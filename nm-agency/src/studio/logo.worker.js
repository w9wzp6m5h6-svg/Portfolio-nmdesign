/* Calcul du maillage du logo hors du fil principal (la page et la barre de chargement restent fluides). */
import { buildLogoArrays } from './logoField.js';

self.onmessage = ({ data: { pixels, w, h, opts } }) => {
  try {
    const r = buildLogoArrays(pixels, w, h, 4, opts);
    self.postMessage(r, [r.position.buffer, r.normal.buffer, r.index.buffer]);
  } catch (err) {
    self.postMessage({ error: String(err && err.message || err) });
  }
};
