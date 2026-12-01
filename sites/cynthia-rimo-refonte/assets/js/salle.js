/* La salle — exposition en 3D.
   Anneau (16 œuvres) ou arc (petite collection), ressort critique sans rebond,
   glisser + inertie, molette, clavier. Toutes les œuvres ont le même poids visuel
   et partagent une ligne des regards ; l’horizon passe sous les œuvres.
   Salle(racine, oeuvres, { lienAchat(o), prix(o), statut(o), depart, ouvrir(o, img) }) → { definir(oeuvres), versIndice(i), detruire() }
   prix et statut viennent de Shopify quand la boutique est connectée, sinon de data.js. */
(function () {
  "use strict";
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pad = n => String(n).padStart(2, "0");
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));

  window.Salle = function (racine, oeuvres, options) {
    const ac = new AbortController(), sig = { signal: ac.signal };
    const scene = racine.querySelector(".salle__scene"), cartel = racine.querySelector(".cartel");
    const prec = racine.querySelector("[data-pas='-1']"), suiv = racine.querySelector("[data-pas='1']");
    const barre = racine.querySelector(".salle__progres i");
    const c = s => cartel.querySelector(`[data-c='${s}']`);
    const mobile = matchMedia("(max-width:800px)");
    const prixDe = o => options.prix ? options.prix(o) : o.prix, statutDe = o => options.statut ? options.statut(o) : o.statut;
    let T = [], liste = [], n = 0, places = 10, anneau = true, angle = 36;
    let W = 0, H = 0, pas = 300, pos = 0, cible = 0, vit = 0, raf = 0, dernier = 0, courant = -1, tire = null, bouge = false, histo = [], intro = false;

    function construire(nouvelles) {
      liste = nouvelles.slice(); n = liste.length; places = Math.max(n, 10); anneau = n >= 10; angle = 360 / places;
      scene.textContent = ""; courant = -1;
      T = liste.map((o, i) => {
        const a = document.createElement("a");
        a.className = "toile"; a.href = "#oeuvre-" + o.slug; a.dataset.i = i; a.draggable = false;
        a.setAttribute("aria-label", "Voir " + o.titre + ", " + (statutDe(o) === "vendu" ? "vendu" : prixDe(o)));
        const im = new Image(); im.src = o.image.vignette; im.alt = ""; im.decoding = "async"; im.draggable = false;
        const brume = document.createElement("i"); brume.className = "toile__brume";
        a.append(im, brume); scene.append(a);
        return { a, im, brume, o, asp: o.image.l / o.image.h, z: null, op: -1, hd: false };
      });
      pos = cible = anneau ? 0 : 0; vit = 0;
      mettreEnPlace(); hud(true);
    }

    function mettreEnPlace() {
      const r = racine.getBoundingClientRect(); W = r.width; H = r.height; const mob = mobile.matches;
      if (!W || !H) return;
      pas = mob ? W * .42 : Math.min(W * .28, 360);
      const cs = getComputedStyle(racine), bande = mob ? 236 : 200, haut = mob ? 84 : 72;
      const rayon = mob ? 420 : Math.max(W < 1100 ? 660 : 560, Math.min(W * .66, 900));
      const P = parseFloat(cs.perspective) || 1700, k = P / Math.max(260, P - rayon);
      const y0 = parseFloat((cs.perspectiveOrigin || "").split(" ")[1]) || H * .42;
      const yc = haut + (H - bande - haut) / 2, cy = y0 + (yc - y0) / k;
      const hM = (H - bande - haut - 28) / k, wM = Math.min(.8 * 2 * Math.PI * rayon / places, W * (mob ? .74 : .8) / k), A = hM * hM * .8;
      const horizon = Math.min(H - bande + 24, yc + hM * k / 2 + 30), horizonS = y0 + (horizon - y0) / k;
      T.forEach((t, i) => {
        let w = Math.sqrt(A * t.asp), h = Math.sqrt(A / t.asp);
        if (h > hM) { h = hM; w = h * t.asp } if (w > wM) { w = wM; h = w / t.asp }
        const s = t.a.style;
        s.width = w + "px"; s.height = h + "px"; s.top = (cy - h / 2) + "px"; s.marginLeft = (-w / 2) + "px";
        s.transform = "rotateY(" + (i * angle) + "deg) translateZ(" + rayon + "px)";
        s.setProperty("--reflet", Math.max(8, 2 * (horizonS - (cy + h / 2))) + "px");
      });
      racine.style.setProperty("--regard", yc + "px");
      racine.style.setProperty("--horizon", horizon + "px");
      dessiner();
    }

    const indice = v => anneau ? ((Math.round(v) % n) + n) % n : cl(Math.round(v), 0, n - 1);
    function distance(i) { if (!anneau) return Math.abs(i - pos); const d = ((i - pos) % places + places) % places; return Math.min(d, places - d) }

    function dessiner() {
      scene.style.transform = "rotateY(" + (-pos * angle) + "deg)";
      for (let i = 0; i < n; i++) {
        const t = T[i], d = distance(i), z = 100 - Math.round(d);
        if (t.z !== z) { t.z = z; t.a.style.zIndex = z }
        const o = Math.min(.6, d * (.07 + d * .04));
        if (Math.abs(o - t.op) > .004) { t.op = o; t.brume.style.opacity = o }
        const face = d < .5;
        if (t.face !== face) { t.face = face; t.a.setAttribute("aria-current", String(face)); t.a.tabIndex = face ? 0 : -1 }
      }
    }

    function hud(force) {
      if (!n) return;
      const p = anneau ? (((pos % n) + n) % n + 1) / n : (n > 1 ? (cl(pos, 0, n - 1) + 1) / n : 1);
      barre.style.transform = "scaleX(" + cl(p, 1 / n, 1) + ")";
      const i = indice(tire ? pos : cible);
      if (i === courant && !force) return;
      courant = i; const o = liste[i], t = T[i];
      c("num").textContent = pad(i + 1) + " / " + pad(n);
      c("titre").textContent = o.titre;
      c("meta").textContent = o.dimensions + " · " + o.technique;
      c("prix").textContent = statutDe(o) === "vendu" ? "Vendu" : prixDe(o);
      const voir = c("voir"); voir.href = "#oeuvre-" + o.slug;
      const achat = c("achat"), lien = options.lienAchat(o);
      achat.hidden = !lien; if (lien) { achat.textContent = lien.label; if (lien.href) { achat.href = lien.href; achat.target = "_blank"; achat.rel = "noopener" } else { achat.removeAttribute("href"); achat.removeAttribute("target") } achat.dataset.slug = o.slug }
      if (!anneau) { prec.disabled = i === 0; suiv.disabled = i === n - 1 } else { prec.disabled = suiv.disabled = false }
      if (!t.hd) { t.hd = true; const hd = new Image(); hd.src = o.image.src; hd.decode?.().then(() => { t.im.src = o.image.src }).catch(() => {}) }
      if (!reduit && !force) { cartel.classList.remove("change"); void cartel.offsetWidth; cartel.classList.add("change") }
    }

    function etape(now) {
      raf = 0; const dt = Math.min((now - dernier) / 1000 || .016, .05); dernier = now; let encore = false;
      if (!tire) {
        if (reduit) { pos = cible; vit = 0 }
        else { const w = 7, k = w * w, cc = 2 * w; let reste = dt; while (reste > 1e-6) { const h = Math.min(reste, 1 / 240); vit += ((cible - pos) * k - vit * cc) * h; pos += vit * h; reste -= h } }
        if (Math.abs(cible - pos) > .0006 || Math.abs(vit) > .003) encore = true; else { pos = cible; vit = 0 }
      } else encore = true;
      dessiner(); hud(); if (encore) reveil();
    }
    function reveil() { if (!raf) { dernier = performance.now(); raf = requestAnimationFrame(etape) } }
    function aller(d) { cible = anneau ? Math.round(cible) + d : cl(Math.round(cible) + d, 0, n - 1); reveil() }
    function versIndice(i) { if (anneau) { let d = ((i - Math.round(cible)) % n + n) % n; if (d > n / 2) d -= n; cible = Math.round(cible) + d } else cible = i; reveil() }

    // Glisser + inertie
    racine.addEventListener("pointerdown", e => {
      if (e.button > 0 || e.target.closest(".cartel,.salle__nav")) return;
      tire = { x: e.clientX, p: pos, id: e.pointerId }; bouge = false; histo = [[e.clientX, performance.now()]];
    }, sig);
    racine.addEventListener("pointermove", e => {
      if (!tire || e.pointerId !== tire.id) return; const dx = e.clientX - tire.x;
      if (!bouge && Math.abs(dx) > 10) { bouge = true; tire.x = e.clientX; tire.p = pos; histo = [[e.clientX, performance.now()]]; try { racine.setPointerCapture(e.pointerId) } catch (x) {} racine.classList.add("tire"); return }
      if (bouge) { let p = tire.p - dx / (pas * .9); if (!anneau) p = cl(p, -.35, n - 1 + .35); pos = p; cible = pos; histo.push([e.clientX, performance.now()]); if (histo.length > 6) histo.shift(); reveil() }
    }, sig);
    const lacher = () => {
      if (!tire) return;
      if (bouge) {
        const a = histo[0], b = histo[histo.length - 1]; let v = 0;
        if (a && b && b[1] > a[1] && performance.now() - b[1] < 90) v = (b[0] - a[0]) / (b[1] - a[1]);
        const vi = cl(-v * 1000 / (pas * .9), -9, 9), r = Math.round(pos); let t = Math.round(pos + vi * .2);
        if (t === r && Math.abs(vi) > 1.3) t = r + (vi > 0 ? 1 : -1);
        cible = cl(t, r - 4, r + 4); if (!anneau) cible = cl(cible, 0, n - 1); vit = vi;
      }
      tire = null; racine.classList.remove("tire"); setTimeout(() => bouge = false, 0); reveil();
    };
    racine.addEventListener("pointerup", lacher, sig); racine.addEventListener("pointercancel", lacher, sig);

    // Clic : une œuvre de côté vient face à soi ; l’œuvre de face ouvre sa fiche
    racine.addEventListener("click", e => {
      const a = e.target.closest(".toile"); if (!a) return;
      if (bouge) { e.preventDefault(); return }
      const i = +a.dataset.i;
      if (i !== indice(cible)) { e.preventDefault(); versIndice(i); return }
      options.ouvrir && options.ouvrir(liste[i], T[i].im);
    }, sig);

    let attente = 0;
    racine.addEventListener("wheel", e => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0); if (!dx) return;
      e.preventDefault(); cible += dx / (pas * .9) * 1.2; if (!anneau) cible = cl(cible, 0, n - 1);
      clearTimeout(attente); attente = setTimeout(() => { cible = Math.round(cible); reveil() }, 140); reveil();
    }, { passive: false, signal: ac.signal });
    racine.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { e.preventDefault(); aller(1) }
      else if (e.key === "ArrowLeft") { e.preventDefault(); aller(-1) }
    }, sig);
    prec.addEventListener("click", () => aller(-1), sig);
    suiv.addEventListener("click", () => aller(1), sig);
    addEventListener("resize", mettreEnPlace, sig);

    // Arrivée : à la première apparition, la salle glisse jusqu’à la première œuvre
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !intro) { intro = true; if (!reduit) { pos = anneau ? -1.6 : -.9; dessiner() } reveil() }
    }), { threshold: .35 }) : null;
    io && io.observe(racine);

    construire(oeuvres);
    // Retour depuis une fiche : la salle s’ouvre directement sur l’œuvre quittée
    if (options.depart > 0 && options.depart < n) { intro = true; pos = cible = options.depart; dessiner(); hud(true) }

    return {
      definir(nouvelles) {
        if (reduit) { construire(nouvelles); return }
        racine.classList.add("change");
        setTimeout(() => { if (ac.signal.aborted) return; construire(nouvelles); pos = anneau ? -1 : -.6; dessiner(); requestAnimationFrame(() => { racine.classList.remove("change"); reveil() }) }, 260);
      },
      versIndice,
      detruire() { ac.abort(); io && io.disconnect(); cancelAnimationFrame(raf) },
    };
  };
})();
