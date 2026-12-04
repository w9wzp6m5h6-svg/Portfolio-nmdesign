"""Génère le fichier d’import Shopify des 16 œuvres à partir de assets/js/data.js.
   python3 outils/shopify-csv.py  →  shopify/oeuvres-shopify.csv

   Titres, prix, dimensions, techniques et descriptions sont lus dans data.js,
   qui les a lui-même repris par programme du site d’origine : rien n’est ressaisi.
   Le « handle » de chaque produit = le champ « shopify » de data.js, ce qui permet
   au site de relier automatiquement chaque œuvre à son produit Shopify.
   Les photos sont récupérées par Shopify depuis le dépôt GitHub public, une seule fois, à l’import."""
import csv, html, json, pathlib, re

ICI = pathlib.Path(__file__).resolve().parent.parent
BRANCHE = "claude/nm-design-visual-remaster-kjkse5"
BASE = f"https://raw.githubusercontent.com/w9wzp6m5h6-svg/Portfolio-nmdesign/{BRANCHE}/sites/cynthia-rimo-refonte/"

texte = (ICI / "assets/js/data.js").read_text(encoding="utf-8")
D = json.loads(texte[texte.index("{"):texte.rindex("}") + 1])

COLONNES = ["Handle", "Title", "Body (HTML)", "Vendor", "Product Category", "Type", "Tags", "Published",
            "Option1 Name", "Option1 Value", "Variant SKU", "Variant Grams", "Variant Inventory Tracker",
            "Variant Inventory Qty", "Variant Inventory Policy", "Variant Fulfillment Service", "Variant Price",
            "Variant Compare At Price", "Variant Requires Shipping", "Variant Taxable", "Variant Barcode",
            "Image Src", "Image Position", "Image Alt Text", "Gift Card", "SEO Title", "SEO Description",
            "Variant Weight Unit", "Status"]

lignes = []
for o in D["oeuvres"]:
    prix = re.sub(r"\D", "", o["prix"])
    corps = (f"<p>{html.escape(o['description'])}</p>"
             f"<p><strong>Technique :</strong> {html.escape(o['technique'])}<br>"
             f"<strong>Dimensions :</strong> {html.escape(o['dimensions'])}<br>"
             f"<strong>Artiste :</strong> Cynthia Rimo</p><p>Œuvre originale, pièce unique.</p>")
    lignes.append({
        "Handle": o["shopify"], "Title": o["titre"], "Body (HTML)": corps, "Vendor": "Cynthia Rimo",
        "Product Category": "", "Type": "Œuvre originale", "Tags": "Cynthia Rimo, Œuvre originale", "Published": "TRUE",
        "Option1 Name": "Title", "Option1 Value": "Default Title", "Variant SKU": "CR-" + o["num"], "Variant Grams": "",
        "Variant Inventory Tracker": "shopify", "Variant Inventory Qty": "1", "Variant Inventory Policy": "deny",
        "Variant Fulfillment Service": "manual", "Variant Price": prix + ".00", "Variant Compare At Price": "",
        "Variant Requires Shipping": "TRUE", "Variant Taxable": "TRUE", "Variant Barcode": "",
        "Image Src": BASE + o["image"]["src"], "Image Position": "1", "Image Alt Text": o["image"]["alt"],
        "Gift Card": "FALSE", "SEO Title": o["titre"] + " · Cynthia Rimo",
        "SEO Description": (o["description"][:152] + "…") if len(o["description"]) > 155 else o["description"],
        "Variant Weight Unit": "kg", "Status": "active",
    })

sortie = ICI / "shopify/oeuvres-shopify.csv"
sortie.parent.mkdir(exist_ok=True)
with sortie.open("w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=COLONNES, quoting=csv.QUOTE_MINIMAL)
    w.writeheader(); w.writerows(lignes)
print(sortie, len(lignes), "produits")
