# Mise en ligne

## 0. Où est le site aujourd'hui (Netlify)

| Adresse | Site Netlify | Rôle |
| --- | --- | --- |
| **https://nmdesignportfolio.netlify.app** | `nmdesignportfolio` (id `880bb24f-…`) | Adresse d'origine, **canonique** (partages, Instagram, référencement). Recréée le 29/11/2026 : l'ancien site de ce nom avait disparu (« site introuvable »). |
| https://nmdesignportfolioo.netlify.app | `nmdesignportfolioo` (id `d5ede963-…`) | Seconde adresse créée le 28/11, **même version** déployée sur les deux. |

Compte Netlify : `noah-milsztajn`. Les deux sites sont publics en production (protection « Netlify login » limitée aux aperçus).

**Déployer** (depuis le dépôt, version vérifiée) :
```bash
npm run build
NETLIFY_AUTH_TOKEN=<clé personnelle Netlify> NODE_USE_ENV_PROXY=1 node tools/deploy/netlify.mjs dist
```
Le script refuse une version de test (boutique de démo), envoie la même version sur les deux adresses, attend la fin, puis vérifie que les pages principales répondent publiquement (200, sans page de connexion).

**Revenir à la version précédente** : Netlify → site → *Deploys* → choisir l'ancien déploiement → **Publish deploy** (instantané). Ou par l'API : `POST /api/v1/sites/{id}/deploys/{deploy_id}/restore`. Les anciens déploiements ne sont jamais supprimés par une mise à jour.

