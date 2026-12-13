"""Assemble le thème Shopify à partir du site : python3 outils/theme-shopify.py
   → theme-shopify/ (le thème) et shopify/theme-cynthia-rimo.zip (à importer dans Shopify).

   Le site reste la seule source : site.css, app.js, salle.js, traversee.js, data.js et les images sont recopiés
   tels quels dans theme-shopify/assets (Shopify n’accepte pas de sous-dossier : les images y sont à plat),
   et le corps de index.html est recopié dans layout/theme.liquid entre DEBUT_CORPS et FIN_CORPS.
   Fichiers propres au thème, écrits à la main : layout/, templates/, config/, locales/,
   assets/shop-theme.js (panier Shopify), assets/theme-donnees.js (adresses des images), assets/pages-shopify.css.
   Généré : snippets/cr-images.liquid (adresse Shopify de chaque image)."""
import pathlib, re, shutil, sys, zipfile

ICI = pathlib.Path(__file__).resolve().parent.parent
THEME = ICI / "theme-shopify"
A = THEME / "assets"

# 1. Fichiers partagés avec le site
for src in ["assets/css/site.css", "assets/js/app.js", "assets/js/salle.js", "assets/js/traversee.js", "assets/js/data.js"]:
    shutil.copy2(ICI / src, A / pathlib.Path(src).name)
noms = {}
images_site = {p.name for p in (ICI / "assets/img").rglob("*") if p.is_file()}
for p in A.iterdir():  # image retirée du site → retirée du thème
    if p.suffix in (".webp", ".svg", ".jpg", ".png") and p.name not in images_site: p.unlink(); print("retiré du thème :", p.name)
for img in sorted((ICI / "assets/img").rglob("*")):
    if img.is_file():
        if img.name in noms: sys.exit(f"Deux images portent le même nom : {img} et {noms[img.name]}")
        noms[img.name] = img
        shutil.copy2(img, A / img.name)

# Adresses exactes des images, données par Shopify (asset_url) : snippets/cr-images.liquid
(THEME / "snippets").mkdir(exist_ok=True)
lignes = ",\n".join(f"  {n!r}: {{{{ {n!r} | asset_url | json }}}}".replace("'", '"', 2) for n in sorted(noms))
(THEME / "snippets/cr-images.liquid").write_text(
    "{%- comment -%} Généré par outils/theme-shopify.py : adresse de chaque image du site sur le CDN de Shopify. {%- endcomment -%}\n"
    "<script>window.CR_IMAGES = {\n" + lignes + "\n};</script>\n", encoding="utf-8")

# 2. Corps de la page : celui de index.html, avec le contenu des pages Shopify dans <main>
html = (ICI / "index.html").read_text(encoding="utf-8")
debut, fin = html.index('<a class="skip"'), html.index("</noscript>") + len("</noscript>")
corps = html[debut:fin]
if "{{" in corps or "{%" in corps: sys.exit("Le corps de index.html contient une syntaxe Liquid : à protéger")
vide = '<main id="vue" tabindex="-1"></main>'
if corps.count(vide) != 1: sys.exit("<main id=vue> introuvable dans index.html")
corps = corps.replace(vide, '<main id="vue" tabindex="-1">{%- unless spa -%}{{ content_for_layout }}{%- endunless -%}</main>')
gabarit = THEME / "layout/theme.liquid"
t = gabarit.read_text(encoding="utf-8")
m = re.search(r"(\{%- comment -%\}DEBUT_CORPS\{%- endcomment -%\}\n).*?(\{%- comment -%\}FIN_CORPS\{%- endcomment -%\})", t, re.S)
if not m: sys.exit("Repères DEBUT_CORPS / FIN_CORPS introuvables dans layout/theme.liquid")
t = t[:m.start()] + m.group(1) + corps + "\n" + m.group(2) + t[m.end():]
gabarit.write_text(t, encoding="utf-8")

# 3. Archive à importer dans Shopify (dossiers du thème à la racine du zip)
sortie = ICI / "shopify/theme-cynthia-rimo.zip"
sortie.parent.mkdir(exist_ok=True)
fichiers = sorted(p for p in THEME.rglob("*") if p.is_file())
with zipfile.ZipFile(sortie, "w", zipfile.ZIP_DEFLATED) as z:
    for p in fichiers:
        info = zipfile.ZipInfo(str(p.relative_to(THEME)), date_time=(2026, 12, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, p.read_bytes())
print(f"{sortie.relative_to(ICI)} : {len(fichiers)} fichiers, {sortie.stat().st_size / 1e6:.1f} Mo")
