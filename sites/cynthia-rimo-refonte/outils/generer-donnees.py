"""extracted.json -> assets/js/data.js (+ lightweight thumbnails; originals untouched)."""
import json, re, sys, pathlib
from PIL import Image

SITE = pathlib.Path(sys.argv[1])
d = json.loads((SITE / "extracted.json").read_text())

def dims(rel):
    with Image.open(SITE / rel) as im:
        return im.size

def thumb(rel, side):
    """Derived, smaller copy for grids/rails. The original file is never modified."""
    src = SITE / rel
    out = src.with_name(src.stem + f"-{side}.webp")
    with Image.open(src) as im:
        im = im.convert("RGB")
        w, h = im.size
        k = side / max(w, h)
        if k < 1:
            im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
        im.save(out, "WEBP", quality=80, method=6)
    return str(out.relative_to(SITE))

def num(s):
    return int(re.sub(r"\D", "", s) or 0)

works = []
for w in d["works"]:
    W, H = dims(w["img"]["src"])
    n = [int(x) for x in re.findall(r"\d+", w["dims"])]
    works.append({
        "slug": w["slug"], "num": w["num"], "titre": w["title"], "dimensions": w["dims"],
        "technique": w["technique"], "prix": w["price"], "prixValeur": num(w["price"]),
        "formatMax": max(n), "description": w["description"],
        # statut : "disponible" | "vendu" | "reserve". Aucune œuvre n’est indiquée vendue dans le site actuel.
        "statut": "disponible",
        "image": {"src": w["img"]["src"], "vignette": thumb(w["img"]["src"], 760), "alt": w["img"]["alt"], "l": W, "h": H},
        "whatsapp": w["buyUrl"],
        # Identifiant du produit Shopify correspondant (handle). À créer à l’identique dans Shopify.
        "shopify": w["slug"],
    })

# Collections : AUCUNE n’existe dans les fichiers d’origine. Proposition de classement à valider,
# fondée uniquement sur la technique indiquée pour chaque œuvre (aucune information inventée sur les œuvres).
by_tech = lambda *keys: [w["slug"] for w in works if any(k in w["technique"].lower() for k in keys)]
collections = [
    {"slug": "affranchie", "nom": "Affranchie", "oeuvres": by_tech("timbre"), "aValider": True},
    {"slug": "forever-pop", "nom": "Forever Pop", "oeuvres": by_tech("bande dessinée", "paris match", "papier journal"), "aValider": True},
]

ev = d["events"]
for c in ev["chapters"]:
    for ph in c["photos"]:
        ph["vignette"] = thumb(ph["src"], 960)
ev["heroImg"]["vignette"] = thumb(ev["heroImg"]["src"], 1400)

portrait = d["artist"]["portrait"]
portrait["vignette"] = thumb(portrait["src"], 1000)
hero = d["hero"]["img"]

data = {
    "meta": d["meta"],
    "artiste": {
        "nom": "Cynthia Rimo",
        "roles": ["Artiste plasticienne", "Présidente du Collectif Culotté", "Directrice de L’Empreinte – Art Gallery, Valbonne"],
        "statut": d["artist"]["label"], "sousTitre": d["hero"]["subtitle"], "accroche": d["artist"]["tagline"],
        "bio": d["artist"]["paragraphs"], "matieres": d["artist"]["materials"],
        "portrait": portrait, "couverture": {**hero, "l": dims(hero["src"])[0], "h": dims(hero["src"])[1]},
        "logo": d["logoRimo"],
    },
    "oeuvres": works,
    "collections": collections,
    "boutique": {"label": d["gallery"]["label"], "catalogue": d["portfolio"]["ctas"][0], "catalogueMail": d["portfolio"]["ctas"][1]},
    "galerie": {
        "nom": "L’Empreinte – Art Gallery", "ville": "Valbonne", "logo": d["logoEmpreinte"],
        "adresse": d["visit"]["address"], "horaires": d["visit"]["hours"], "maps": d["visit"]["maps"],
        "manifeste": d["manifesto"],
        "evenements": {k: d["vernissages"][k] for k in ("note", "title", "text", "ctas")},
        "reportage": ev,
        "artistes": [{"nom": "Cynthia Rimo", "role": d["artist"]["label"]}],
    },
    "collectif": {
        "nom": "Collectif Culotté", "presidente": "Cynthia Rimo",
        # Seule phrase existante sur le collectif dans les fichiers (section masquée du site d’origine).
        "presentation": "Cet espace présentera le collectif : son identité, ses artistes et sa façon de créer ensemble.",
        # Contenus à fournir : laissés vides volontairement, jamais inventés.
        "vision": "", "identite": "", "projets": [], "evenements": [], "actions": [], "membres": [], "image": None,
    },
    "contact": {
        "telephone": d["contact"]["links"][0], "email": d["portfolio"]["email"], "whatsapp": "33652937619",
        "whatsappGalerie": d["contact"]["links"][2]["href"],
        "instagram": {"compte": "@lempreinte_galerie", "url": d["contact"]["links"][3]["href"]},
        "facebook": d["contact"]["links"][4]["href"],
    },
    "footer": d["footer"],
}
js = "/* Données du site — générées depuis le site d’origine (textes, prix, dimensions et liens repris à l’identique).\n" \
     "   Modifiez ici le contenu ; la mise en page s’adapte. */\nwindow.CR = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
(SITE / "assets/js").mkdir(parents=True, exist_ok=True)
(SITE / "assets/js/data.js").write_text(js, encoding="utf-8")
print("data.js", len(js), "bytes |", len(works), "œuvres |", [(c["nom"], len(c["oeuvres"])) for c in collections])
