/* La traversée — l’entrée du Collectif Culotté, en 3D.
   Une salle rouge que l’on traverse en faisant défiler la page : les œuvres flottent à
   différentes profondeurs, la caméra avance entre elles, puis s’arrête devant le titre,
   qui se révèle lettre par lettre une fois les œuvres passées (aucun texte sur une image).
   - Uniquement des transformations CSS (GPU) ; l’image n’est calculée que quand la scène est visible.
   - Les œuvres lointaines ne se chargent qu’à l’approche de la caméra.
   - Mouvement réduit : pas de traversée, le titre est affiché d’emblée.
   Traversee(racine, { reduit }) → { detruire() } */
(function () {
  "use strict";
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const lisse = t => t * t * (3 - 2 * t);

  window.Traversee = function (racine, opts) {
    opts = opts || {};
    const ac = new AbortController(), sig = { signal: ac.signal };
    const camera = racine.querySelector(".col-entree__camera"), monde = racine.querySelector(".col-entree__monde");
    const barre = racine.querySelector(".col-entree__progres i");
    const flots = [...racine.querySelectorAll(".col-flot")].map(el => ({ el, z: parseFloat(el.style.getPropertyValue("--z")) || 0, img: el.querySelector("img"), charge: false, op: -1 }));
    const souris = matchMedia("(hover:hover) and (pointer:fine)").matches;
    const PROF = parseFloat(racine.dataset.profondeur) || 3600; // distance parcourue par la caméra
    let raf = 0, actif = false, visee = { x: 0, y: 0 }, cam = { x: 0, y: 0 };

    const charger = f => { if (!f.charge && f.img && f.img.dataset.src) { f.img.src = f.img.dataset.src; f.charge = true } };
    const progres = () => { const r = racine.getBoundingClientRect(), course = r.height - innerHeight; return course > 1 ? cl(-r.top / course, 0, 1) : 1 };

    function dessiner() {
      raf = 0;
      const q = opts.reduit ? 1 : progres();
      const avance = lisse(cl(q / .7, 0, 1)), z = avance * PROF;
      cam.x += (visee.x - cam.x) * .08; cam.y += (visee.y - cam.y) * .08;
      camera.style.transform = `rotateX(${cam.y.toFixed(3)}deg) rotateY(${cam.x.toFixed(3)}deg)`;
      monde.style.transform = `translate3d(0,0,${z.toFixed(1)}px)`;
      for (const f of flots) {
        const zr = f.z + z; // profondeur par rapport à l’écran : très négatif = au loin, proche de 0 = tout près
        if (zr > -3400 && zr < 450) charger(f);
        // les œuvres apparaissent au loin, grandissent en passant à côté de la caméra
        // (perspective de la scène : 900 px), puis s’effacent avant de la toucher
        const o = zr > 450 ? 0 : zr > 150 ? (450 - zr) / 300 : zr < -3000 ? 0 : zr < -2350 ? (3000 + zr) / 650 : 1;
        if (Math.abs(o - f.op) > .008) { f.op = o; f.el.style.opacity = o.toFixed(3); f.el.style.visibility = o < .01 ? "hidden" : "visible" }
      }
      const t = cl((q - .64) / .28, 0, 1); // le titre se révèle une fois toutes les œuvres passées
      racine.style.setProperty("--t", t.toFixed(3));
      racine.style.setProperty("--debut", (1 - cl(q / .08, 0, 1)).toFixed(3));
      racine.style.setProperty("--fin", cl((q - .84) / .14, 0, 1).toFixed(3));
      if (barre) barre.style.transform = `scaleX(${q.toFixed(4)})`;
      if (Math.abs(cam.x - visee.x) > .01 || Math.abs(cam.y - visee.y) > .01) demander();
    }
    function demander() { if (!raf && actif) raf = requestAnimationFrame(dessiner) }

    // Mouvement réduit : la salle est déjà traversée, le titre est affiché, aucune image n’est chargée
    if (opts.reduit) { racine.classList.add("col-entree--fixe"); dessiner(); return { detruire() { ac.abort() } } }

    const io = new IntersectionObserver(es => { actif = es[0].isIntersecting; if (actif) demander() }, { rootMargin: "120px 0px" });
    io.observe(racine);
    addEventListener("scroll", demander, { passive: true, signal: ac.signal });
    addEventListener("resize", demander, sig);
    if (souris) addEventListener("pointermove", e => { visee.x = (e.clientX / innerWidth - .5) * 5; visee.y = (e.clientY / innerHeight - .5) * -3.5; demander() }, { passive: true, signal: ac.signal });
    actif = true; dessiner();
    return { detruire() { ac.abort(); io.disconnect(); cancelAnimationFrame(raf) } };
  };
})();
