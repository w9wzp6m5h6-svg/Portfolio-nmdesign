/**
 * Logo NM Agency en volume : lecture du dessin (brand/nm-agency-logo-layers.png), calcul du maillage
 * dans un Worker (logo.worker.js → logoField.js), puis géométrie three.js prête pour le chrome.
 * Le pas de la grille règle la finesse selon le niveau de qualité (2 px ordinateur, 4 px téléphone).
 * Sans Worker (ancien navigateur, politique de sécurité), le même calcul s'exécute sur la page.
 */
import * as THREE from 'three';
import { buildLogoArrays } from './logoField.js';

async function readPixels(url) {
  const blob = await fetch(url).then((r) => { if (!r.ok) throw new Error('logo ' + r.status); return r.blob(); });
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bmp.width, bmp.height) : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const { data } = ctx.getImageData(0, 0, bmp.width, bmp.height);
  bmp.close?.();
  return { pixels: data, w: c.width, h: c.height };
}

function inWorker(pixels, w, h, opts) {
  return new Promise((resolve, reject) => {
    let worker;
    try { worker = new Worker(new URL('./logo.worker.js', import.meta.url), { type: 'module' }); } catch (err) { reject(err); return; }
    const done = (fn, v) => { worker.terminate(); fn(v); };
    worker.onmessage = ({ data }) => (data.error ? done(reject, new Error(data.error)) : done(resolve, data));
    worker.onerror = (e) => { e.preventDefault?.(); done(reject, new Error('worker')); };
    worker.postMessage({ pixels, w, h, opts }, [pixels.buffer]);
  });
}

export async function loadLogoGeometry(url, opts) {
  const { pixels, w, h } = await readPixels(url);
  let r;
  try { r = await inWorker(new Uint8ClampedArray(pixels), w, h, opts); } catch { r = buildLogoArrays(pixels, w, h, 4, opts); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(r.position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(r.normal, 3));
  geo.setIndex(new THREE.BufferAttribute(r.index, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { geometry: geo, size: r.size };
}