**Sans la clé** (glisser-déposer) : Netlify → site `nmdesignportfolio` → *Deploys* → déposer le dossier `dist` dans la zone « Drag and drop » **de ce site** (et non sur la page d'accueil de Netlify Drop, qui crée un nouveau site à une autre adresse).

## Checklist d'origine

Le site est prêt techniquement. Ces étapes demandent **ton intervention** (compte, domaine, informations légales) : je ne peux pas les faire à ta place.

## 1. Avant de publier (obligatoire)

- [ ] **Mentions légales** — dans `src/data/site.js` → `legal` : statut (ex. micro‑entreprise), SIRET, adresse professionnelle ou de domiciliation, mention TVA si elle te concerne, et l'hébergeur (nom, adresse, site). En France, ces informations sont obligatoires pour une activité professionnelle. Tant qu'elles manquent, le build affiche un avertissement et les lignes vides ne sont pas affichées.
- [ ] **Domaine** — achète le domaine (ex. `noahmilsztajn.fr`) chez un registrar (OVH, Gandi, Infomaniak…).
- [ ] **Adresse publique** — crée un fichier `.env` à la racine (copie de `.env.example`) avec `SITE_URL=https://www.ton-domaine.fr`, puis `npm run build`. Le build ajoute alors la balise canonical, `og:url`, les URL absolues de l'image de partage et génère `sitemap.xml` + `robots.txt`.

## 2. Héberger

Recommandé : **Vercel**. `vercel.json` fixe tout : framework Vite, installation `npm ci`, build `npm run build`, dossier `dist`, barre oblique finale sur les URL, en-têtes de sécurité et cache des fichiers versionnés. Node.js 20.9 ou plus récent (`engines` dans `package.json`). Autres choix : Netlify, Cloudflare Pages (fichier `_headers` inclus), OVH, o2switch (fichier `.htaccess` inclus). Évite GitHub Pages : il n'accepte pas les en-têtes de sécurité. Relie ensuite ton domaine dans l'interface de l'hébergeur (il donne les enregistrements DNS à copier chez le registrar) et active le HTTPS (automatique chez Vercel, Netlify, Cloudflare).

**Sécurité des comptes** (double authentification Gmail, GitHub, hébergeur, domaine ; réglages Vercel) : suis `SECURITE.md`, section 3.

Vérifie ensuite sur le site en ligne :
- [ ] `https://ton-domaine/robots.txt` et `https://ton-domaine/sitemap.xml` s'ouvrent ;
- [ ] l'aperçu de partage (colle l'URL dans WhatsApp, iMessage ou https://www.opengraph.xyz) ;
- [ ] le formulaire « Démarrer un projet » et les liens e‑mail / Instagram depuis ton iPhone et un ordinateur ;
- [ ] les en-têtes de sécurité : colle l'adresse du site sur https://securityheaders.com (Content-Security-Policy, Strict-Transport-Security, X-Frame-Options… doivent apparaître) ;
- [ ] `https://ton-domaine/.well-known/security.txt` s'ouvre.

## 3. Formulaire « Démarrer un projet »

**Par défaut (aucune configuration)** : à l'envoi, la messagerie du visiteur s'ouvre avec la demande déjà rédigée, adressée à `nm.officestudiodesign@gmail.com`, objet « Demande de projet — Noah Milsztajn ». Le site l'explique clairement et propose de copier la demande si aucune messagerie ne s'ouvre (fréquent sur un ordinateur sans application mail configurée). Aucun faux message « envoyé ».

**Envoi direct (recommandé une fois en ligne)** : crée un formulaire gratuit chez **Formspree** (https://formspree.io) ou **Web3Forms** (https://web3forms.com) avec ton adresse Gmail, puis dans `.env` :

```
# Formspree
VITE_FORM_ENDPOINT=https://formspree.io/f/xxxxxxx
# ou Web3Forms
VITE_FORM_ENDPOINT=https://api.web3forms.com/submit
VITE_FORM_ACCESS_KEY=ta-cle-publique
```

Rebuild (`npm run build`), republie `dist/`, puis **envoie‑toi une demande de test**. La confirmation « Demande envoyée » n'apparaît que si le service répond positivement ; en cas d'échec, le visiteur peut basculer sur l'e‑mail. Mets aussi à jour l'hébergeur et le service d'envoi dans les mentions légales (le texte de confidentialité s'adapte automatiquement).

## 4. Google Search Console

Le site n'est **pas** indexé tant que ces étapes ne sont pas faites (et Google peut prendre de quelques jours à quelques semaines).

1. Va sur https://search.google.com/search-console avec ton compte Google.
2. **Ajouter une propriété** → type **Domaine** → saisis `ton-domaine.fr`.
3. Google affiche un enregistrement **TXT** : ajoute‑le dans la zone DNS de ton registrar, attends quelques minutes, clique **Valider**.
4. Menu **Sitemaps** → saisis `sitemap.xml` → **Envoyer**.
5. Menu **Inspection de l'URL** → colle `https://ton-domaine.fr/` → **Demander une indexation**.
6. Quelques jours plus tard, consulte **Pages** (erreurs d'indexation) et **Expérience** (Core Web Vitals sur mobile).

Pour la recherche locale (« web designer Valbonne »…), crée aussi une fiche **Google Business Profile** (zone desservie, sans adresse publique si tu travailles chez toi) avec le lien vers le site.

## 5. Ce qui est déjà en place

- Titre et description pensés pour la recherche (« Noah Milsztajn — Web designer & créatif digital · Côte d'Azur »).
- Un seul H1, hiérarchie H2/H3 par section, textes alternatifs sur toutes les images.
- Open Graph + Twitter card, image de partage 1200 × 630.
- Données structurées schema.org (Person + ProfessionalService avec zones desservies et formules) : vérifiables sur https://search.google.com/test/rich-results une fois en ligne.
- Aucun cookie, aucun traceur, aucune police ou script tiers.
- Content-Security-Policy stricte sur chaque page, en-têtes de sécurité HTTP, `security.txt` (détails dans `SECURITE.md`).
- Quatre pages indexables, chacune avec son titre et sa description : Accueil, Projets (`/projets/`), À propos (`/a-propos/`), Offres (`/offres/`). Elles sont toutes dans le sitemap.
- Les études de cas s'ouvrent par `#/work/…` par-dessus la page : elles ne sont pas des pages indexables séparées.

## 6. Lien direct pour ta prospection

`https://ton-domaine.fr/#demarrer` (ou `/offres/#demarrer`) ouvre directement le formulaire de demande de projet — utile dans ta bio Instagram ou tes messages.


## Mettre à jour un site Netlify déposé à la main (Netlify Drop)

1. `npm run build` (ou récupérer le dossier `dist/` de l'archive).
2. Sur app.netlify.com → le site → onglet **Deploys** → glisser le dossier `dist` dans la zone « Drag and drop your site output folder here ».
3. L'ancienne version reste dans l'historique **Deploys** : en cas de problème, l'ouvrir puis **Publish deploy** pour revenir en arrière.
4. Vérifier depuis Instagram (lien en bio, ou lien envoyé à soi-même en message privé) sur iPhone.


## Instagram (iPhone) : vérifier et corriger un lien qui ne s'ouvre pas

Le site ne contient plus rien de connu pour bloquer les navigateurs intégrés (voir SECURITE.md). Si le lien échoue encore depuis Instagram :

1. **Page de diagnostic** : envoyez-vous en message privé Instagram le lien `https://nmdesignportfolio.netlify.app/diagnostic/`, ouvrez-le depuis Instagram, appuyez sur « Copier le rapport ». Cette page n'est liée nulle part et n'est pas indexée.
   - Si elle **ne s'ouvre pas non plus** (alors qu'elle n'a presque rien) : le blocage vient d'Instagram (vérification du lien par Meta, réputation des adresses `netlify.app` partagées par des milliers de sites), pas du code.
   - Si elle s'ouvre et que l'accueil affiche une erreur dans le cadre : le rapport donne l'erreur exacte.
2. **Partage Meta** : collez l'adresse dans l'outil de débogage du partage de Meta (Sharing Debugger) et demandez une nouvelle analyse (« Scrape Again ») ; il signale aussi un lien bloqué.
3. **Nom de domaine à vous** (le plus fiable) : un domaine personnel (ex. `nmdesign.fr`) relié au site Netlify évite la réputation partagée de `netlify.app`. Ensuite, mettre la nouvelle adresse dans `src/data/site.js` → `url`, puis reconstruire.
4. Dans Instagram : menu ⋯ du navigateur intégré → paramètres du navigateur → effacer les données de navigation, puis réessayer.
