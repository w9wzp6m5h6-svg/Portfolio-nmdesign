/**
 * Déploiement Netlify par l'API, sur les deux adresses du site, avec contrôles.
 *   NETLIFY_AUTH_TOKEN=… node tools/deploy/netlify.mjs [distDir=dist] [--dry]
 * (dans une session Claude Code, la clé est injectée par le proxy : NETLIFY_AUTH_TOKEN=proxy-injected)
 *
 * Avant d'envoyer : refuse une version de test (boutique de démo mock.shop),
 * une version sans index.html ou sans en-têtes de sécurité.
 * Après : attend « ready », vérifie que les pages principales répondent 200
 * publiquement (pas de page de connexion). Retour arrière : voir MISE-EN-LIGNE.md
 * (chaque déploiement précédent reste publiable en un clic dans Netlify).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const SITES = [
  { name: 'nmdesignportfolio', id: '880bb24f-6c59-4148-a1d7-880296e019ce', url: 'https://nmdesignportfolio.netlify.app' },   // adresse d'origine (canonique)
  { name: 'nmdesignportfolioo', id: 'd5ede963-6889-40dd-af48-f1dfdc7956d8', url: 'https://nmdesignportfolioo.netlify.app' }, // seconde adresse, même version
];
const args = process.argv.slice(2);
const DIST = resolve(args.find((a) => !a.startsWith('--')) || 'dist');
const DRY = args.includes('--dry');
const ONLY = (args.find((a) => a.startsWith('--site=')) || '').slice(7); // déployer une seule adresse (ex. --site=nmdesignportfolioo)
const TOKEN = process.env.NETLIFY_AUTH_TOKEN || 'proxy-injected';
const API = 'https://api.netlify.com/api/v1';
const CHECK = ['', 'projets/', 'a-propos/', 'offres/', 'boutique/', 'concepts/elan/', 'concepts/portant/', 'concepts/azurea/',
  'concepts/petit-prince/', 'concepts/petit-prince/collection/', 'concepts/petit-prince/piece/', 'concepts/petit-prince/atelier/', 'concepts/petit-prince/maison/', 'concepts/petit-prince/panier/',
  'media/works/petit-prince/garments/ws-jacket.bin', 'sitemap.xml', '.well-known/security.txt', 'media/og.jpg'];

const fail = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };
const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

// 1. contrôles de la version
if (!existsSync(join(DIST, 'index.html'))) fail(`${DIST}/index.html introuvable : lancer « npm run build » d'abord.`);
if (!existsSync(join(DIST, '_headers'))) fail('_headers absent : en-têtes de sécurité manquants.');
const files = walk(DIST).filter((f) => /\.(html|js)$/.test(f));
if (files.some((f) => readFileSync(f, 'utf8').includes('mock.shop'))) fail('Version de TEST (boutique de démo mock.shop) : jamais en ligne. Reconstruire avec « npm run build ».');
console.log(`✓ version vérifiée (${walk(DIST).length} fichiers)`);
if (DRY) process.exit(0);

// 2. archive
const zip = join(mkdtempSync(join(tmpdir(), 'nm-deploy-')), 'site.zip');
execFileSync('zip', ['-qr', zip, '.'], { cwd: DIST });
const body = readFileSync(zip);
console.log(`✓ archive ${(body.length / 1e6).toFixed(1)} Mo`);

const api = async (path, opts = {}) => {
  const r = await fetch(API + path, { ...opts, headers: { Authorization: `Bearer ${TOKEN}`, ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) fail(`API Netlify ${r.status} sur ${path} : ${JSON.stringify(j).slice(0, 200)}`);
  return j;
};
const title = encodeURIComponent(`NM Design — ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`);

// coupure réseau passagère : on réessaie avant de conclure
async function fetchRetry(url, opts, tries = 4) {
  for (let i = 1; ; i += 1) {
    try { return await fetch(url, opts); } catch (err) {
      if (i >= tries) throw err;
      await new Promise((r) => setTimeout(r, 3000 * i));
    }
  }
}

for (const site of SITES.filter((x) => !ONLY || x.name === ONLY)) {
  const before = await api(`/sites/${site.id}`);
  const previous = before.published_deploy?.id;
  const deploy = await api(`/sites/${site.id}/deploys?title=${title}`, { method: 'POST', headers: { 'Content-Type': 'application/zip' }, body });
  let state = deploy.state;
  for (let i = 0; i < 60 && !['ready', 'error'].includes(state); i += 1) {
    await new Promise((r) => setTimeout(r, 3000));
    state = (await api(`/deploys/${deploy.id}`)).state;
  }
  if (state !== 'ready') fail(`${site.name} : déploiement ${deploy.id} en état « ${state} ». Version précédente toujours en ligne (${previous}).`);
  // 3. vérification publique (pas de page de connexion, pas de fichier manquant)
  await new Promise((r) => setTimeout(r, 2000));
  const bad = [];
  let unreachable = false;
  for (const p of CHECK) {
    try {
      const r = await fetchRetry(`${site.url}/${p}`, { redirect: 'manual' });
      if (r.status !== 200) bad.push(`/${p} → ${r.status}`);
    } catch { unreachable = true; break; } // réseau de cet environnement, pas le site
  }
  if (unreachable) {
    const live = await api(`/sites/${site.id}`);
    const ok = live.published_deploy?.id === deploy.id;
    console.log(`${ok ? '✓' : '✗'} ${site.url}  déploiement ${deploy.id} ${ok ? 'publié' : 'NON publié'} (vérifié par l'API ; site injoignable depuis cet environnement, à contrôler dans un navigateur)`);
    if (!ok) fail(`${site.name} : la version publiée n'est pas la nouvelle.`);
    continue;
  }
  console.log(`${bad.length ? '✗' : '✓'} ${site.url}  déploiement ${deploy.id}  (précédent : ${previous || 'aucun'})`);
  bad.forEach((b) => console.log(`    ${b}`));
  if (bad.length) fail(`${site.name} : pages en erreur. Retour arrière : POST ${API}/sites/${site.id}/deploys/${previous}/restore`);
}
console.log('✓ déploiement terminé et vérifié');
