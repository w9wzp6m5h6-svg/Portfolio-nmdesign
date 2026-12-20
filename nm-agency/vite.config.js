import { defineConfig, loadEnv } from 'vite';
import { resolve, extname } from 'node:path';
import { existsSync, mkdirSync, copyFileSync, createReadStream, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

/**
 * NM Agency — nouvelle façade du portfolio NM Design, construite à côté du site actuel (qui reste intact).
 *   npx vite --config nm-agency/vite.config.js           (développement, http://localhost:5190)
 *   npx vite build --config nm-agency/vite.config.js     (→ nm-agency/dist)
 *
 * Les projets viennent directement du portfolio (src/data/projects.js, filtré par src/data/work.js) : mêmes textes, mêmes statuts.
 * Leurs images ne sont pas dupliquées dans le dépôt : le plugin ci-dessous les sert depuis public/
 * en développement et copie au build uniquement les fichiers que les projets utilisent.
 */
const root = resolve(__dirname);
const PORTFOLIO_PUBLIC = resolve(root, '../public');

async function portfolioMedia() {
  // les projets réellement affichés (src/data/work.js : projets du portfolio, sans les non publiés)
  const { work: projects } = await import(pathToFileURL(resolve(root, 'src/data/work.js')).href);
  const files = new Set();
  const walk = (o) => {
    if (!o) return;
    if (typeof o === 'string') {
      for (const part of o.split(',')) {
        const p = part.trim().split(' ')[0].replace(/^\.\//, '');
        if (/^media\/works\/.+\.(webp|jpe?g|png|avif|mp4|webm)$/.test(p)) files.add(p);
      }
    } else if (Array.isArray(o)) o.forEach(walk);
    else if (typeof o === 'object') Object.values(o).forEach(walk);
  };
  walk(projects);
  return [...files];
}

const TYPES = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm' };

function portfolioMediaPlugin() {
  let outDir = resolve(root, 'dist');
  return {
      name: 'nm-agency-portfolio-media',
      configResolved(c) { outDir = c.build.outDir; },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = decodeURIComponent((req.url || '').split('?')[0]);
          const m = url.match(/\/(media\/works\/.+)$/);
          if (!m) return next();
          const file = resolve(PORTFOLIO_PUBLIC, m[1]);
          if (!file.startsWith(PORTFOLIO_PUBLIC) || !existsSync(file)) return next();
          res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
          res.setHeader('Content-Length', statSync(file).size);
          createReadStream(file).pipe(res);
        });
      },
      async writeBundle() {
        const files = await portfolioMedia();
        for (const f of files) {
          const src = resolve(PORTFOLIO_PUBLIC, f);
          if (!existsSync(src)) { this.warn(`média absent : ${f}`); continue; }
          const dst = resolve(outDir, f);
          mkdirSync(resolve(dst, '..'), { recursive: true });
          copyFileSync(src, dst);
        }
        this.info?.(`${files.length} médias du portfolio copiés`);
      },
    };
  }

  /**
   * Sécurité (même principe que le portfolio, voir ../SECURITE.md).
   *  - Content-Security-Policy en <meta> sur chaque page, au build : scripts, styles, polices et médias
   *    du site uniquement, sans 'unsafe-inline' ni 'unsafe-eval'. Seule l'adresse du service de
   *    formulaire (VITE_FORM_ENDPOINT, en https) s'ajoute à connect-src.
   *  - En-têtes HTTP : la liste ci-dessous produit _headers (Netlify) et sert aussi à `vite preview`,
   *    pour que la prévisualisation teste exactement la politique publiée.
   */
  const HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  };

  function formOrigin(endpoint) {
    if (!endpoint) return '';
    let url;
    try { url = new URL(endpoint); } catch { throw new Error(`VITE_FORM_ENDPOINT invalide : « ${endpoint} »`); }
    if (url.protocol !== 'https:') throw new Error('VITE_FORM_ENDPOINT doit commencer par https://');
    return url.origin;
  }

  function securityPlugin(endpoint) {
    const origin = formOrigin(endpoint || '');
    const sha256 = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;
    // seule exception : le script d'une ligne qui passe <html> de no-js à js, autorisé par son empreinte
    const policy = (scriptHashes) => [
      "default-src 'self'",
      ["script-src 'self'", ...scriptHashes].join(' '),
      "style-src 'self'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "media-src 'self'",
      ['connect-src', "'self'", origin].filter(Boolean).join(' '),
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ');
    return {
      name: 'nm-agency-security',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler(html) {
        if (/<style[\s>]|\sstyle="/.test(html)) throw new Error('nm-agency-security : style en ligne interdit par la CSP');
        const charset = '<meta charset="utf-8" />';
        if (html.split(charset).length !== 2) throw new Error('nm-agency-security : <meta charset> introuvable ou en double');
        const hashes = [...new Set([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => sha256(m[1])))];
        return html.replace(charset, `${charset}\n  <meta http-equiv="Content-Security-Policy" content="${policy(hashes)}" />`);
      } },
      generateBundle() {
        const lines = Object.entries(HEADERS).map(([k, v]) => `  ${k}: ${v}`).join('\n');
        this.emitFile({ type: 'asset', fileName: '_headers', source: `# Généré au build (nm-agency/vite.config.js → HEADERS)\n/*\n${lines}\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n` });
      },
    };
  }

  /**
   * Préchargement des deux polices du haut de page (Archivo et Geist Mono, alphabet latin) :
   * sans lui, elles arrivaient après le premier affichage et le titre de l'accueil se recomposait
   * (décalage de mise en page mesuré par Lighthouse : 0,153).
   */
  function fontPreloadPlugin() {
    const CRITICAL = [/^assets\/archivo-latin-standard-normal-[\w-]+\.woff2$/, /^assets\/geist-mono-latin-wght-normal-[\w-]+\.woff2$/];
    return {
      name: 'nm-agency-font-preload',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler(html, ctx) {
        if (!ctx.bundle) return html;
        const up = ctx.filename && resolve(ctx.filename) !== resolve(root, 'index.html') ? '../' : './';
        const files = Object.keys(ctx.bundle).filter((f) => CRITICAL.some((re) => re.test(f)));
        if (files.length !== CRITICAL.length) throw new Error('nm-agency-font-preload : police critique introuvable (' + files.join(', ') + ')');
        const links = files.map((f) => `<link rel="preload" href="${up}${f}" as="font" type="font/woff2" crossorigin />`).join('\n  ');
        return html.replace('</title>', `</title>\n  ${links}`);
      } },
    };
  }

  /**
   * Aperçu privé sur claude.ai (ARTIFACT=1, `npm run agency:artifact` → nm-agency/dist-artifact) :
   *  - liens « dossier/ » réécrits en « dossier/index.html » (l'hébergeur ne sert pas les index de dossier) ;
   *  - pas de CSP propre (le cadre de l'aperçu applique déjà la sienne) ;
   *  - formulaire sans envoi, qui le dit (src/main.js) ;
   *  - description pour la recherche claude.ai et restauration de la saisie lors d'une mise à jour.
   */
  const HOT = `<script type="module">const h=self.claude?.hot,$=i=>document.getElementById(i),v=e=>/checkbox|radio/.test(e.type)?e.checked:e.value,was={},t={},L=new Promise(r=>addEventListener('DOMContentLoaded',r)).then(()=>document.querySelectorAll('input,textarea,select').forEach(e=>{if(/^[cr]|-o/.test(e.type)||!/[^a-z](file|select-m.*|pass(wd|words?|code|phrase|port)?|pwd|[a-z]*(secret|token)|(api|private)[\\W_]*keys?|cc(n.*)?|(credit|debit)?card(n.*)?|cv[vc]|security[\\W_]*(code|num.*)|ssn|iban|pin(code)?|t?otp|(account|routing)[\\W_]*n(um(ber)?|o)|one-time)[^a-z]/i.test(['',e.type,e.id,e.name,e.autocomplete,e.ariaLabel,e.placeholder,e.labels?.[0]?.textContent,''].join().replace(/[A-Z]+/g,c=>' '+c)))was[e.id]=v(e)}));let n=0;for(const x of['keydown','pointerdown'])addEventListener(x,e=>e.isTrusted&&(n=0),true);addEventListener('input',e=>{t[e.target.id]=1;h?.snapshot(()=>({_:Object.keys(t).filter(i=>i in was&&$(i)).map(i=>[i,was[i],v($(i))]),n:n+1}))},true);h?.ready(async d=>{await L;if((n=d.n|0)<9)d._?.forEach(([i,a,b])=>{const e=$(i),c=e&&v(e);if(e&&was[i]===a&&c!==b)if(b===!!b)e.click();else if(e.value=b,e.value!==b)e.value=c;else for(const x of['input','change'])e.dispatchEvent(new Event(x,{bubbles:true}))})})</script>`;
  const SEARCH = "Aperçu privé du site NM Agency, studio créatif de design web et de production vidéo. Un plateau de tournage en 3D s'ouvre sur le logo NM Agency en chrome rouge, puis la page présente les projets, quatre offres, la méthode du studio et un formulaire de demande de projet. Look sombre et cinématographique, typographie massive. Site vitrine d'agence, portfolio.";

  function artifactPlugin() {
    return {
      name: 'nm-agency-artifact',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler(html) {
        html = html.replace(/href="\.\.\/(#[^"]*)?"/g, (_, hash) => `href="../index.html${hash || ''}"`);
        html = html.replace(/(<\/title>)/, `$1\n  <meta name="claude:search" content="${SEARCH}" />`);
        if (html.includes('<form')) html = html.replace('</body>', `${HOT}\n</body>`);
        return html;
      } },
    };
  }

  export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, root, '');
    const artifact = (process.env.ARTIFACT || env.ARTIFACT) === '1';
    return {
    root,
    base: './',
    publicDir: resolve(root, 'public'),
    define: { __EXPLICIT_INDEX__: JSON.stringify(artifact) },
    plugins: [portfolioMediaPlugin(), fontPreloadPlugin(), artifact ? artifactPlugin() : securityPlugin(env.VITE_FORM_ENDPOINT)],
    build: {
      outDir: resolve(root, artifact ? 'dist-artifact' : 'dist'),
      emptyOutDir: true,
      target: 'es2020',
      assetsInlineLimit: 0,
      // three.js (~780 ko) est volontairement isolé et chargé à la demande, après l'affichage de la page
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        input: {
          main: resolve(root, 'index.html'),
          projet: resolve(root, 'projet/index.html'),
        },
        output: {
          // Three.js dans son propre fichier : chargé seulement quand le plateau démarre
          manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
        },
      },
    },
    server: { port: 5190, fs: { allow: [resolve(root, '..')] } },
    preview: { port: 5191, headers: HEADERS },
  };
});
