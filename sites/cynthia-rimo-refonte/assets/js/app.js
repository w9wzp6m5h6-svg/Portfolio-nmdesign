/* Cynthia Rimo — application (vanilla, sans dépendance).
   Routes par ancre : #accueil · #oeuvres · #oeuvre-<slug> · #collectif · #lempreinte · #contact
   Les anciennes ancres du site (#manifeste, #visiter, #o01…) mènent au bon endroit. */
(function () {
  "use strict";
  const D = window.CR, B = window.Boutique;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fin = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const vue = $("#vue"), tete = $("#tete");
  const OEUVRES = D.oeuvres, parSlug = new Map(OEUVRES.map(o => [o.slug, o]));
  const WA = "https://wa.me/" + D.contact.whatsapp;
  const EMAIL = D.contact.email, TEL = D.contact.telephone;
  const pad = n => String(n).padStart(2, "0");
  const store = { lire(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, ecrire(k, v) { try { localStorage.setItem(k, v) } catch (e) {} } };
  const wa = texte => WA + "?text=" + encodeURIComponent(texte);
  const mail = (sujet, corps) => "mailto:" + EMAIL + "?subject=" + encodeURIComponent(sujet) + (corps ? "&body=" + encodeURIComponent(corps) : "");
  const jour = (new Date().getDay() + 6) % 7;

  // Filtres du site d’origine (repris à l’identique)
  const FILTRES = [["p", "Prix", [["all", "Tous"], ["lt", "Moins de 400 €"], ["md", "400 à 800 €"], ["hi", "Plus de 800 €"]]], ["t", "Technique", [["all", "Toutes"], ["timbre", "Timbres"], ["bande", "BD"], ["huile", "Huile"], ["résine", "Résine"], ["sous-bocks", "Sous-bocks"]]], ["f", "Format", [["all", "Tous"], ["s", "Petit (jusqu’à 50 cm)"], ["m", "Moyen"], ["l", "Grand (100 cm et +)"]]]];
  const passe = (o, F) => (F.p === "all" || (F.p === "lt" ? o.prixValeur < 400 : F.p === "md" ? o.prixValeur >= 400 && o.prixValeur <= 800 : o.prixValeur > 800)) && (F.t === "all" || o.technique.toLowerCase().includes(F.t)) && (F.f === "all" || (F.f === "s" ? o.formatMax <= 50 : F.f === "m" ? o.formatMax > 50 && o.formatMax < 100 : o.formatMax >= 100));
  // « Voir chez moi » du site d’origine
  const MURS = ["#e9e4da", "#c9d1c4", "#e8c9c1", "#2b3a4a", "#1d1d1d"], NOMS_MURS = ["Blanc cassé", "Sauge", "Rose poudré", "Bleu nuit", "Anthracite"];
  const SUJETS = [["achat", "Achat d’une œuvre"], ["information", "Demande d’information"], ["projet", "Projet artistique"], ["creation", "Création personnalisée"], ["collectif", "Collectif Culotté"], ["galerie", "Galerie"], ["collaboration", "Collaboration"]];

  const etat = { col: "toutes", F: { p: "all", t: "all", f: "all" }, contact: null, retour: null };
  // Thème Shopify : sur les pages rendues par Shopify (mentions légales, recherche, 404…), le contenu est déjà là
  const SANS_SPA = !!window.CR_SANS_SPA;

  /* ---------- Boutique : statut, prix, achat ---------- */
  const shop = o => B.active ? B.produit(o.shopify) : null;
  const statut = o => { const p = shop(o); return p ? (p.dispo ? "disponible" : "vendu") : o.statut };
  // Montants Shopify au format du site : « 1 200 € » (centimes seulement s’il y en a)
  const montant = (n, devise) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: devise, minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  const prix = o => { const p = shop(o); return p ? montant(p.prix, p.devise) : o.prix };
  const valeur = o => { const p = shop(o); return p ? p.prix : o.prixValeur };
  const lienAchat = o => statut(o) === "vendu" ? null : (shop(o) ? { label: "Ajouter au panier", href: null } : { label: "Acquérir cette œuvre", href: o.whatsapp });
  const collectionsDe = o => D.collections.filter(c => c.oeuvres.includes(o.slug));
  const liste = col => col === "toutes" ? OEUVRES : (D.collections.find(c => c.slug === col) || { oeuvres: [] }).oeuvres.map(s => parSlug.get(s)).filter(Boolean);

  /* ---------- Sélection (♥) ---------- */
  const sel = new Set((() => {
    try { const v = JSON.parse(store.lire("cr-selection") || "null"); if (Array.isArray(v)) return v.filter(s => parSlug.has(s)); } catch (e) {}
    try { const v = JSON.parse(store.lire("rimo-sel") || "[]"); return v.map(i => OEUVRES[i] && OEUVRES[i].slug).filter(Boolean) } catch (e) { return [] } // ancien site
  })());
  function basculerSelection(slug) {
    sel.has(slug) ? sel.delete(slug) : sel.add(slug);
    store.ecrire("cr-selection", JSON.stringify([...sel]));
    $$(`[data-coeur="${slug}"]`).forEach(b => majCoeur(b));
    majSelection();
    toast(sel.has(slug) ? "Ajoutée à votre sélection" : "Retirée de votre sélection");
  }
  function majCoeur(b) { const on = sel.has(b.dataset.coeur); b.setAttribute("aria-pressed", String(on)); if (b.dataset.texte) b.textContent = on ? "♥ Dans ma sélection" : "♡ Ajouter à ma sélection" }
  function majSelection() {
    const nb = sel.size; $("#nb-selection").textContent = nb; $("#btn-selection").toggleAttribute("data-vide", !nb);
    const L = $("#selection-liste"), P = $("#selection-pied");
    if (!nb) { L.innerHTML = '<p class="vide">Aucune œuvre pour l’instant. Touchez le ♥ sur une œuvre pour l’ajouter.</p>'; P.innerHTML = ""; return }
    const items = [...sel].map(s => parSlug.get(s)), tot = items.filter(o => statut(o) !== "vendu").reduce((t, o) => t + valeur(o), 0), eur = n => n.toLocaleString("fr-FR") + " €";
    L.innerHTML = items.map(o => `<div class="ligne-oeuvre"><img src="${o.image.vignette}" alt=""><div><strong>${esc(o.titre)}</strong><span class="petit">${esc(o.dimensions)} · ${statut(o) === "vendu" ? "Vendu" : esc(prix(o))}</span></div><button type="button" data-retirer="${o.slug}" aria-label="Retirer ${esc(o.titre)} de ma sélection">Retirer</button></div>`).join("");
    const msg = "Bonjour, voici ma sélection à L’Empreinte :\n" + items.map(o => "• " + o.titre + " (" + o.dimensions + ", " + prix(o) + ")").join("\n") + "\nTotal : " + eur(tot) + "\nPouvez-vous me confirmer leur disponibilité ?";
    P.innerHTML = `<div class="total"><span>Total</span><span>${eur(tot)}</span></div><a class="btn btn--achat" href="${wa(msg)}" target="_blank" rel="noopener">Envoyer par WhatsApp</a>`;
  }

  /* ---------- Panier (Shopify uniquement) ---------- */
  function majPanier() {
    const b = $("#btn-panier"); b.hidden = !B.active; if (!B.active) return;
    const c = B.panier, nb = c ? c.totalQuantity : 0; $("#nb-panier").textContent = nb; b.toggleAttribute("data-vide", !nb);
    const L = $("#panier-liste"), P = $("#panier-pied");
    if (!c || !nb) { L.innerHTML = `<p class="vide">${B.erreur ? esc(B.erreur) : "Votre panier est vide."}</p>`; P.innerHTML = ""; return }
    L.innerHTML = c.lines.nodes.map(l => { const o = parSlug.get(l.merchandise.product.handle); return `<div class="ligne-oeuvre"><img src="${o ? o.image.vignette : ""}" alt=""><div><strong>${esc(o ? o.titre : l.merchandise.product.title)}</strong><span class="petit">${o ? esc(o.dimensions) : ""}</span></div><button type="button" data-ligne="${esc(l.id)}">Retirer</button></div>` }).join("");
    const t = c.cost.totalAmount;
    P.innerHTML = `<div class="total"><span>Total</span><span>${montant(+t.amount, t.currencyCode)}</span></div><button class="btn btn--achat" type="button" data-payer>Paiement sécurisé</button><p class="petit">Le paiement s’effectue sur la page sécurisée de Shopify.</p>`;
  }

  /* ---------- Composants ---------- */
  function carte(o, { coeur = true, tag = "li" } = {}) {
    const st = statut(o);
    return `<${tag} class="carte" data-slug="${o.slug}">
      <a class="carte__lien" href="#oeuvre-${o.slug}" data-vt>
        <span class="timbre-ombre"><span class="timbre"><span class="timbre-cadre"><img src="${o.image.vignette}" alt="${esc(o.image.alt)}" width="${o.image.l}" height="${o.image.h}" loading="lazy" decoding="async"></span></span></span>
        <span class="carte__infos"><span class="carte__titre">${esc(o.titre)}</span><span class="carte__meta">${esc(o.technique)} · ${esc(o.dimensions)}</span><span class="carte__prix">${st === "vendu" ? "Vendu" : esc(prix(o))}</span></span>
      </a>
      ${st === "vendu" ? '<span class="tampon" aria-hidden="true"><span>Vendu<small>L’Empreinte</small></span></span>' : ""}
      ${coeur ? `<button class="coeur" type="button" data-coeur="${o.slug}" aria-pressed="${sel.has(o.slug)}" aria-label="Ajouter ${esc(o.titre)} à ma sélection">♥</button>` : ""}
    </${tag}>`;
  }
  const horaires = () => `<table class="horaires"><tbody>${D.galerie.horaires.map((h, i) => `<tr class="${h.closed ? "ferme" : ""} ${i === jour ? "aujourdhui" : ""}"><td>${esc(h.day)}</td><td>${esc(h.hours)}</td></tr>`).join("")}</tbody></table>`;
  const aujourdhui = () => { const h = D.galerie.horaires[jour]; return h.day + " : " + h.hours };
  const coord = (label, valeur, extra = "") => `<div class="coord"><span class="label">${label}</span><strong>${valeur}</strong>${extra}</div>`;
  const railTete = (label, titre, lien) => `<div class="wrap section-tete"><div><p class="label" data-rv>${label}</p><h2 class="h2" data-rv-titre>${titre}</h2></div><div class="rail-nav">${lien || ""}<button class="rond" type="button" data-rail="-1" aria-label="Défiler vers la gauche">←</button><button class="rond" type="button" data-rail="1" aria-label="Défiler vers la droite">→</button></div></div>`;

  /* ---------- Collectif Culotté : contenus ----------
     data.js fournit la base ; sur la boutique, les contenus saisis dans Shopify (métaobjets
     « Collectif — présentation / projet / événement / artiste », voir layout/theme.liquid) la complètent. */
  const COL = (() => {
    const C = JSON.parse(JSON.stringify(D.collectif)), S = window.CR_COLLECTIF;
    if (S) {
      const p = S.presentation || {};
      ["vision", "identite", "actions"].forEach(k => { if (p[k]) C[k] = p[k] });
      if (p.mot) C.figure.mot = p.mot;
      // Projets et événements saisis dans Shopify : ils s’ajoutent à ceux déjà présentés (data.js)
      if (S.projets && S.projets.length) C.projets = (C.projets || []).concat(S.projets);
      if (S.evenements && S.evenements.length) C.evenements = (C.evenements || []).concat(S.evenements);
      if (S.artistes && S.artistes.length) C.membres = S.artistes;
    }
    const ordre = (a, b) => (+a.ordre || 0) - (+b.ordre || 0);
    // liens et images : seulement des adresses web (jamais javascript: ni autre schéma)
    const web = u => { u = String(u || "").trim(); return /^(https?:)?\/\//i.test(u) || /^(assets|\/)[\w\/.?=&%-]*$/.test(u) ? u : "" };
    C.projets = (C.projets || []).filter(p => p && p.titre).sort(ordre).map(p => Object.assign({}, p, { lien: web(p.lien), image: web(p.image) }));
    // Événements : début et fin (AAAA-MM-JJ) ; « date » (Shopify) vaut début
    const ISO = /^\d{4}-\d{2}-\d{2}$/;
    C.evenements = (C.evenements || []).filter(e => e && e.titre).map(e => {
      const debut = ISO.test(e.debut || "") ? e.debut : ISO.test(e.date || "") ? e.date : "", fin = debut && ISO.test(e.fin || "") && e.fin >= debut ? e.fin : "";
      return Object.assign({}, e, { lien: web(e.lien), image: web(e.image), debut, fin, date: debut });
    });
    C.membres = (C.membres || []).filter(m => m && m.nom).sort(ordre).map(m => Object.assign({}, m, { site: web(m.site), photo: web(m.photo), oeuvres: (m.oeuvres || []).map(web).filter(Boolean) }));
    return C;
  })();
  const urlCandidature = () => window.CR_BOUTIQUE ? (window.CR_RACINE || "/") + "pages/candidature" : "#candidature";
  const paragraphes = t => String(t || "").split(/\r?\n\s*\r?\n|\r?\n/).map(s => s.trim()).filter(Boolean).map(s => `<p>${esc(s)}</p>`).join("");
  const lienInstagram = v => { v = String(v || "").trim(); if (!v) return ""; return /^https?:\/\//i.test(v) ? v : "https://www.instagram.com/" + v.replace(/^@/, "").replace(/\/+$/, "") + "/" };
  function ficheArtiste(m, dlg) {
    if (!m || !dlg) return;
    const insta = lienInstagram(m.instagram), oeuvres = (m.oeuvres || []).filter(Boolean);
    $(".col-dialogue__corps", dlg).innerHTML = `
      <div class="col-fiche">
        ${m.photo ? `<span class="col-fiche__photo"><img src="${esc(m.photo)}" alt="${esc(m.nom)}"></span>` : ""}
        <div class="col-fiche__texte">
          ${m.discipline ? `<p class="label label--accent">${esc(m.discipline)}</p>` : ""}
          <h2 class="h2" id="col-artiste-nom">${esc(m.nom)}</h2>
          ${m.univers ? `<p class="voix col-fiche__univers">${esc(m.univers)}</p>` : ""}
          ${m.bio ? `<div class="prose">${paragraphes(m.bio)}</div>` : ""}
          ${insta || m.site ? `<div class="reseaux">${insta ? `<a class="btn btn--ligne" href="${esc(insta)}" target="_blank" rel="noopener">Instagram</a>` : ""}${m.site ? `<a class="btn btn--ligne" href="${esc(m.site)}" target="_blank" rel="noopener">Site</a>` : ""}</div>` : ""}
        </div>
      </div>
      ${oeuvres.length ? `<p class="label col-fiche__titre-oeuvres">Œuvres</p><ul class="col-fiche__oeuvres">${oeuvres.map(src => `<li><img src="${esc(src)}" alt="Œuvre de ${esc(m.nom)}" loading="lazy" decoding="async"></li>`).join("")}</ul>` : ""}`;
    dlg.showModal();
  }

  /* ---------- Candidature : les champs ----------
     Sur la boutique, ils sont envoyés par le formulaire de contact de Shopify (contact[…]) à l’adresse
     e-mail de la boutique ; hors Shopify, ils composent un e-mail prêt à envoyer. */
  const CHAMPS_CAND = [
    ["Vous", [
      { n: "Nom et prénom", id: "cand-nom", type: "text", requis: 1, auto: "name", max: 120 },
      { n: "email", label: "Adresse e-mail", id: "cand-email", type: "email", requis: 1, auto: "email", max: 160 },
      { n: "Discipline artistique", id: "cand-discipline", type: "text", requis: 1, max: 120, aide: "Par exemple : peinture, photographie, sculpture, illustration…" }]],
    ["Votre travail en ligne", [
      { n: "Instagram", id: "cand-instagram", type: "text", max: 120, aide: "@votrecompte ou l’adresse de votre profil" },
      { n: "Site ou portfolio", id: "cand-site", type: "url", max: 300, aide: "Adresse complète, commençant par https://" },
      { n: "Dossier artistique", id: "cand-dossier", type: "url", max: 300, aide: "Lien vers votre dossier ou vos photographies (Google Drive, WeTransfer, Dropbox…)" }]],
    ["Votre univers", [
      { n: "Présentation personnelle", id: "cand-presentation", type: "textarea", requis: 1, min: 30, max: 2000 },
      { n: "Démarche artistique", id: "cand-demarche", type: "textarea", requis: 1, min: 30, max: 2000 },
      { n: "Motivation pour rejoindre le collectif", id: "cand-motivation", type: "textarea", requis: 1, min: 30, max: 2000 }]],
  ];
  function formulaireHTML() {
    const champ = c => {
      const lab = c.label || c.n, attrs = `id="${c.id}" name="${esc(c.n)}" data-valider data-nom="${esc(lab)}"${c.requis ? " required" : ""}${c.min ? ` data-min="${c.min}"` : ""} maxlength="${c.max}" aria-describedby="${c.id}-erreur${c.aide ? ` ${c.id}-aide` : ""}"`;
      const entree = c.type === "textarea" ? `<textarea ${attrs} rows="5"></textarea>` : `<input type="${c.type}" ${attrs}${c.auto ? ` autocomplete="${c.auto}"` : ""}${c.type === "url" ? ' inputmode="url" placeholder="https://"' : ""}>`;
      return `<div class="champ"><label class="label" for="${c.id}">${esc(lab)}${c.requis ? ' <abbr title="obligatoire">*</abbr>' : ""}</label>${c.aide ? `<p class="petit cand__aide" id="${c.id}-aide">${esc(c.aide)}</p>` : ""}${entree}<p class="cand__erreur" id="${c.id}-erreur" role="alert"></p></div>`;
    };
    return `<form class="cand__form" id="candidature-form" data-mode="courriel" novalidate>
      ${CHAMPS_CAND.map(([g, l]) => `<fieldset><legend class="h3">${g}</legend>${l.map(champ).join("")}</fieldset>`).join("")}
      <div class="cand__piege" aria-hidden="true"><label>Ne pas remplir ce champ<input type="text" name="cand_site_confirmation" tabindex="-1" autocomplete="off"></label></div>
      <div class="cand__accord"><input type="checkbox" id="cand-accord" name="Consentement" value="Oui" required data-valider data-nom="Consentement" aria-describedby="cand-accord-erreur"><label for="cand-accord">J’accepte que ces informations soient transmises au Collectif Culotté pour étudier ma candidature.</label><p class="cand__erreur" id="cand-accord-erreur" role="alert"></p></div>
      <div class="cand__envoi"><button class="btn btn--achat" type="submit"><span>Envoyer ma candidature</span></button><p class="petit">* Champs obligatoires</p></div>
    </form>
    <div class="cand__merci" hidden tabindex="-1"><p class="label label--accent">Merci</p><h2 class="h2">Votre candidature est prête</h2><p class="lead">Votre messagerie s’est ouverte avec votre candidature, adressée à l’équipe du collectif : il ne vous reste qu’à l’envoyer.</p><p class="petit">Si rien ne s’est ouvert, écrivez à <a href="mailto:${esc(EMAIL)}">${esc(EMAIL)}</a>.</p><a class="lien lien--retour" href="#collectif">Retour au collectif</a></div>`;
  }
  // Validation, protection anti-robot, envoi : partagé par la page du site et la page Shopify
  function formulaireCandidature(form) {
    if (!form || form.dataset.pret) return; form.dataset.pret = "1";
    const champs = [...form.querySelectorAll("[data-valider]")];
    const dire = (el, t) => { const m = form.querySelector("#" + el.id + "-erreur"); if (m) m.textContent = t; el.setAttribute("aria-invalid", t ? "true" : "false") };
    const verifier = el => {
      const v = (el.value || "").trim();
      if (el.type === "checkbox") return el.required && !el.checked ? "Merci de cocher cette case pour envoyer votre candidature." : "";
      if (el.required && !v) return "Ce champ est nécessaire.";
      if (!v) return "";
      if (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Cette adresse e-mail ne semble pas valide.";
      if (el.type === "url" && !/^https?:\/\/[^\s/]+\.[^\s]{2,}/i.test(v)) return "Indiquez une adresse complète, commençant par https://";
      if (el.dataset.min && v.length < +el.dataset.min) return `Quelques mots de plus, s’il vous plaît (${el.dataset.min} caractères au minimum).`;
      return "";
    };
    champs.forEach(el => {
      el.addEventListener("blur", () => { if (el.type === "url" && el.value.trim() && !/^https?:\/\//i.test(el.value.trim()) && /\.[a-z]{2,}/i.test(el.value)) el.value = "https://" + el.value.trim(); dire(el, verifier(el)) });
      el.addEventListener(el.type === "checkbox" ? "change" : "input", () => { if (el.getAttribute("aria-invalid") === "true") dire(el, verifier(el)) });
    });
    // Un envoi refusé ici ne doit atteindre aucun autre script : l’anti-spam de Shopify (hCaptcha)
    // écoute aussi l’envoi et soumettrait sinon le formulaire malgré tout. D’où l’écoute en phase de capture.
    const bloquer = e => { e.preventDefault(); e.stopImmediatePropagation() };
    form.addEventListener("submit", e => {
      let premier = null;
      champs.forEach(el => { const t = verifier(el); dire(el, t); if (t && !premier) premier = el });
      if (premier) { bloquer(e); premier.focus(); return }
      const piege = form.querySelector(".cand__piege input");
      const merci = () => { const m = form.parentElement.querySelector(".cand__merci"); form.hidden = true; if (m) { m.hidden = false; m.focus({ preventScroll: true }); m.scrollIntoView({ block: "center", behavior: reduit ? "auto" : "smooth" }) } };
      if (piege && piege.value) { bloquer(e); merci(); return } // robot : rien n’est envoyé
      const bouton = form.querySelector("[type=submit]");
      if (form.dataset.mode === "courriel") {
        e.preventDefault();
        const val = id => (form.querySelector("#" + id) || {}).value || "";
        const lignes = CHAMPS_CAND.flatMap(([, l]) => l.map(c => `${c.label || c.n} : ${val(c.id).trim() || "—"}`));
        location.href = mail("Candidature au Collectif Culotté – " + val("cand-nom").trim(), "Bonjour,\n\nVoici ma candidature au Collectif Culotté.\n\n" + lignes.join("\n\n") + "\n\nJ’accepte que ces informations soient transmises au Collectif Culotté pour étudier ma candidature.");
        merci(); return;
      }
      // Boutique : envoi par le formulaire de contact de Shopify (protégé contre le spam par Shopify)
      if (bouton) {
        const s = bouton.querySelector("span"), texte = s && s.textContent;
        bouton.setAttribute("aria-disabled", "true"); if (s) s.textContent = "Envoi en cours…";
        // si la vérification anti-spam est abandonnée, le bouton redevient utilisable
        setTimeout(() => { if (bouton.isConnected) { bouton.removeAttribute("aria-disabled"); if (s) s.textContent = texte } }, 10000);
      }
    }, true);
  }

  /* ---------- VUES ---------- */
  const VUES = {
    accueil() {
      const cov = D.artiste.couverture, p = D.artiste.portrait, m = D.galerie.manifeste.lines, ev = D.galerie.reportage;
      const choix = ["pin-up", "cigarette-after-sex", "l-eau-a-la-bouche", "marilyn", "blanche-neige", "universal-heart", "a-la-sante-des-vivants", "hors-cadre"].map(s => parSlug.get(s));
      return `
      <section class="accueil-hero wrap" data-theme="mur">
        <h1 class="accueil-hero__nom geant" tabindex="-1" aria-label="Cynthia Rimo"><span class="ligne"><span>Cynthia</span></span><span class="ligne"><span>Rimo</span></span></h1>
        <div class="accueil-hero__toile"><figure><img src="${cov.src}" alt="${esc(cov.alt)}" width="${cov.l}" height="${cov.h}" fetchpriority="high"></figure></div>
        <div class="accueil-hero__bas">
          <ul class="roles" aria-label="Ses activités">${D.artiste.roles.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
          <div class="accueil-hero__accroche"><p class="voix">${esc(D.artiste.accroche)}</p>
            <div class="accueil-hero__actions"><a class="btn" href="#oeuvres">Découvrir les œuvres</a><a class="lien" href="#lempreinte">Visiter la galerie</a></div></div>
        </div>
      </section>
      <section class="section wrap" data-theme="mur" id="artiste">
        <div class="artiste">
          <figure class="artiste__portrait" data-rv><img src="${p.vignette}" alt="${esc(p.alt)}" width="1000" height="1299" loading="lazy" decoding="async"></figure>
          <div class="artiste__texte">
            <p class="label" data-rv>${esc(D.artiste.roles[0])}</p>
            <h2 class="h2" data-rv-titre>${esc(D.artiste.nom)}</h2>
            <div class="prose" data-rv style="margin-top:30px">${D.artiste.bio.map(t => `<p>${esc(t)}</p>`).join("")}</div>
            <ul class="matieres" data-rv aria-label="Ses matières">${D.artiste.matieres.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
            <a class="lien" href="#oeuvres" data-rv>Voir ses œuvres</a>
          </div>
        </div>
      </section>
      <section class="univers" aria-label="Ses univers">
        <a class="porte porte--oeuvres wrap" data-theme="mur2" href="#oeuvres">
          <span class="porte__texte"><span class="label">Galerie &amp; boutique</span><span class="h1">Les œuvres</span><span class="lead">${OEUVRES.length} œuvres originales · collections ${D.collections.map(c => esc(c.nom).replace(/ /g, "&nbsp;")).join(" et ")}</span></span>
          <span class="porte__visuel" aria-hidden="true">${["culottee", "wonder-minnie", "rouge-liberte"].map(s => `<img src="${parSlug.get(s).image.vignette}" alt="" loading="lazy">`).join("")}</span>
          <span class="porte__fleche" aria-hidden="true">→</span>
        </a>
        <a class="porte porte--collectif wrap" data-theme="cerise" href="#collectif">
          <span class="porte__texte"><span class="label">Le collectif</span><span class="h1">Collectif Culotté</span><span class="lead">Présidé par Cynthia Rimo.</span></span>
          <span class="porte__mot" aria-hidden="true">Culotté</span>
          <span class="porte__fleche" aria-hidden="true">→</span>
        </a>
        <a class="porte porte--empreinte wrap" data-theme="nuit" href="#lempreinte">
          <span class="porte__texte"><span class="label">La galerie · Valbonne</span><span class="h1">L’Empreinte</span><span class="lead">Art Gallery, ${esc(D.galerie.adresse[0])}. Dirigée par Cynthia Rimo.</span></span>
          <span class="porte__visuel" aria-hidden="true"><img src="${ev.heroImg.vignette}" alt="" loading="lazy"><img src="${D.galerie.logo.src}" alt="" loading="lazy"></span>
          <span class="porte__fleche" aria-hidden="true">→</span>
        </a>
      </section>
      <section class="section" data-theme="mur">
        ${railTete("Œuvres originales", "À découvrir", '<a class="lien" href="#oeuvres">Toutes les œuvres</a>')}
        <ul class="rail" data-rail-liste>${choix.map(o => carte(o)).join("")}</ul>
      </section>
      <section class="section wrap citation" data-theme="nuit">
        <p class="label" data-rv>${esc(D.galerie.manifeste.label)} · L’Empreinte</p>
        <blockquote class="h2" data-rv-titre>${esc(m[0].text).replace(/\n/g, "<br>")}<span class="voix">${esc(m[2].text)}</span></blockquote>
        <a class="lien" href="#lempreinte" data-rv>Lire le manifeste</a>
      </section>
      <section class="section wrap" data-theme="mur2">
        <div class="visite-bandeau">
          <div class="visite-bandeau__adresse"><p class="label" data-rv>Visiter la galerie</p><address data-rv>${D.galerie.adresse.map(esc).join("<br>")}</address></div>
          <div class="visite-bandeau__jour" data-rv><p class="label">Aujourd’hui</p><strong>${esc(aujourdhui())}</strong></div>
          <div class="visite-bandeau__action" data-rv><a class="btn btn--ligne" href="${esc(D.galerie.maps.href)}" target="_blank" rel="noopener">${esc(D.galerie.maps.label)}</a></div>
        </div>
      </section>`;
    },

    oeuvres() {
      const dispo = OEUVRES.filter(o => statut(o) !== "vendu").length;
      const resume = dispo === OEUVRES.length ? D.boutique.label : `${OEUVRES.length} œuvres · ${dispo} disponible${dispo > 1 ? "s" : ""}`;
      const onglet = (slug, nom, nb) => `<button class="onglet" type="button" role="tab" aria-selected="${etat.col === slug}" data-col="${slug}">${esc(nom)}<sup>${nb}</sup></button>`;
      return `
      <section class="page-tete wrap" data-theme="mur">
        <p class="label">Galerie &amp; boutique</p>
        <h1 class="h1" tabindex="-1">Les œuvres</h1>
        <p class="lead">${esc(resume)}</p>
      </section>
      <section class="wrap" data-theme="mur">
        <div class="collections-onglets" role="tablist" aria-label="Collections">${onglet("toutes", "Toutes les œuvres", OEUVRES.length)}${D.collections.map(c => onglet(c.slug, c.nom, c.oeuvres.length)).join("")}</div>
        <p class="collection-resume" id="col-resume"></p>
      </section>
      <section data-theme="mur2" style="margin-top:28px">
        <div class="salle" id="salle" tabindex="0" role="region" aria-roledescription="carrousel" aria-label="Œuvres de Cynthia Rimo : faites glisser ou utilisez les flèches du clavier">
          <div class="salle__mur"></div><div class="salle__sol"></div><div class="salle__scene"></div>
          <div class="salle__nav"><button class="rond" type="button" data-pas="-1" aria-label="Œuvre précédente">←</button><button class="rond" type="button" data-pas="1" aria-label="Œuvre suivante">→</button></div>
          <div class="cartel"><p class="label" data-c="num"></p><h2 class="h3" data-c="titre"></h2><p class="cartel__meta" data-c="meta"></p><p class="cartel__prix" data-c="prix"></p>
            <div class="cartel__actions"><a class="btn btn--ligne" data-c="voir" href="#oeuvres" data-vt-salle>Voir l’œuvre</a><a class="btn btn--achat" data-c="achat" data-achat>Acquérir cette œuvre</a></div></div>
          <div class="salle__progres"><i></i></div>
        </div>
      </section>
      <section class="section wrap" data-theme="mur" id="boutique">
        <div class="section-tete"><div><p class="label" data-rv>Trouver mon œuvre</p><h2 class="h2" data-rv-titre>Filtrer</h2></div></div>
        <div class="filtres" id="filtres">${FILTRES.map(g => `<div class="filtre" role="group" aria-label="${g[1]}"><span>${g[1]}</span>${g[2].map(o => `<button class="puce" type="button" data-g="${g[0]}" data-v="${o[0]}" aria-pressed="${etat.F[g[0]] === o[0]}">${esc(o[1])}</button>`).join("")}</div>`).join("")}</div>
        <p class="label compte" id="compte" aria-live="polite"></p>
        <ul class="grille" id="grille"></ul>
        <div class="section-tete" style="margin:clamp(64px,7vw,110px) 0 0"><div><p class="label">Catalogue complet</p><p class="lead" style="margin-top:12px">Recevez le catalogue des œuvres de Cynthia Rimo.</p></div>
          <div class="accueil-hero__actions"><a class="btn btn--achat" href="${esc(D.boutique.catalogue.href)}" target="_blank" rel="noopener">${esc(D.boutique.catalogue.label)}</a><a class="btn btn--ligne" href="${esc(D.boutique.catalogueMail.href)}">${esc(D.boutique.catalogueMail.label)}</a></div></div>
      </section>`;
    },

    oeuvre(r) {
      const o = parSlug.get(r.slug); if (!o) return VUES.oeuvres();
      const i = OEUVRES.indexOf(o), av = OEUVRES[(i - 1 + OEUVRES.length) % OEUVRES.length], ap = OEUVRES[(i + 1) % OEUVRES.length];
      const st = statut(o), cols = collectionsDe(o), achat = lienAchat(o);
      const autres = (cols.length ? liste(cols[0].slug) : OEUVRES).filter(x => x !== o);
      const suite = autres.length >= 3 ? autres : OEUVRES.filter(x => x !== o);
      const info = wa("Bonjour, je souhaite des renseignements sur l’œuvre " + o.titre + " (" + o.dimensions + ", " + o.prix + ") de Cynthia Rimo.");
      return `
      <article class="fiche wrap" data-theme="mur">
        <nav class="fiche__fil" aria-label="Œuvres">
          <a class="lien lien--retour" href="#oeuvres" data-retour="${o.slug}">Les œuvres</a>
          <span class="petit">Œuvre ${esc(o.num)} / ${OEUVRES.length}</span>
          <span class="fiche__pas"><a class="rond" href="#oeuvre-${av.slug}" aria-label="Œuvre précédente : ${esc(av.titre)}">←</a><a class="rond" href="#oeuvre-${ap.slug}" aria-label="Œuvre suivante : ${esc(ap.titre)}">→</a></span>
        </nav>
        <div class="fiche__grille">
          <div class="fiche__mur">
            <button class="fiche__visuel" type="button" data-zoom="${o.slug}" aria-label="Explorer ${esc(o.titre)} en détail"><img src="${o.image.src}" alt="${esc(o.image.alt)}" width="${o.image.l}" height="${o.image.h}" style="view-transition-name:oeuvre-visuel"></button>
            <p class="fiche__aide" aria-hidden="true">${fin ? "Cliquer pour explorer en détail" : "Toucher pour explorer en détail"}</p>
          </div>
          <div class="fiche__infos">
            <p class="label">N° ${esc(o.num)}${cols.length ? " · Collection " + cols.map(c => esc(c.nom)).join(", ") : ""}</p>
            <h1 class="h1 fiche__titre" tabindex="-1">${esc(o.titre)}</h1>
            <p class="voix fiche__artiste">${esc(D.artiste.nom)}</p>
            <dl class="fiche__dl"><dt>Technique</dt><dd>${esc(o.technique)}</dd><dt>Dimensions</dt><dd>${esc(o.dimensions)}</dd><dt>Prix</dt><dd class="prix">${esc(prix(o))}</dd><dt>Disponibilité</dt><dd>${st === "vendu" ? "Vendu" : '<span class="dispo">Disponible</span>'}</dd></dl>
            <div class="fiche__desc prose"><span class="voix">Les mots de l’artiste</span><p>${esc(o.description)}</p></div>
            <div class="fiche__actions">
              ${achat ? (achat.href ? `<a class="btn btn--achat" href="${esc(achat.href)}" target="_blank" rel="noopener">${achat.label}</a>` : `<button class="btn btn--achat" type="button" data-achat="${o.slug}">${achat.label}</button>`) : ""}
              <a class="btn btn--ligne" href="${info}" target="_blank" rel="noopener">Renseignements</a>
              <button class="btn btn--ligne" type="button" data-creation="${o.slug}">Création personnalisée</button>
            </div>
            <div class="fiche__outils">
              <button type="button" data-coeur="${o.slug}" data-texte aria-pressed="${sel.has(o.slug)}">${sel.has(o.slug) ? "♥ Dans ma sélection" : "♡ Ajouter à ma sélection"}</button>
              <button type="button" data-chez-moi="${o.slug}">Voir chez moi</button>
              <button type="button" data-zoom="${o.slug}">Explorer en détail</button>
            </div>
            <p class="fiche__question">Une question ? <a href="${mail("Œuvre " + o.titre)}">Écrire par e-mail</a> à <span>${esc(EMAIL)}</span><button class="copier" type="button" data-copier="${esc(EMAIL)}">Copier</button></p>
          </div>
        </div>
      </article>
      <section class="section" data-theme="mur2">
        ${railTete(cols.length && autres.length >= 3 ? "Collection " + esc(cols[0].nom) : "Galerie", "D’autres œuvres", '<a class="lien" href="#oeuvres">Toutes les œuvres</a>')}
        <ul class="rail" data-rail-liste>${suite.map(x => carte(x)).join("")}</ul>
      </section>`;
    },

    collectif() {
      // Le Collectif Culotté : la traversée (entrée 3D), la figure centrale, six rubriques, rejoindre.
      // Rien n’est inventé : une rubrique sans contenu affiche « à compléter » (données : data.js ou Shopify).
      const C = COL, A = D.artiste, F = C.figure, R = C.rejoindre;
      const mobile = matchMedia("(max-width:800px)").matches;
      // Les œuvres qui flottent dans la salle : alternance gauche / droite, de plus en plus loin
      const FLOT = ["culottee", "pin-up", "wonder-minnie", "l-eau-a-la-bouche", "universal-heart", "marilyn", "cigarette-after-sex", "blanche-neige", "rouge-liberte", "hors-cadre"].map(s => parSlug.get(s)).filter(Boolean).slice(0, mobile ? 7 : 10);
      const POS = [[-34, -10], [31, 14], [-29, 18], [37, -15], [-40, -3], [28, 8], [-26, -19], [39, 16], [-34, 11], [30, -9]];
      const flottants = FLOT.map((o, i) => { const [x, y] = POS[i], z = -600 - i * (mobile ? 380 : 260); return `<figure class="col-flot" style="--x:${mobile ? x * .8 : x}vw;--y:${mobile ? y * 1.25 : y}vh;--z:${z}px;--r:${x < 0 ? 16 : -16}deg" aria-hidden="true"><img data-src="${o.image.vignette}" alt="" width="${o.image.l}" height="${o.image.h}" decoding="async"></figure>` }).join("");
      const lettres = (mot, d = 0) => [...mot].map((c, i) => `<span style="--i:${i + d}">${esc(c)}</span>`).join("");
      const vide = (texte, action = "") => `<div class="col-vide" data-rv><span class="col-vide__trait" aria-hidden="true"></span><p>${texte}</p><p class="label">À compléter par le collectif</p>${action}</div>`;
      const ecrire = '<a class="lien" href="#contact" data-sujet="collectif">Écrire au collectif</a>';
      /* Vision, identité, projets, événements : des compositions éditoriales tirées des textes (data.js ou Shopify).
         Une image n’accompagne que ce qu’elle montre vraiment ; sans photographie, la composition est typographique. */
      const NB = String.fromCharCode(160);
      const blocs = t => String(t || "").split(/\r?\n\s*\r?\n|\r?\n/).map(s => s.trim()).filter(Boolean);
      const legende = (titre, auteur) => `<figcaption class="col-legende"><span class="label">${esc(titre)}</span>${auteur ? `<span class="petit">${esc(auteur)}</span>` : ""}</figcaption>`;
      const oeuvreFig = (o, cls) => o ? `<figure class="${cls}" data-rv><span class="col-cadre"><img src="${o.image.src}" alt="${esc(o.image.alt)}" width="${o.image.l}" height="${o.image.h}" loading="lazy" decoding="async"></span>${legende(o.titre, "Cynthia Rimo")}</figure>` : "";
      const noms = (l, cls = "col-noms") => `<ul class="${cls}">${l.map((a, i) => `<li style="--i:${i}">${esc(a)}</li>`).join("")}</ul>`;
      // Dates : le jour du visiteur décide de ce qui est en cours, à venir ou passé
      const maint = new Date(), auj =`${maint.getFullYear()}-${pad(maint.getMonth() + 1)}-${pad(maint.getDate())}`;
      const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
      const dt = d => ({ j: +d.slice(8, 10), m: +d.slice(5, 7) - 1, a: d.slice(0, 4) });
      const jourTxt = (d, an) => { const x = dt(d); return (x.j === 1 ? "1er" : x.j) + NB + MOIS[x.m] + (an ? " " + x.a : "") };
      const periode = e => {
        if (!e.debut) return "";
        const t = (d, an) => `<time datetime="${esc(d)}">${jourTxt(d, an)}</time>`;
        if (!e.fin || e.fin === e.debut) return "Le " + t(e.debut, 1);
        return `Du ${t(e.debut, e.debut.slice(0, 4) !== e.fin.slice(0, 4))} au ${t(e.fin, 1)}`;
      };
      const etatEv = e => { if (!e.debut) return e.etat === "passe" ? "passe" : "avenir"; const f = e.fin || e.debut; return f < auj ? "passe" : e.debut <= auj ? "encours" : "avenir" };
      const evParId = id => id && C.evenements.find(e => e.id === id);
      const versEv = id => evParId(id) ? `<button class="lien col-lien" type="button" data-defiler="col-ev-${esc(id)}">Voir l’événement</button>` : "";

      const vision = () => {
        const p = blocs(C.vision);
        if (!p.length) return vide("La philosophie, les ambitions et les valeurs du Collectif Culotté seront présentées ici.");
        const V = (C.visuels || {}).vision || {}, o = V.oeuvre && parSlug.get(V.oeuvre), ph = V.photo && V.photo.src ? V.photo : null;
        const chute = p.length > 2 ? p[p.length - 1] : "", corps = p.slice(1, chute ? -1 : p.length);
        return `<div class="col-vision">
          <p class="voix col-vision__intro" data-rv>${esc(p[0])}</p>
          ${corps.length ? `<div class="col-vision__recit${o ? "" : " col-vision__recit--seul"}"><div class="col-vision__texte">${corps.slice(0, 2).map((t, i) => `<p class="${i ? "col-vision__p" : "lead col-vision__lead"}" data-rv>${esc(t)}</p>`).join("")}</div>${oeuvreFig(o, "col-vision__oeuvre")}</div>` : ""}
          ${ph ? `<figure class="col-vision__photo" data-rv><span class="col-cadre"><img src="${esc(ph.src)}" alt="${esc(ph.alt || "")}" width="${+ph.l || 1200}" height="${+ph.h || 800}" loading="lazy" decoding="async"></span>${ph.legende ? `<figcaption class="col-legende"><span class="petit">${esc(ph.legende)}</span></figcaption>` : ""}</figure>` : ""}
          ${corps.slice(2).map(t => `<p class="lead col-vision__suite" data-rv>${esc(t)}</p>`).join("")}
          ${chute ? `<p class="h3 col-vision__chute" data-rv-titre>${esc(chute).replace(/\bculot\b/i, m => `<em>${m}</em>`)}</p>` : ""}
        </div>`;
      };

      const identite = () => {
        const p = blocs(C.identite);
        if (!p.length) return vide("L’univers artistique du collectif, son positionnement et ce qui le rend singulier seront présentés ici.");
        // une devise : deux à quatre phrases très courtes (« La diversité est une richesse. L’audace est une force. … »)
        const phrases = t => (t.match(/[^.!?]+[.!?]+/g) || [t]).map(s => s.trim()).filter(Boolean);
        const estDevise = t => { const f = phrases(t); return f.length >= 2 && f.length <= 4 && f.every(s => s.split(/\s+/).length <= 6) };
        const fin = p.length > 2 ? p[p.length - 1] : "", corps = p.slice(1, fin ? -1 : p.length);
        const devise = corps.find(estDevise), textes = corps.filter(t => t !== devise);
        const v = p[0].indexOf(","), a1 = v > 0 ? p[0].slice(0, v + 1) : p[0], a2 = v > 0 ? p[0].slice(v + 1).trim() : "";
        const VAL = (C.valeurs || []).filter(Boolean), styles = ["plein", "voix", "creux"];
        return `<div class="col-identite">
          <p class="h2 col-identite__accroche" data-rv-titre><span>${esc(a1)}</span>${a2 ? ` <span class="col-identite__creux">${esc(a2)}</span>` : ""}</p>
          ${textes.length ? `<div class="col-identite__texte">${textes.map((t, i) => `<p class="${i ? "col-identite__p" : "lead"}" data-rv>${esc(t)}</p>`).join("")}</div>` : ""}
          ${devise ? `<ul class="col-devise">${phrases(devise).map((s, i) => { const m = s.match(/^((?:La|Le|Les|L’|L')\s*\S+)\s+(.+)$/); return `<li data-rv style="--i:${i}">${m ? `<span class="voix">${esc(m[1])}</span><span class="col-devise__suite">${esc(m[2])}</span>` : `<span class="voix">${esc(s)}</span>`}</li>` }).join("")}</ul>` : ""}
          ${VAL.length ? `<div class="col-valeurs" data-theme="rose"><p class="label label--accent">Les valeurs du collectif</p><ul class="col-valeurs__liste">${VAL.map((x, i) => `<li class="col-valeur col-valeur--${styles[i % 3]}" data-rv style="--i:${i}">${esc(x)}</li>`).join("")}</ul></div>` : ""}
          ${fin ? `<p class="voix col-identite__fin" data-rv>${esc(fin)}</p>` : ""}
        </div>`;
      };

      const projet = (p, i) => {
        const n = p.n || pad(i + 1), id = p.id ? ` id="col-pj-${esc(p.id)}"` : "", art = (p.artistes || []).filter(Boolean);
        const tete = `<header class="col-pj__tete"><p class="col-pj__kicker"><span class="col-pj__n">${esc(n)}</span>${p.nom ? `<span class="label label--accent">${esc(p.nom)}</span>` : ""}</p><h3 class="h3 col-pj__titre" data-rv-titre>${esc(p.titre)}</h3></header>`;
        const texte = p.texte ? `<div class="prose col-pj__texte" data-rv>${paragraphes(p.texte)}</div>` : "";
        if (p.visuel === "atelier") {
          const [avant, apres] = p.evolution || [];
          return `<article class="col-pj col-pj--atelier"${id}>${tete}${oeuvreFig(p.oeuvre && parSlug.get(p.oeuvre), "col-pj__oeuvre")}${texte}
            ${avant && apres ? `<p class="col-morph" data-rv aria-hidden="true"><span class="col-morph__avant">${esc(avant)}</span><span class="col-morph__fleche"></span><span class="col-morph__apres">${esc(apres)}</span></p>` : ""}</article>`;
        }
        if (p.visuel === "noms") return `<article class="col-pj col-pj--noms"${id}>${tete}
            <div class="col-planche" data-theme="rose" data-rv><p class="label">${esc([p.lieu, "Exposition collective"].filter(Boolean).join(" · "))}</p>${art.length ? `<p class="sr">${esc(p.artistesLabel || "Les artistes")}</p><ul class="col-quatuor">${art.map((a, k) => { const s = a.lastIndexOf(" "); return `<li data-rv style="--i:${k}">${s > 0 ? `<span class="voix">${esc(a.slice(0, s))}</span> <span>${esc(a.slice(s + 1))}</span>` : `<span>${esc(a)}</span>`}</li>` }).join("")}</ul>` : ""}</div>
            ${texte}${versEv(p.evenement)}</article>`;
        if (p.visuel === "affiche") {
          const ev = evParId(p.evenement);
          return `<article class="col-pj col-pj--affiche"${id}>${tete}
            <div class="col-affiche" data-theme="cerise" data-rv>
              ${p.affiche ? `<span class="col-affiche__fond" aria-hidden="true">${esc(p.affiche)}</span>` : ""}
              <p class="col-affiche__titre">${esc(p.nom || p.titre)}</p>
              ${ev ? `<p class="col-affiche__infos">${ev.lieu ? `<span>${esc(ev.lieu)}</span>` : ""}${ev.debut ? `<span>${periode(ev)}</span>` : ""}</p>` : ""}
              ${(p.pratiques || []).length ? `<ul class="col-affiche__pratiques">${p.pratiques.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
              ${art.length ? `<div class="col-affiche__noms"><p class="label">${esc(p.artistesLabel || "Les artistes")}</p>${noms(art)}</div>` : ""}
            </div>
            ${texte}${versEv(p.evenement)}</article>`;
        }
        if (p.visuel === "mouvement") return `<article class="col-pj col-pj--mouvement"${id}>${tete}${texte}
            ${(p.etapes || []).length ? `<div class="col-trace" data-rv><svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M4 126 C 170 126 250 34 430 50 S 700 146 830 90 S 950 30 996 28"/></svg><ol class="col-trace__etapes">${p.etapes.map((x, k) => `<li style="--i:${k}"><span>${esc(x)}</span></li>`).join("")}</ol></div>` : ""}
            <div class="col-pj__actions" data-rv><button class="btn" type="button" data-defiler="rejoindre">Rejoindre le collectif</button>${ecrire}</div></article>`;
        // projet ajouté dans Shopify (titre, texte, image, lien)
        return `<article class="col-pj col-pj--libre"${id}>${tete}${p.image ? `<span class="col-cadre col-pj__img" data-rv><img src="${esc(p.image)}" alt="" loading="lazy" decoding="async"></span>` : ""}${texte}${p.lien ? `<a class="lien" href="${esc(p.lien)}" target="_blank" rel="noopener">Découvrir le projet</a>` : ""}</article>`;
      };

      const blocDate = e => {
        if (!e.debut) { const n = (e.artistes || []).filter(Boolean).length; return n ? `<div class="col-ev2__date col-ev2__date--n" aria-hidden="true"><b>${n}</b><span>artistes</span></div>` : "" }
        const a = dt(e.debut), b = e.fin && e.fin !== e.debut ? dt(e.fin) : null, cel = x => `<span class="col-ev2__jour"><b>${x.j}</b><span>${MOIS_C[x.m]}</span></span>`;
        return `<div class="col-ev2__date" aria-hidden="true"><span class="col-ev2__jours">${cel(a)}${b ? `<span class="col-ev2__vers"></span>${cel(b)}` : ""}</span><span class="col-ev2__an">${b && b.a !== a.a ? a.a + "–" + b.a : a.a}</span></div>`;
      };
      const carteEv = (e, etat) => {
        const pj = e.projet && C.projets.find(p => p.id === e.projet), art = (e.artistes || []).filter(Boolean);
        return `<li class="col-ev2 col-ev2--${etat}${e.debut || art.length ? "" : " col-ev2--sans-date"}"${e.id ? ` id="col-ev-${esc(e.id)}"` : ""} data-rv>
          ${blocDate(e)}
          <div class="col-ev2__corps">
            ${etat === "encours" ? `<p class="col-ev2__badge"><i aria-hidden="true"></i>En cours${e.fin ? ` · jusqu’au ${jourTxt(e.fin)}` : ""}</p>` : ""}
            <h4 class="h3 col-ev2__titre">${esc(e.titre)}</h4>
            ${e.lieu ? `<p class="label col-ev2__lieu">${esc(e.lieu)}</p>` : ""}
            ${e.debut ? `<p class="sr">${periode(e)}</p>` : ""}
            ${e.image ? `<span class="col-cadre col-ev2__img"><img src="${esc(e.image)}" alt="" loading="lazy" decoding="async"></span>` : ""}
            ${e.texte ? `<div class="prose col-ev2__texte">${paragraphes(e.texte)}</div>` : ""}
            ${art.length ? `<div class="col-ev2__artistes"><p class="label">Les artistes</p>${noms(art, "col-noms col-noms--ligne")}</div>` : ""}
            ${pj || e.lien ? `<p class="col-ev2__liens">${pj ? `<button class="lien col-lien" type="button" data-defiler="col-pj-${esc(pj.id)}">Lire le projet</button>` : ""}${e.lien ? `<a class="lien" href="${esc(e.lien)}" target="_blank" rel="noopener">En savoir plus</a>` : ""}</p>` : ""}
          </div>
        </li>`;
      };
      const evenements = () => {
        if (!C.evenements.length) return vide("Les vernissages, expositions et rencontres organisés par le collectif seront annoncés ici, à venir comme passés.", ecrire);
        const g = { encours: [], avenir: [], passe: [] }, parDebut = (a, b) => (a.debut || "9999").localeCompare(b.debut || "9999");
        C.evenements.forEach(e => g[etatEv(e)].push(e));
        g.encours.sort(parDebut); g.avenir.sort(parDebut);
        g.passe.sort((a, b) => (b.fin || b.debut || "").localeCompare(a.fin || a.debut || ""));
        const groupe = (cle, titre, l, sinon) => `<section class="col-evs__groupe col-evs__groupe--${cle}" aria-labelledby="col-evs-${cle}"><h3 class="label${cle === "encours" ? " label--accent" : ""} col-evs__titre" id="col-evs-${cle}">${titre}</h3>${l.length ? `<ol class="col-evs__liste">${l.map(e => carteEv(e, cle)).join("")}</ol>` : `<div class="col-evs__aucun" data-rv><p>${sinon}</p>${ecrire}</div>`}</section>`;
        return `<div class="col-evs">
          ${g.encours.length ? groupe("encours", "En ce moment", g.encours) : ""}
          ${groupe("avenir", "Prochains rendez-vous", g.avenir, "Aucun rendez-vous n’est annoncé pour le moment. Les prochaines dates du collectif seront publiées ici.")}
          ${g.passe.length ? groupe("passe", "Événements passés", g.passe) : ""}
        </div>`;
      };

      const RUB = [
        { id: "vision", titre: "La vision", sous: "Philosophie, ambitions, valeurs", html: vision() },
        { id: "identite", titre: "L’identité", sous: "Univers, positionnement, singularité", html: identite() },
        { id: "projets", titre: "Les projets", sous: "Créations, collaborations, initiatives", html: C.projets.length ? `<div class="col-pjs">${C.projets.map(projet).join("")}</div>` : vide("Les projets artistiques, les collaborations et les initiatives du collectif seront présentés ici.", ecrire) },
        { id: "evenements", titre: "Les événements", sous: "Vernissages, expositions, rencontres", html: evenements() },
        { id: "actions", titre: "Les actions", sous: "Valoriser, rendre visible, accompagner", html: C.actions ? `<div class="prose col-texte" data-rv>${paragraphes(C.actions)}</div>` : vide("Les initiatives de valorisation, de visibilité et d’accompagnement des artistes seront présentées ici.") },
        { id: "artistes", titre: "Les artistes", sous: "Celles et ceux qui font le collectif", html: `<ul class="col-artistes">
            <li class="col-carte col-carte--presidente" data-rv><button type="button" data-defiler="presidente"><span class="col-carte__img"><img src="${A.portrait.vignette}" alt="" loading="lazy" decoding="async"></span><span class="label label--accent">Présidente</span><span class="h3">${esc(A.nom)}</span><span class="petit">${esc(A.roles[0])}</span></button></li>
            ${C.membres.map((m, i) => `<li class="col-carte" data-rv><button type="button" data-artiste="${i}">${m.photo ? `<span class="col-carte__img"><img src="${esc(m.photo)}" alt="" loading="lazy" decoding="async"></span>` : `<span class="col-carte__img col-carte__img--vide" aria-hidden="true">${esc((m.nom || "?").trim().charAt(0))}</span>`}${m.discipline ? `<span class="label">${esc(m.discipline)}</span>` : ""}<span class="h3">${esc(m.nom)}</span>${m.univers ? `<span class="petit">${esc(m.univers)}</span>` : ""}</button></li>`).join("")}
            ${C.membres.length ? "" : `<li class="col-carte col-carte--attente" data-rv><div><span class="col-vide__trait" aria-hidden="true"></span><p>Les artistes du collectif seront présentés ici, chacun avec son univers, sa biographie, ses œuvres et ses liens.</p><button class="lien" type="button" data-defiler="rejoindre">Rejoindre le collectif</button></div></li>`}
          </ul>` },
      ];
      const romain = ["I", "II", "III", "IV", "V", "VI"];
      return `
      <section class="col-entree" data-theme="cerise" data-profondeur="${mobile ? 3500 : 3600}" aria-labelledby="col-titre">
        <div class="col-entree__scene">
          <div class="col-entree__camera"><div class="col-entree__monde">${flottants}</div></div>
          <p class="label col-entree__sur">${esc(C.nom)} · Présidé par ${esc(C.presidente)}</p>
          <div class="col-entree__texte">
            <h1 class="geant col-entree__titre" id="col-titre" tabindex="-1" aria-label="${esc(C.nom)}"><span class="col-mot" aria-hidden="true">${lettres("Collectif")}</span><span class="col-mot" aria-hidden="true">${lettres("Culotté", 9)}</span></h1>
            <p class="voix col-entree__accroche">${esc(C.accroche)}</p>
          </div>
          <p class="col-entree__indice" aria-hidden="true"><span>Défilez pour entrer</span><i></i></p>
          <button class="col-entree__passer" type="button" data-defiler="presidente">Passer l’entrée</button>
          <div class="col-entree__progres" aria-hidden="true"><i></i></div>
        </div>
      </section>
      <section class="col-figure" data-theme="rose" id="presidente">
        <div class="col-figure__grille wrap">
          <figure class="col-figure__portrait" data-rv>
            <span class="col-figure__cadre"><img src="${A.portrait.src}" alt="${esc(A.portrait.alt)}" width="1232" height="1600" loading="lazy" decoding="async"></span>
            <figcaption class="petit">${esc(A.nom)}, présidente du ${esc(C.nom)}</figcaption>
          </figure>
          <div class="col-figure__texte">
            <p class="label label--accent" data-rv>${esc(F.label)}</p>
            <h2 class="geant col-figure__nom" data-rv-titre>Cynthia<br>Rimo</h2>
            <blockquote class="col-figure__citation" data-rv><p class="voix">« ${esc(A.accroche)} »</p><cite class="label">Cynthia Rimo</cite></blockquote>
            <p class="lead col-figure__role" data-rv>${esc(F.texte)}</p>
            <div class="prose" data-rv>${A.bio.map(t => `<p>${esc(t)}</p>`).join("")}</div>
            ${F.mot ? `<div class="col-figure__mot" data-rv><p class="label label--accent">Le mot de la présidente</p><div class="voix">${paragraphes(F.mot)}</div></div>` : `<div class="col-vide col-vide--mot" data-rv><span class="col-vide__trait" aria-hidden="true"></span><p class="label">Le mot de la présidente</p><p>Sa vision et son engagement pour le collectif, dans ses mots.</p><p class="label">À compléter</p></div>`}
            <div class="accueil-hero__actions" data-rv><a class="btn" href="#oeuvres">Découvrir ses œuvres</a><a class="lien" href="#lempreinte">L’Empreinte, la galerie qu’elle dirige</a></div>
          </div>
        </div>
      </section>
      <section class="col-rubriques" data-theme="mur" id="rubriques">
        <div class="col-rubriques__grille wrap">
          <nav class="col-index" aria-label="Rubriques du collectif"><p class="label">Le collectif en six rubriques</p><ol>${RUB.map((r, i) => `<li><button type="button" data-defiler="col-${r.id}" data-col-index="${r.id}"><span>${romain[i]}</span>${esc(r.titre)}</button></li>`).join("")}</ol></nav>
          <div class="col-rubriques__corps">${RUB.map((r, i) => `
            <article class="col-rub" id="col-${r.id}" data-rubrique="${r.id}">
              <header class="col-rub__tete"><span class="col-rub__n" aria-hidden="true">${romain[i]}</span><p class="label label--accent" data-rv>${esc(r.sous)}</p><h2 class="h2" data-rv-titre>${esc(r.titre)}</h2></header>
              ${r.html}
            </article>`).join("")}
          </div>
        </div>
      </section>
      <section class="col-rejoindre" data-theme="cerise" id="rejoindre">
        <div class="col-rejoindre__grille wrap">
          <div class="col-rejoindre__visuel" aria-hidden="true"><div class="col-rejoindre__plan"><img src="${parSlug.get("culottee").image.src}" alt="" width="824" height="1100" loading="lazy" decoding="async"></div></div>
          <div class="col-rejoindre__texte">
            <p class="label col-rejoindre__sur">Rejoindre le collectif</p>
            <h2 class="h1 col-rejoindre__titre">${esc(R.titre.replace(/\s+([?!:;»])/g, "\u00a0$1")).split(" ").map((m, i) => `<span class="col-rejoindre__mot" style="--i:${i}"><span>${m}</span></span>`).join(" ")}</h2>
            <p class="lead col-rejoindre__lead">${esc(R.texte)}</p>
            <div class="col-rejoindre__action"><a class="btn col-rejoindre__bouton" href="${urlCandidature()}">${esc(R.bouton)}<span aria-hidden="true">→</span></a></div>
          </div>
        </div>
      </section>
      <dialog class="col-dialogue" id="col-artiste" data-theme="mur" aria-labelledby="col-artiste-nom"><button class="rond" type="button" data-fermer-artiste aria-label="Fermer">×</button><div class="col-dialogue__corps"></div></dialog>`;
    },

    candidature() {
      // Candidature (site indépendant) : le message est préparé pour la messagerie de l’artiste.
      // Sur la boutique Shopify, la page /pages/candidature (templates/page.candidature.liquid) envoie le formulaire à la boutique.
      const C = COL, R = C.rejoindre;
      return `
      <section class="cand" data-theme="rose">
        <div class="cand__grille wrap">
          <div class="cand__tete">
            <a class="lien lien--retour" href="#collectif">Le Collectif Culotté</a>
            <p class="label label--accent">Rejoindre le collectif</p>
            <h1 class="h1" tabindex="-1">${esc(R.bouton)}</h1>
            <p class="lead">${esc(R.texte)}</p>
            <p class="petit cand__note">${esc(C.confidentialite)}</p>
          </div>
          ${formulaireHTML()}
        </div>
      </section>`;
    },

    lempreinte() {
      // L’Empreinte, carnet de vernissage : une couverture, le manifeste, le reportage en planches
      // éditoriales (formats variés, compositions asymétriques), les artistes, la visite.
      const G = D.galerie, ev = G.reportage, m = G.manifeste;
      // Cadrage de chaque photographie : forme, colonnes (ordinateur / téléphone), décalage, proportions, point d’intérêt.
      // Une photographie ajoutée plus tard reçoit un cadrage par défaut, en alternance gauche / droite.
      const CADRAGES = {
        "01.webp": { forme: "portrait", col: "1 / span 5", mcol: "1 / span 5", ratio: "4 / 5", pos: "52% 50%" },
        "02.webp": { forme: "moyen", col: "7 / -1", dec: "clamp(64px, 15vw, 250px)", mcol: "2 / -1", ratio: "3 / 2", pos: "55% 50%" },
        "04.webp": { forme: "plein", ratio: "21 / 9", mratio: "4 / 3", pos: "50% 58%" },
        "05.webp": { forme: "grand", col: "1 / span 8", mcol: "1 / -1", ratio: "4 / 3", pos: "62% 42%" },
        "07.webp": { forme: "detail", col: "10 / -1", dec: "clamp(56px, 12vw, 210px)", mcol: "3 / -1", ratio: "1 / 1", pos: "57% 42%" },
        "08.webp": { forme: "plein", ratio: "21 / 9", mratio: "4 / 3", pos: "50% 46%" },
        "09.webp": { forme: "portrait", col: "1 / span 5", mcol: "1 / span 5", ratio: "4 / 5", pos: "45% 38%" },
        "10.webp": { forme: "moyen", col: "7 / -1", dec: "clamp(64px, 14vw, 240px)", mcol: "2 / -1", ratio: "3 / 2", pos: "50% 38%" },
        "11.webp": { forme: "detail", col: "2 / span 3", dec: "clamp(40px, 8vw, 140px)", mcol: "1 / span 4", ratio: "1 / 1", pos: "40% 48%" },
        "12.webp": { forme: "grand", col: "6 / -1", mcol: "2 / -1", ratio: "16 / 10", pos: "38% 40%" },
        "13.webp": { forme: "grand", col: "1 / span 9", mcol: "1 / -1", ratio: "2 / 1", mratio: "3 / 2", pos: "50% 56%" },
        "14.webp": { forme: "portrait", col: "8 / -1", mcol: "2 / -1", ratio: "4 / 5", pos: "50% 30%" },
      };
      const DEFAUT = [{ forme: "grand", col: "1 / span 7", mcol: "1 / -1", ratio: "3 / 2" }, { forme: "moyen", col: "8 / -1", dec: "clamp(48px, 10vw, 160px)", mcol: "2 / -1", ratio: "4 / 3" }];
      let k = 0;
      const photo = ph => {
        const i = k++, c = CADRAGES[ph.src.split("/").pop().split("?")[0]] || DEFAUT[i % 2], grande = c.forme !== "detail";
        const style = [c.col && "--col:" + c.col, c.mcol && "--mcol:" + c.mcol, c.dec && "--dec:" + c.dec, "--ratio:" + c.ratio, "--mratio:" + (c.mratio || c.ratio), "--pos:" + (c.pos || "50% 50%")].filter(Boolean).join(";");
        return `<figure class="ph ph--${c.forme}" style="${style}"${c.forme === "plein" ? " data-profondeur" : ""}>
          <button class="ph__cadre" type="button" data-photo="${i}" aria-label="Agrandir la photographie ${pad(i + 1)} : ${esc(ph.alt)}"><span class="ph__prof"><img src="${grande ? ph.src : ph.vignette}" alt="${esc(ph.alt)}" width="${ph.w}" height="${ph.h}" loading="lazy" decoding="async"></span></button>
          <figcaption><span class="ph__n" aria-hidden="true">${pad(i + 1)}</span><span>${esc(ph.caption)}</span></figcaption>
        </figure>`;
      };
      const dernier = ev.chapters.length - 1;
      return `
      <section class="emp-une wrap" data-theme="empreinte">
        <p class="label emp-une__sur">La galerie · Dirigée par ${esc(D.artiste.nom)}</p>
        <h1 class="h1 emp-une__titre" tabindex="-1"><span>L’Empreinte</span><span class="voix">Art Gallery · ${esc(G.ville)}</span></h1>
        <div class="emp-une__grille">
          <figure class="ph emp-une__photo" data-profondeur style="--ratio:16 / 9;--mratio:4 / 3;--pos:50% 48%">
            <span class="ph__cadre"><span class="ph__prof"><img src="${ev.heroImg.src}" alt="${esc(ev.heroImg.alt)}" width="1179" height="853" fetchpriority="high"></span></span>
            <figcaption><span class="ph__n" aria-hidden="true">—</span><span>${ev.meta.map(esc).join(" · ")}</span></figcaption>
          </figure>
          <div class="emp-une__cote">
            <span class="emp-plaque"><img src="${G.logo.src}" alt="${esc(G.logo.alt)}" width="500" height="379"></span>
            <p class="emp-une__adresse">${G.adresse.map(esc).join("<br>")}</p>
            <div class="emp-une__actions"><button class="btn" type="button" data-defiler="visite">Préparer sa visite</button><a class="lien" href="${esc(D.contact.instagram.url)}" target="_blank" rel="noopener">${esc(D.contact.instagram.compte)}</a></div>
          </div>
        </div>
      </section>
      <section class="section wrap emp-bande" data-theme="empreinte" id="manifeste">
        <div class="manifeste"><p class="label label--accent" data-rv>${esc(m.label)}</p>
          ${m.lines.map(l => l.kind === "statement" ? `<p class="h2" data-rv>${esc(l.text).replace(/\n/g, "<br>")}</p>` : `<p class="lead" data-rv>${esc(l.text)}</p>`).join("")}</div>
      </section>
      <section class="section wrap emp-repo" data-theme="empreinte" id="vernissage">
        <div class="emp-repo__tete">
          <div class="emp-repo__titre"><p class="label label--accent" data-rv>${esc(ev.kick)}</p><h2 class="h1" data-rv-titre>${esc(ev.title)}</h2><p class="lead" data-rv>${ev.meta.map(esc).join(" · ")}</p></div>
          <div class="emp-repo__note"><p class="label" data-rv>${esc(ev.note.label)}</p><p class="reportage-note" data-rv>${esc(ev.note.text)}</p></div>
        </div>
        ${ev.chapters.map((c, n) => `<div class="emp-chap">
          <div class="emp-chap__tete"><span class="emp-chap__n" aria-hidden="true" data-profondeur>${esc(c.n)}</span><div class="emp-chap__titres"><p class="label" data-rv>${esc(c.label)}</p><h3 class="h2" data-rv-titre>${esc(c.title)}</h3><p class="emp-chap__texte" data-rv>${esc(c.text)}</p></div></div>
          <div class="emp-planche">${c.photos.map(photo).join("")}${n === dernier ? `<div class="emp-fin" data-rv><p class="label">${esc(ev.end.meta)}</p><p class="emp-fin__mot">${esc(ev.end.sign)}</p></div>` : ""}</div>
        </div>`).join("")}
      </section>
      <section class="section wrap emp-bande" data-theme="empreinte">
        <div class="visite">
          <div><p class="label label--accent" data-rv>Artistes exposés</p>
            <ul class="liste-artistes">${G.artistes.map(a => `<li data-rv><div><span class="h3">${esc(a.nom)}</span><span class="petit">${esc(a.role)}</span></div><a class="lien" href="#oeuvres">Ses œuvres</a></li>`).join("")}</ul>
            <p class="a-venir">Artistes invités : à venir</p></div>
          <div><p class="label label--accent" data-rv>${esc(G.evenements.note)}</p><h2 class="h2" data-rv-titre>${esc(G.evenements.title)}</h2><p class="lead" data-rv>${esc(G.evenements.text)}</p>
            <div class="reseaux" data-rv>${G.evenements.ctas.map(c => `<a class="btn btn--ligne" href="${esc(c.href)}" target="_blank" rel="noopener">${esc(c.label)}</a>`).join("")}</div></div>
        </div>
      </section>
      <section class="section wrap" data-theme="empreinte" id="visite">
        <div class="visite">
          <div><p class="label label--accent" data-rv>Visiter</p><h2 class="h1" data-rv-titre>La galerie</h2><address data-rv>${G.adresse.map(esc).join("<br>")}</address>
            <a class="btn" href="${esc(G.maps.href)}" target="_blank" rel="noopener">${esc(G.maps.label)}</a>
            <div class="reseaux"><a class="btn btn--ligne" href="${esc(D.contact.instagram.url)}" target="_blank" rel="noopener">Instagram ${esc(D.contact.instagram.compte)}</a><a class="btn btn--ligne" href="${esc(D.contact.whatsappGalerie)}" target="_blank" rel="noopener">WhatsApp</a></div></div>
          <div data-rv><p class="label emp-horaires__titre">Horaires</p>${horaires()}<p class="petit emp-telephone">Téléphone : ${esc(TEL.label)}</p></div>
        </div>
      </section>`;
    },

    contact() {
      const p = etat.contact || {}; etat.contact = null;
      const sujet = p.sujet || "information";
      return `
      <section class="page-tete wrap" data-theme="mur">
        <p class="label">Informations pratiques</p>
        <h1 class="h1" tabindex="-1">Contact</h1>
        <p class="lead">Achat d’une œuvre, création personnalisée, projet, collectif ou galerie : choisissez votre sujet, votre message se prépare.</p>
      </section>
      <section class="wrap" data-theme="mur">
        <div class="contact">
          <form class="contact__form" id="form-contact" novalidate>
            <fieldset><legend class="label">Votre demande concerne</legend>
              <div class="sujets" role="radiogroup" aria-label="Sujet">${SUJETS.map(s => `<button class="puce" type="button" role="radio" aria-checked="${s[0] === sujet}" data-sujet-choix="${s[0]}">${esc(s[1])}</button>`).join("")}</div></fieldset>
            <div class="champ"><label class="label" for="c-nom">Votre nom</label><input id="c-nom" name="nom" autocomplete="name"></div>
            <div class="champ"><label class="label" for="c-oeuvre">Œuvre concernée (facultatif)</label><select id="c-oeuvre" name="oeuvre"><option value="">Aucune en particulier</option>${OEUVRES.map(o => `<option value="${o.slug}" ${p.oeuvre === o.slug ? "selected" : ""}>${esc(o.num)} · ${esc(o.titre)}</option>`).join("")}</select></div>
            <div class="champ"><label class="label" for="c-message">Votre message</label><textarea id="c-message" name="message" placeholder="Bonjour Cynthia, …"></textarea></div>
            <div class="contact__envoi"><a class="btn btn--achat" id="envoi-wa" href="${WA}" target="_blank" rel="noopener">Envoyer par WhatsApp</a><a class="btn btn--ligne" id="envoi-mail" href="${mail("Contact")}">Envoyer par e-mail</a></div>
            <p class="petit">Le message s’ouvre dans WhatsApp ou dans votre messagerie : vous le relisez avant de l’envoyer.</p>
          </form>
          <aside class="contact__coord" aria-label="Coordonnées">
            ${coord("Téléphone", esc(TEL.label), `<span><a href="${esc(TEL.href)}">Appeler</a><button class="copier" type="button" data-copier="${esc(TEL.label)}">Copier</button></span>`)}
            ${coord("E-mail", esc(EMAIL), `<span><a href="mailto:${esc(EMAIL)}">Écrire</a><button class="copier" type="button" data-copier="${esc(EMAIL)}">Copier</button></span>`)}
            ${coord("WhatsApp", esc(TEL.label), `<a href="${WA}" target="_blank" rel="noopener">Ouvrir une conversation</a>`)}
            ${coord("Instagram", `<a href="${esc(D.contact.instagram.url)}" target="_blank" rel="noopener">${esc(D.contact.instagram.compte)}</a>`, `<a href="${esc(D.contact.facebook)}" target="_blank" rel="noopener">Facebook</a>`)}
            ${coord("La galerie", D.galerie.adresse.map(esc).join("<br>"), `<span class="petit">Aujourd’hui : ${esc(D.galerie.horaires[jour].hours)}</span>`)}
          </aside>
        </div>
      </section>`;
    },
  };

  /* ---------- Initialisation par vue ---------- */
  let salle = null, vueAC = null;
  const INIT = {
    accueil(sig) {
      const hero = $(".accueil-hero"), toile = $(".accueil-hero__toile"), fig = toile && toile.querySelector("figure");
      if (!hero || reduit) return;
      let q = 0;
      const maj = () => { q = 0; const y = scrollY, h = hero.offsetHeight; if (y > h) return; hero.style.setProperty("--ecart", Math.min(y * .35, 240) + "px"); toile.style.setProperty("--py", (y * .18).toFixed(1) + "px") };
      addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(maj) }, { passive: true, signal: sig });
      if (fin) hero.addEventListener("pointermove", e => { const r = hero.getBoundingClientRect(); fig.style.setProperty("--ry", (((e.clientX - r.left) / r.width - .5) * 8).toFixed(2) + "deg"); fig.style.setProperty("--rx", (((e.clientY - r.top) / r.height - .5) * -6).toFixed(2) + "deg") }, { signal: sig });
      if (fin) hero.addEventListener("pointerleave", () => { fig.style.setProperty("--rx", "0deg"); fig.style.setProperty("--ry", "0deg") }, { signal: sig });
    },
    oeuvres() {
      const racine = $("#salle"), L = liste(etat.col), depart = etat.retour ? L.findIndex(o => o.slug === etat.retour) : -1;
      salle = window.Salle(racine, L, { lienAchat, prix, statut, depart, ouvrir: (o, img) => { nommer(img); etat.retour = o.slug } });
      majCollection(false); majGrille();
    },
    contact(sig) {
      const f = $("#form-contact"); if (!f) return;
      const maj = () => {
        const s = SUJETS.find(x => x[0] === ($("[data-sujet-choix][aria-checked=true]", f) || {}).dataset?.sujetChoix) || SUJETS[1];
        const o = parSlug.get($("#c-oeuvre").value), nom = $("#c-nom").value.trim(), msg = $("#c-message").value.trim();
        const corps = ["Bonjour Cynthia,", "", "Sujet : " + s[1], o ? "Œuvre : " + o.titre + " (" + o.dimensions + ", " + o.prix + ")" : "", msg, "", nom].filter((l, i, a) => l || (i && a[i - 1])).join("\n").trim();
        $("#envoi-wa").href = wa(corps);
        $("#envoi-mail").href = mail(s[1] + (o ? " – " + o.titre : ""), corps);
      };
      f.addEventListener("input", maj, { signal: sig });
      f.addEventListener("click", e => { const b = e.target.closest("[data-sujet-choix]"); if (!b) return; $$("[data-sujet-choix]", f).forEach(x => x.setAttribute("aria-checked", String(x === b))); maj() }, { signal: sig });
      f.addEventListener("submit", e => e.preventDefault(), { signal: sig });
      maj();
    },
    lempreinte(sig) {
      // Apparition des photographies (le cadre s’ouvre, l’image se pose) et profondeur douce au défilement
      const photos = $$(".ph", vue), prof = $$("[data-profondeur]", vue);
      if (reduit || !("IntersectionObserver" in window)) return;
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        const f = e.target; f.classList.add("vu"); io.unobserve(f);
        const fini = () => f.classList.add("fini"); f.querySelector(".ph__cadre").addEventListener("transitionend", fini, { once: true }); setTimeout(fini, 1800);
      }), { threshold: .14, rootMargin: "0px 0px -6% 0px" });
      photos.forEach(f => { f.classList.add("ph--attente"); io.observe(f) });
      sig.addEventListener("abort", () => io.disconnect());
      let q = 0;
      const maj = () => {
        q = 0; const h = innerHeight;
        prof.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom < -80 || r.top > h + 80) return; el.style.setProperty("--p", Math.max(-1, Math.min(1, (r.top + r.height / 2 - h / 2) / (h / 2 + r.height / 2))).toFixed(3)) });
      };
      addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(maj) }, { passive: true, signal: sig });
      addEventListener("resize", maj, { signal: sig });
      maj();
    },
    collectif(sig) {
      // L’entrée en 3D (assets/js/traversee.js) ; sans ce script, le titre reste simplement affiché
      const entree = $(".col-entree", vue);
      if (entree && window.Traversee) { const tr = window.Traversee(entree, { reduit }); sig.addEventListener("abort", () => tr.detruire()) }
      else if (entree) entree.classList.add("col-entree--fixe");
      // L’index des rubriques suit la lecture
      const liens = $$("[data-col-index]", vue), rubs = $$("[data-rubrique]", vue), lues = new Set();
      if (rubs.length && "IntersectionObserver" in window) {
        const io2 = new IntersectionObserver(es => {
          es.forEach(e => e.isIntersecting ? lues.add(e.target.dataset.rubrique) : lues.delete(e.target.dataset.rubrique));
          const ici = rubs.find(r => lues.has(r.dataset.rubrique));
          if (!ici) return;
          liens.forEach(b => b.dataset.colIndex === ici.dataset.rubrique ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"));
          // Mobile : l’index défile de lui-même pour garder la rubrique lue en vue
          const b = liens.find(x => x.dataset.colIndex === ici.dataset.rubrique), ol = b && b.closest("ol");
          if (ol && ol.scrollWidth > ol.clientWidth + 1) ol.scrollTo({ left: b.getBoundingClientRect().left - ol.getBoundingClientRect().left + ol.scrollLeft - (ol.clientWidth - b.offsetWidth) / 2, behavior: reduit ? "auto" : "smooth" });
        }, { rootMargin: "-40% 0px -59% 0px" }); // une ligne de lecture, aux deux cinquièmes de l’écran
        rubs.forEach(r => io2.observe(r)); sig.addEventListener("abort", () => io2.disconnect());
      }
      // Rejoindre : le titre se compose, l’image prend de la profondeur, le bouton arrive
      const rj = $(".col-rejoindre", vue), plan = rj && $(".col-rejoindre__plan", rj);
      if (rj && !reduit && "IntersectionObserver" in window) {
        rj.classList.add("col-rejoindre--attente");
        const io3 = new IntersectionObserver(es => { if (es[0].isIntersecting) { rj.classList.add("vu"); io3.disconnect() } }, { threshold: .3 });
        io3.observe(rj); sig.addEventListener("abort", () => io3.disconnect());
        if (fin && plan) {
          rj.addEventListener("pointermove", e => { const r = rj.getBoundingClientRect(); plan.style.setProperty("--ry", (((e.clientX - r.left) / r.width - .5) * 16 - 8).toFixed(2) + "deg"); plan.style.setProperty("--rx", (((e.clientY - r.top) / r.height - .5) * -10 + 3).toFixed(2) + "deg") }, { signal: sig });
          rj.addEventListener("pointerleave", () => { plan.style.removeProperty("--rx"); plan.style.removeProperty("--ry") }, { signal: sig });
        }
      }
      // Fiches des artistes (dialogue)
      const dlgA = $("#col-artiste", vue); let ouvreur = null;
      if (dlgA) {
        vue.addEventListener("click", e => { const b = e.target.closest("[data-artiste]"); if (!b) return; ouvreur = b; ficheArtiste(COL.membres[+b.dataset.artiste], dlgA); document.documentElement.style.overflow = "hidden" }, { signal: sig });
        dlgA.addEventListener("click", e => { if (e.target === dlgA || e.target.closest("[data-fermer-artiste]")) dlgA.close() });
        dlgA.addEventListener("close", () => { document.documentElement.style.overflow = ""; if (ouvreur && ouvreur.isConnected) ouvreur.focus({ preventScroll: true }) });
        sig.addEventListener("abort", () => { if (dlgA.open) dlgA.close() });
      }
    },
    candidature() { formulaireCandidature($(".cand__form", vue)) },
  };

  function majCollection(anime) {
    const L = liste(etat.col), techs = [...new Set(L.map(o => o.technique))];
    $("#col-resume").innerHTML = `<span>${L.length} œuvre${L.length > 1 ? "s" : ""}</span>` + (etat.col === "toutes" ? "" : `<span>${techs.map(esc).join(" · ")}</span>`);
    $$(".onglet").forEach(b => b.setAttribute("aria-selected", String(b.dataset.col === etat.col)));
    if (anime && salle) salle.definir(L);
  }
  function majGrille() {
    const base = liste(etat.col), L = base.filter(o => passe(o, etat.F));
    $("#compte").textContent = L.length + " œuvre" + (L.length > 1 ? "s" : "") + " sur " + base.length;
    $("#grille").innerHTML = L.length ? L.map(o => carte(o)).join("") : '<li class="vide">Aucune œuvre ne correspond. Élargissez un filtre pour en voir plus.</li>';
    if (etat.retour) { const im = $(`#grille [data-slug="${etat.retour}"] img`); if (im) nommer(im) }
  }

  /* ---------- Révélations ---------- */
  let io = null;
  function reveler() {
    io && io.disconnect();
    if (reduit || !("IntersectionObserver" in window)) return;
    io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target; el.classList.add("vu"); io.unobserve(el);
      // Le masque de la montée s’arrête au bord du titre : on le retire une fois la montée finie, pour que les accents restent entiers
      if (el.classList.contains("rv-titre")) { const fini = () => el.classList.add("fini"); el.addEventListener("transitionend", fini, { once: true }); setTimeout(fini, 1500) }
    }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
    const h = innerHeight;
    $$("[data-rv],[data-rv-titre]", vue).forEach(el => {
      if (el.getBoundingClientRect().top < h * .92) return; // déjà visible : on ne cache rien
      el.classList.add(el.hasAttribute("data-rv-titre") ? "rv-titre" : "rv"); io.observe(el);
    });
  }

  /* ---------- Titres : tenir dans la largeur, accents dégagés ----------
     1. Un mot plus large que son bloc (police de secours plus large qu’Archivo, très petit écran) :
        la taille baisse juste ce qu’il faut, au lieu de couper le mot en deux.
     2. Un titre serré sur plusieurs lignes qui porte une capitale accentuée : l’interligne s’ouvre
        légèrement pour que l’accent ne touche pas la ligne du dessus (« CULOTTÉ » sous « COLLECTIF »). */
  const TITRES = ".geant,.h1,.h2,.h3,.carte__titre,.onglet,.pied__nom,.ligne-oeuvre strong";
  const ACCENTUEES = /[ÀÁÂÄÈÉÊËÌÍÎÏÒÓÔÖÙÚÛÜŸÇ]/;
  function ajuster() {
    const els = $$(TITRES).filter(el => !el.closest("dialog:not([open]),.porte__mot"));
    els.forEach(el => { el.style.fontSize = el.style.lineHeight = ""; el.style.overflowWrap = "normal" });
    const k = els.map(el => {
      let r = 1;
      (el.matches(".accueil-hero__nom") ? $$(".ligne>span", el) : [el]).forEach(c => { const cw = c.clientWidth, sw = c.scrollWidth; if (cw && sw > cw + 1) r = Math.min(r, cw / sw) });
      return r < 1 ? parseFloat(getComputedStyle(el).fontSize) * r * .97 : 0;
    });
    els.forEach((el, i) => { el.style.overflowWrap = ""; if (k[i]) el.style.fontSize = k[i].toFixed(1) + "px" });
    const aerer = els.map(el => { const cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight); return lh / parseFloat(cs.fontSize) < .9 && el.clientHeight > lh * 1.5 && ACCENTUEES.test(el.textContent.toUpperCase()) });
    els.forEach((el, i) => { if (aerer[i]) el.style.lineHeight = ".91" });
  }
  let largeur = innerWidth, tAj = 0;
  addEventListener("resize", () => { if (innerWidth === largeur) return; largeur = innerWidth; clearTimeout(tAj); tAj = setTimeout(ajuster, 120) });
  if (document.fonts) { document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", () => ajuster()); document.fonts.ready.then(() => ajuster()) }

  /* ---------- Mémoire du défilement : le retour arrière revient là où l’on était ---------- */
  try { history.scrollRestoration = "manual" } catch (e) {}
  let tMem = 0;
  function memoriser() { clearTimeout(tMem); try { history.replaceState(Object.assign({}, history.state, { y: Math.round(scrollY) }), "") } catch (e) {} }
  addEventListener("scroll", () => { clearTimeout(tMem); tMem = setTimeout(memoriser, 200) }, { passive: true });

  /* ---------- Description de chaque page (moteurs de recherche, partage) ---------- */
  const META = $('meta[name="description"]'), META_ACCUEIL = META.content;
  const court = (t, n = 158) => t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n - 1)) + "…";
  function description(r) {
    if (r.name === "oeuvre") { const o = parSlug.get(r.slug); return court(`${o.titre} (${o.technique}, ${o.dimensions}), œuvre originale de Cynthia Rimo. ${o.description}`) }
    return court({
      accueil: META_ACCUEIL,
      oeuvres: `Les ${OEUVRES.length} œuvres originales de Cynthia Rimo : collections, salle d’exposition, prix, techniques, formats et disponibilités.`,
      collectif: `Collectif Culotté, présidé par ${COL.presidente} : un espace de rencontres, de création et de partage. Vision, projets, événements, artistes, et candidatures ouvertes aux artistes et créateurs.`,
      candidature: "Déposer sa candidature au Collectif Culotté : artistes, créateurs et porteurs de projets artistiques, présentez votre univers et votre démarche.",
      lempreinte: `L’Empreinte – Art Gallery, ${D.galerie.adresse.join(", ")} : manifeste, reportage du vernissage, artistes exposés, horaires et visite.`,
      contact: "Contacter Cynthia Rimo et L’Empreinte – Art Gallery à Valbonne : téléphone, e-mail, WhatsApp, Instagram, adresse et horaires.",
    }[r.name] || META_ACCUEIL);
  }

  /* ---------- Transitions partagées (View Transitions) ---------- */
  function nommer(img) { $$("[data-vt-nom]").forEach(x => { x.style.viewTransitionName = ""; x.removeAttribute("data-vt-nom") }); if (img) { img.style.viewTransitionName = "oeuvre-visuel"; img.setAttribute("data-vt-nom", "") } }
  function nommerRetour() {
    if (!etat.retour) return;
    const visible = el => { if (!el) return false; const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight };
    const g = $(`#grille [data-slug="${etat.retour}"] img`), s = $(".toile[aria-current=true] img");
    nommer(visible(g) ? g : visible(s) ? s : null);
  }

  /* ---------- Routeur ---------- */
  const ANCIENNES = { manifeste: ["lempreinte", "manifeste"], artiste: ["accueil", "artiste"], portfolio: ["oeuvres", "boutique"], trouver: ["oeuvres", "boutique"], galerie: ["oeuvres"], visiter: ["lempreinte", "visite"], evenements: ["lempreinte", "vernissage"], vernissages: ["lempreinte", "vernissage"] };
  const THEMES = { accueil: "mur", oeuvres: "mur", oeuvre: "mur", collectif: "cerise", candidature: "rose", lempreinte: "empreinte", contact: "mur" };
  const COULEURS = { mur: "#f6f5f1", cerise: "#d3182a", rose: "#f7dcd6", nuit: "#0e0c0b", empreinte: "#f6f0e6" };
  function lireRoute() {
    const h = decodeURIComponent(location.hash.slice(1)) || window.CR_ROUTE || "";
    if (!h || h === "accueil") return { name: "accueil" };
    if (/^o\d\d$/.test(h)) { const o = OEUVRES[+h.slice(1) - 1]; return o ? { name: "oeuvre", slug: o.slug } : { name: "oeuvres" } }
    if (h.startsWith("oeuvre-")) return parSlug.has(h.slice(7)) ? { name: "oeuvre", slug: h.slice(7) } : { name: "oeuvres" };
    if (VUES[h] && h !== "oeuvre") return { name: h };
    if (ANCIENNES[h]) return { name: ANCIENNES[h][0], section: ANCIENNES[h][1] };
    return null;
  }
  function titre(r) {
    if (r.name === "oeuvre") { const o = parSlug.get(r.slug); return o.titre + " · Cynthia Rimo" }
    return { accueil: "Cynthia Rimo", oeuvres: "Les œuvres · Cynthia Rimo", collectif: "Collectif Culotté · Cynthia Rimo", candidature: "Déposer ma candidature · Collectif Culotté", lempreinte: "L’Empreinte – Art Gallery, Valbonne", contact: "Contact · Cynthia Rimo" }[r.name];
  }
  let actuelle = null, ici = location.hash, avant = null;
  function afficher(r, premiere) {
    // Position mémorisée de cette entrée d’historique : retour arrière / avant, rechargement
    const y = history.state && typeof history.state.y === "number" ? history.state.y : 0;
    const changer = () => {
      salle && salle.detruire(); salle = null; vueAC && vueAC.abort(); vueAC = new AbortController();
      const th = THEMES[r.name]; document.body.dataset.theme = th; $('meta[name="theme-color"]').content = COULEURS[th];
      vue.innerHTML = VUES[r.name](r);
      document.title = titre(r); META.content = description(r);
      $$(".nav a").forEach(a => { if (a.dataset.route === ({ oeuvre: "oeuvres", candidature: "collectif" }[r.name] || r.name)) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current") });
      (INIT[r.name] || (() => {}))(vueAC.signal);
      if (r.name !== "oeuvres") etat.retour = r.name === "oeuvre" ? r.slug : null;
      $$("[data-rail-liste]", vue).forEach(rail);
      ajuster();
      if (r.section) { const cible = document.getElementById(r.section); scrollTo(0, cible ? cible.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) : 0) } else scrollTo(0, y);
      if (r.name === "oeuvres") nommerRetour();
      majTete();
      reveler();
      if (!premiere) { const h1 = $("h1", vue); h1 && h1.focus({ preventScroll: true }) }
    };
    fermerTout();
    if (!premiere && document.startViewTransition && !reduit) {
      const t = document.startViewTransition(changer);
      t.ready.catch(() => {}); // transition sautée (navigation très rapide) : ce n’est pas une erreur
      t.updateCallbackDone.catch(e => console.error(e));
      t.finished.catch(() => {}).then(() => { if (r.name !== "oeuvres") nommer(null) });
    } else changer();
    actuelle = r;
  }
  function naviguer() { if (SANS_SPA) return; const r = lireRoute(); if (!r) return; if (r.name === "candidature" && window.CR_BOUTIQUE) { location.replace(urlCandidature()); return } avant = ici; ici = location.hash; afficher(r, !actuelle) }
  addEventListener("hashchange", () => { clearTimeout(tMem); naviguer() });

  /* ---------- Rails (glisser à la souris, flèches) ---------- */
  function rail(el) {
    const nav = el.previousElementSibling && el.previousElementSibling.querySelector(".rail-nav");
    nav && nav.addEventListener("click", e => { const b = e.target.closest("[data-rail]"); if (b) el.scrollBy({ left: +b.dataset.rail * el.clientWidth * .8, behavior: reduit ? "auto" : "smooth" }) }, { signal: vueAC.signal });
    if (!fin) return;
    let d = null, bouge = false;
    el.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" || e.button) return; d = { x: e.clientX, l: el.scrollLeft }; bouge = false }, { signal: vueAC.signal });
    addEventListener("pointermove", e => { if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 6) { bouge = true; el.classList.add("tire") } if (bouge) el.scrollLeft = d.l - dx }, { signal: vueAC.signal });
    addEventListener("pointerup", () => { if (!d) return; d = null; el.classList.remove("tire"); setTimeout(() => bouge = false, 0) }, { signal: vueAC.signal });
    el.addEventListener("click", e => { if (bouge) { e.preventDefault(); e.stopPropagation() } }, { capture: true, signal: vueAC.signal });
  }

  /* ---------- En-tête, menu, tiroirs ---------- */
  function majTete() { tete.classList.toggle("defile", scrollY > 24) }
  let qT = 0; addEventListener("scroll", () => { if (!qT) qT = requestAnimationFrame(() => { qT = 0; majTete() }) }, { passive: true });
  const menu = $("#menu"), btnMenu = $("#btn-menu"), voile = $("#voile"), lienSkip = $(".skip"), pied = $("#pied");
  // Panneau ouvert : le reste de la page devient inerte (ni clic, ni tabulation, ni lecteur d’écran)
  function majFond() {
    const plein = ["zoom", "visionneuse"].some(id => document.getElementById(id).classList.contains("ouvert")) || !!$(".tiroir.ouvert");
    const fond = plein || menu.classList.contains("ouvert");
    [lienSkip, vue, pied].forEach(el => { el.inert = fond });
    tete.inert = plein;
  }
  function ouvrirMenu(o) { menu.classList.toggle("ouvert", o); menu.inert = !o; btnMenu.setAttribute("aria-expanded", String(o)); document.documentElement.style.overflow = o ? "hidden" : ""; majFond(); if (o) menu.querySelector("a").focus({ preventScroll: true }) }
  btnMenu.addEventListener("click", () => ouvrirMenu(!menu.classList.contains("ouvert")));
  function tiroir(id, o) {
    const t = $("#" + id), btn = $(`[aria-controls="${id}"]`), avaitFocus = t.contains(document.activeElement);
    $$(".tiroir.ouvert").forEach(x => { if (x !== t) { x.classList.remove("ouvert"); x.inert = true } });
    t.classList.toggle("ouvert", o); t.inert = !o; btn && btn.setAttribute("aria-expanded", String(o));
    voile.classList.toggle("ouvert", o); document.documentElement.style.overflow = o ? "hidden" : "";
    majFond();
    if (o) { const f = t.querySelector("[data-fermer]"); f && f.focus({ preventScroll: true }) }
    else if (avaitFocus && btn && !btn.hidden) btn.focus({ preventScroll: true }); // le focus revient au bouton qui l’a ouvert
  }
  function fermerTout() {
    ouvrirMenu(false);
    $$(".tiroir.ouvert").forEach(t => tiroir(t.id, false));
    fermerZoom(); fermerVisionneuse();
    const d = $("#chez-moi"); d.open && d.close();
  }
  $("#btn-selection").addEventListener("click", () => tiroir("tiroir-selection", true));
  $("#btn-panier").addEventListener("click", () => tiroir("tiroir-panier", true));
  voile.addEventListener("click", () => $$(".tiroir.ouvert").forEach(t => tiroir(t.id, false)));

  /* ---------- Explorer l’œuvre (zoom) ---------- */
  const zoom = $("#zoom"), zImg = zoom.querySelector("img");
  let zOuvreur = null, zTire = null;
  function ouvrirZoom(o, depuis) {
    zOuvreur = depuis; zImg.src = o.image.src; zImg.alt = o.image.alt; zoom.classList.remove("grossi");
    zoom.classList.add("ouvert"); zoom.inert = false; document.documentElement.style.overflow = "hidden"; majFond();
    zoom.querySelector(".zoom__fermer").focus({ preventScroll: true });
  }
  function fermerZoom() { if (!zoom.classList.contains("ouvert")) return; zoom.classList.remove("ouvert", "grossi"); zoom.inert = true; document.documentElement.style.overflow = ""; majFond(); zOuvreur && zOuvreur.focus({ preventScroll: true }) }
  const origine = e => { const r = zImg.getBoundingClientRect(); zImg.style.setProperty("--ox", Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)) + "%"); zImg.style.setProperty("--oy", Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)) + "%") };
  zoom.addEventListener("click", e => { if (e.target.closest(".zoom__fermer")) return fermerZoom(); if (zTire && zTire.bouge) return; if (!zoom.classList.contains("grossi")) origine(e); zoom.classList.toggle("grossi") });
  zoom.addEventListener("pointermove", e => { if (!zoom.classList.contains("grossi")) return; if (e.pointerType === "mouse") return origine(e); if (zTire) { const dx = e.clientX - zTire.x, dy = e.clientY - zTire.y; if (Math.abs(dx) + Math.abs(dy) > 6) zTire.bouge = true; zImg.style.setProperty("--ox", Math.max(0, Math.min(100, zTire.ox - dx / 3)) + "%"); zImg.style.setProperty("--oy", Math.max(0, Math.min(100, zTire.oy - dy / 3)) + "%") } });
  zoom.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") return; zTire = { x: e.clientX, y: e.clientY, ox: parseFloat(zImg.style.getPropertyValue("--ox")) || 50, oy: parseFloat(zImg.style.getPropertyValue("--oy")) || 50, bouge: false } });
  zoom.addEventListener("pointerup", () => setTimeout(() => zTire = null, 0));

  /* ---------- Visionneuse (photos du vernissage) ---------- */
  const PHOTOS = D.galerie.reportage.chapters.flatMap(c => c.photos);
  const vis = $("#visionneuse"), vImg = vis.querySelector("img"), vCap = vis.querySelector("figcaption"), vNum = vis.querySelector(".visionneuse__bas span");
  let vI = 0, vOuvreur = null, vX = 0;
  function montrer(i) { const sens = i > vI ? 1 : i < vI ? -1 : 0; vI = (i + PHOTOS.length) % PHOTOS.length; const p = PHOTOS[vI]; const voir = () => { vImg.style.opacity = 1; vImg.classList.remove("entre"); void vImg.offsetWidth; vImg.classList.add("entre") }; vImg.style.opacity = 0; vImg.style.setProperty("--vx", sens * 28 + "px"); vImg.onload = voir; vImg.alt = p.alt; if (vImg.getAttribute("src") === p.src && vImg.complete) voir(); else vImg.src = p.src; vCap.textContent = p.caption; vNum.textContent = pad(vI + 1) + " / " + pad(PHOTOS.length); [1, -1].forEach(d => { (new Image()).src = PHOTOS[(vI + d + PHOTOS.length) % PHOTOS.length].src }) }
  function ouvrirVisionneuse(i, depuis) { vOuvreur = depuis; montrer(i); vis.classList.add("ouvert"); vis.inert = false; document.documentElement.style.overflow = "hidden"; majFond(); vis.querySelector(".visionneuse__fermer").focus({ preventScroll: true }) }
  function fermerVisionneuse() { if (!vis.classList.contains("ouvert")) return; vis.classList.remove("ouvert"); vis.inert = true; document.documentElement.style.overflow = ""; majFond(); vOuvreur && vOuvreur.focus({ preventScroll: true }) }
  vis.addEventListener("click", e => { const p = e.target.closest("[data-pas]"); if (p) return montrer(vI + +p.dataset.pas); if (e.target.closest(".visionneuse__fermer") || e.target === vis) fermerVisionneuse() });
  vis.addEventListener("pointerdown", e => vX = e.clientX);
  vis.addEventListener("pointerup", e => { const dx = e.clientX - vX; if (Math.abs(dx) > 50 && !e.target.closest("button")) montrer(vI + (dx < 0 ? 1 : -1)) });

  /* ---------- Voir chez moi ---------- */
  const dlg = $("#chez-moi");
  $("#murs").innerHTML = MURS.map((c, k) => `<button type="button" style="background:${c}" aria-label="Mur ${NOMS_MURS[k]}" data-mur="${c}" aria-pressed="${k === 0}"></button>`).join("");
  $("#murs").addEventListener("click", e => { const b = e.target.closest("[data-mur]"); if (!b) return; $("#piece").style.setProperty("--wc", b.dataset.mur); $$("#murs button").forEach(x => x.setAttribute("aria-pressed", String(x === b))) });
  function chezMoi(o) {
    const asp = o.image.l / o.image.h, mx = o.formatMax, w = asp >= 1 ? mx : mx * asp, h = asp >= 1 ? mx / asp : mx, c = $("#piece-cadre");
    $("#chez-moi-titre").textContent = o.titre + " chez vous"; c.querySelector("img").src = o.image.vignette;
    c.style.width = (w / 320 * 100) + "%"; c.style.height = (h / 240 * 100) + "%"; c.style.bottom = Math.min(56.2, 96 - h / 240 * 100) + "%";
    $("#chez-moi-note").textContent = "Aperçu à l’échelle : " + o.dimensions + " au-dessus d’un canapé de 210 cm. Indicatif, les proportions sont respectées.";
    dlg.showModal();
  }
  dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-fermer]")) dlg.close() });

  /* ---------- Toast & copie ---------- */
  let tT = 0; function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("vu"); clearTimeout(tT); tT = setTimeout(() => el.classList.remove("vu"), 2400) }
  async function copier(b) { const v = b.dataset.copier; try { await navigator.clipboard.writeText(v); toast("Copié : " + v) } catch (e) { const s = getSelection(), r = document.createRange(), cible = b.previousElementSibling || b.parentElement; r.selectNodeContents(cible); s.removeAllRanges(); s.addRange(r); toast("Sélectionnez puis copiez : " + v) } }

  /* ---------- Clics délégués ---------- */
  document.addEventListener("click", async e => {
    const t = e.target;
    const skip = t.closest("[data-skip]"); if (skip) { e.preventDefault(); const h = $("h1", vue) || vue; h.focus(); return }
    if (SANS_SPA) { const a = t.closest('a[href^="#"]'); if (a && a.getAttribute("href").length > 1) { e.preventDefault(); location.href = (window.CR_RACINE || "/") + a.getAttribute("href"); return } }
    if (t.closest('a[href^="#"]')) memoriser();
    const c = t.closest("[data-coeur]"); if (c) { e.preventDefault(); basculerSelection(c.dataset.coeur); return }
    const ret = t.closest("[data-retirer]"); if (ret) { basculerSelection(ret.dataset.retirer); return }
    const achat = t.closest("[data-achat]");
    if (achat && !achat.getAttribute("href")) {
      e.preventDefault(); const slug = achat.dataset.achat || achat.dataset.slug;
      if (!B.active || !slug) return;
      achat.setAttribute("aria-disabled", "true");
      try { await B.ajouter(slug); tiroir("tiroir-panier", true) } catch (err) { toast(err.message) } finally { achat.removeAttribute("aria-disabled") }
      return;
    }
    const lg = t.closest("[data-ligne]"); if (lg) { try { await B.retirer(lg.dataset.ligne) } catch (err) { toast(err.message) } return }
    const pay = t.closest("[data-payer]"); if (pay) { pay.setAttribute("aria-disabled", "true"); try { await B.payer() } catch (err) { toast(err.message) } finally { pay.removeAttribute("aria-disabled") } return }
    const cr = t.closest("[data-creation]"); if (cr) { etat.contact = { sujet: "creation", oeuvre: cr.dataset.creation }; memoriser(); location.hash = "contact"; return }
    const su = t.closest("a[data-sujet]"); if (su) { etat.contact = { sujet: su.dataset.sujet } }
    const z = t.closest("[data-zoom]"); if (z) { ouvrirZoom(parSlug.get(z.dataset.zoom), z); return }
    const cm = t.closest("[data-chez-moi]"); if (cm) { chezMoi(parSlug.get(cm.dataset.chezMoi)); return }
    const cp = t.closest("[data-copier]"); if (cp) { copier(cp); return }
    const df = t.closest("[data-defiler]"); if (df) { const el = document.getElementById(df.dataset.defiler); el && el.scrollIntoView({ behavior: reduit ? "auto" : "smooth" }); return }
    const ph = t.closest("[data-photo]"); if (ph) { ouvrirVisionneuse(+ph.dataset.photo, ph); return }
    const onglet = t.closest("[data-col]"); if (onglet) { etat.col = onglet.dataset.col; majCollection(true); majGrille(); return }
    const puce = t.closest("#filtres [data-g]"); if (puce) { etat.F[puce.dataset.g] = puce.dataset.v; $$(`#filtres [data-g="${puce.dataset.g}"]`).forEach(x => x.setAttribute("aria-pressed", String(x === puce))); majGrille(); return }
    const vt = t.closest("a[data-vt]"); if (vt) { nommer(vt.querySelector("img")); return }
    const vs = t.closest("a[data-vt-salle]"); if (vs) { const im = $(".toile[aria-current=true] img"); im && nommer(im); return }
    // « Les œuvres » depuis une fiche ouverte depuis la galerie : vrai retour arrière (même position, même œuvre)
    const rt = t.closest("a[data-retour]"); if (rt) { etat.retour = rt.dataset.retour; if (avant === rt.getAttribute("href")) { e.preventDefault(); history.back() } return }
    if (t.closest("[data-fermer]") && t.closest(".tiroir")) { tiroir(t.closest(".tiroir").id, false); return }
    if (t.closest(".menu a")) ouvrirMenu(false);
  });
  addEventListener("keydown", e => {
    if (e.key === "Escape") { if (zoom.classList.contains("ouvert")) fermerZoom(); else if (vis.classList.contains("ouvert")) fermerVisionneuse(); else if ($(".tiroir.ouvert")) $$(".tiroir.ouvert").forEach(t => tiroir(t.id, false)); else if (menu.classList.contains("ouvert")) { ouvrirMenu(false); btnMenu.focus() } }
    if (vis.classList.contains("ouvert")) { if (e.key === "ArrowRight") montrer(vI + 1); if (e.key === "ArrowLeft") montrer(vI - 1) }
  });

  /* ---------- Pied de page ---------- */
  $("#pied").innerHTML = `
    <p class="pied__nom etroit" aria-hidden="true">Cynthia Rimo</p>
    <div class="pied__grille">
      <nav class="pied__col" aria-label="Univers"><p class="label">Univers</p><a href="#oeuvres">Les œuvres</a><a href="#collectif">Collectif Culotté</a><a href="#lempreinte">L’Empreinte</a><a href="#contact">Contact</a></nav>
      <div class="pied__col"><p class="label">La galerie</p>${D.galerie.adresse.map(l => `<span>${esc(l)}</span>`).join("")}<span>Aujourd’hui : ${esc(D.galerie.horaires[jour].hours)}</span></div>
      <div class="pied__col"><p class="label">Contact</p><span>${esc(TEL.label)}</span><span>${esc(EMAIL)}</span><a href="${WA}" target="_blank" rel="noopener">WhatsApp</a></div>
      <div class="pied__col"><p class="label">Suivre</p><a href="${esc(D.contact.instagram.url)}" target="_blank" rel="noopener">Instagram ${esc(D.contact.instagram.compte)}</a><a href="${esc(D.contact.facebook)}" target="_blank" rel="noopener">Facebook</a></div>
    </div>
    ${(window.CR_POLITIQUES || []).length ? `<nav class="pied__legal" aria-label="Informations légales">${window.CR_POLITIQUES.map(p => `<a href="${esc(p.url)}">${esc(p.titre)}</a>`).join("")}</nav>` : ""}
    <div class="pied__bas"><img src="${D.galerie.logo.src}" alt="${esc(D.galerie.logo.alt)}" width="500" height="379" loading="lazy"><span>${esc(D.footer)}</span></div>`;

  /* ---------- Démarrage ---------- */
  majSelection(); majPanier();
  B.surChangement(majPanier);
  naviguer();
  if (!actuelle && !SANS_SPA) afficher({ name: "accueil" }, true);
  if (SANS_SPA) {
    // Page Shopify de candidature : même habillage que le collectif, validation et protection du formulaire
    const cand = $(".cand__form");
    if (cand) { document.body.dataset.theme = "rose"; $('meta[name="theme-color"]').content = COULEURS.rose; $$('.nav a[data-route="collectif"]').forEach(a => a.setAttribute("aria-current", "page")); formulaireCandidature(cand); const ok = $(".cand__form .cand__merci");
      // après l’envoi, Shopify revient sur #contact_form : l’ancre retire le focus au chargement, on le pose ensuite
      if (ok) { const poser = () => setTimeout(() => ok.focus({ preventScroll: true }), 60); document.readyState === "complete" ? poser() : addEventListener("load", poser, { once: true }) } }
    reveler(); ajuster();
  }
  // Shopify : une fois prix et disponibilités lus, la vue courante est redessinée
  // (le thème Shopify les fournit dès le chargement : synchroniser() répond false, rien à redessiner)
  B.active && B.synchroniser().then(change => { if (change !== false && actuelle && scrollY < 40) afficher(actuelle, true) });
  if (window.CR_OUVRIR_PANIER && B.active) tiroir("tiroir-panier", true);
})();
