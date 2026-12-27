#!/usr/bin/env python3
"""Write crawlable product pages, the noscript catalogue, and sitemap.xml from data/products.json."""

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://shop.johnnyyes.com.au"
PRODUCTS = ROOT / "data" / "products.json"
PAGES = ROOT / "products"
INDEX = ROOT / "index.html"
RETURNS = ROOT / "returns.html"
SITEMAP = ROOT / "sitemap.xml"
CATALOGUE_PDF = "https://cloud.katana.nexigen.digital/katana/umr2yGCsjcS7lfKIWHb0xgmne2IfmbdqoFZWhesy.pdf"
ASSET_VERSION = "20261227e"
NAV_LABELS = {
    "consumables": "Repair Materials",
    "tools": "Workshop Tools",
    "wheel": "Wheel & Mounting",
    "valve": "Valves & Accessories",
    "wiper": "Wipers & Glass",
}
SNIPPET = (ROOT / "stats-worker" / "shop-snippet.html").read_text().strip() + "\n"
START = "<!-- static-catalogue:start -->"
END = "<!-- static-catalogue:end -->"

WA_ICON = (
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">'
    '<path fill="currentColor" d="M4.5 3.5h12A3.5 3.5 0 0 1 20 7v7.5a3.5 3.5 0 0 1-3.5 3.5H9.2L4 21.5V18H4.5A3.5 3.5 0 0 1 1 14.5V7a3.5 3.5 0 0 1 3.5-3.5z"/>'
    "</svg>"
)


def with_snippet(page):
    start = "<!-- page-stats:start -->"
    end = "<!-- page-stats:end -->"
    if start in page and end in page:
        pre, rest = page.split(start, 1)
        _, post = rest.split(end, 1)
        return pre + SNIPPET.rstrip() + post
    return page.replace("</body>", SNIPPET + "</body>", 1)


def esc(value):
    return html.escape(str(value), quote=True)


def money(price):
    number = float(price)
    if number.is_integer():
        shown = f"{int(number):,}"
    else:
        shown = f"{number:,.2f}"
    return f"${shown} AUD"


def one_line(value):
    return " ".join(str(value or "").split())


def category_map(categories):
    return {item["id"]: item["name"] for item in categories}


def first_sentence(text):
    cleaned = one_line(text)
    if not cleaned:
        return ""
    match = re.split(r"(?<=[.!?])\s+", cleaned, maxsplit=1)
    return match[0]


def spec_parts(spec):
    return [part.strip() for part in re.split(r"[·\n]", spec or "") if part.strip()]


def contains(text, *needles):
    hay = (text or "").lower()
    return any(needle.lower() in hay for needle in needles)


def core_specs(product, category_name):
    """Return only fields backed by products.json copy. Omit anything not stated."""
    spec = product.get("spec") or ""
    description = product.get("description") or ""
    source = f"{spec} {description}"
    rows = [
        ("SKU", product["sku"]),
        ("Category", category_name),
        ("Unit / Pack Size", one_line(spec)),
    ]

    material = None
    if contains(source, "carbide"):
        material = "Carbide"
    elif contains(source, "brass insert"):
        material = "Rubber snap-in valve stem with brass insert"
    elif contains(source, "brass"):
        material = "Brass"
    elif contains(source, "powder-coated") or contains(source, "black coated"):
        material = "Black powder-coated adhesive steel"
    elif contains(source, "adhesive steel"):
        material = "Adhesive steel"
    elif contains(source, "yellow plastic"):
        material = "Yellow plastic"
    elif contains(source, "steel body"):
        material = "Steel body with red grips"
    elif contains(source, "soft flat-beam"):
        material = "Soft flat-beam"
    elif contains(source, "wooden handle"):
        material = "Wooden handle"
    if material:
        rows.append(("Material / Construction", material))

    application = None
    if contains(spec, "fits most vehicles") or contains(description, "fits most vehicles"):
        application = "Fits most vehicles"
    elif contains(source, "suitable for a wide range of vehicles"):
        application = "Suitable for a wide range of vehicles"
    elif contains(source, "pulling snap-in valve stems"):
        application = "Pulling snap-in valve stems into the rim"
    elif contains(source, "pressing repair patches"):
        application = "Pressing repair patches onto the tyre liner"
    elif contains(spec, "through-pin"):
        application = "Through-pin fit"
    elif contains(spec, "clip-on"):
        application = "Clip-on fit"
    elif contains(source, "tubeless tyre repair"):
        application = "Tubeless tyre repair"
    elif contains(source, "tubeless valve stems"):
        application = "Tubeless valve stems"
    elif contains(source, "windscreen cleaner"):
        application = "Windscreen cleaning"
    elif contains(source, "glass surfaces") or contains(source, "glass clarity"):
        application = "Glass surfaces"
    if application:
        rows.append(("Application / Fitment", application))

    if contains(source, "tüv süd") or contains(source, "tuv sud"):
        rows.append(("Marking", "TÜV SÜD, as marked on the bag"))

    option = product.get("option") or {}
    if option.get("type") == "select" and option.get("choices"):
        rows.append((option.get("label") or "Options", ", ".join(option["choices"])))
    elif option.get("type") == "text" and option.get("label"):
        rows.append((option["label"], "Options available; same price for each option"))

    return rows


def product_images(product):
    images = []
    if product.get("image"):
        images.append(product["image"])
    for extra in product.get("images") or []:
        if extra and extra not in images:
            images.append(extra)
    return images


def feature_items(product, summary=""):
    items = spec_parts(product.get("spec") or "")
    description = one_line(product.get("description") or "")
    skip = {one_line(summary), description}
    skip.update(one_line(part) for part in re.split(r"(?<=[.!?])\s+", description) if part.strip() and one_line(part) == one_line(summary))
    if description:
        for sentence in re.split(r"(?<=[.!?])\s+", description):
            sentence = sentence.strip()
            if sentence and sentence not in items and one_line(sentence) not in skip:
                items.append(sentence)
    return [item for item in items if one_line(item) not in skip][:8]


def workshop_note(product):
    description = product.get("description") or ""
    notes = []
    if contains(description, "check your wiper arm"):
        notes.append("Check your wiper arm fitting before ordering.")
    if contains(description, "check the fitting on your machine"):
        notes.append("Check the fitting on your machine before ordering.")
    if contains(description, "not interchangeable"):
        notes.append(first_sentence([s for s in re.split(r"(?<=[.!?])\s+", description) if "interchangeable" in s.lower()][0]))
    if contains(description, "include your vehicle"):
        notes.append("Please include your vehicle make, model and year, or the blade length, in the order notes.")
    if contains(description, "not the JY-M004"):
        notes.append("Not the JY-M004 V350 pack (4 boxes of 100 strips).")
    return " ".join(dict.fromkeys(notes))


def category_nav(categories, prefix):
    links = [f'<a class="chip" href="{prefix}index.html#catalogue" data-category="all">All Products</a>']
    for category in categories:
        label = NAV_LABELS.get(category["id"], category["name"])
        links.append(
            f'<a class="chip" href="{prefix}index.html#cat-{esc(category["id"])}" data-category="{esc(category["id"])}">{esc(label)}</a>'
        )
    return "\n        ".join(links)


def related_html(product, products, prefix):
    related = [
        item for item in products
        if item["category"] == product["category"] and item["sku"] != product["sku"]
    ][:4]
    if not related:
        return ""
    cards = []
    for item in related:
        cards.append(
            f'''<a class="related-card" href="{esc(item["sku"])}.html">
          <img src="{prefix}{esc(item["image"])}" alt="{esc(item["name"])}" width="72" height="72">
          <span><strong>{esc(item["name"])}</strong><span>SKU {esc(item["sku"])} · {esc(money(item["price"]))}</span></span>
        </a>'''
        )
    return f'''
    <section class="related-panel wrap">
      <h2>Related Products</h2>
      <div class="related-grid">
        {"".join(cards)}
      </div>
    </section>'''


def header_html(prefix, categories):
    return f'''  <div class="topbar">
    <div class="wrap topbar-inner">
      <a href="tel:0493931508"><bdi dir="ltr">0493 931 508</bdi></a>
      <a href="mailto:info@johnnyyes.com.au">info@johnnyyes.com.au</a>
      <a class="topbar-back" href="https://johnnyyes.com.au/">Back to johnnyyes.com.au</a>
    </div>
  </div>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="{prefix}index.html">
        <img class="logo" src="{prefix}images/logo.png?v={ASSET_VERSION}" alt="Johnny Yes Automotive Tyre Repair Supplies" width="640" height="478">
      </a>
      <form class="header-search" id="search-form" action="{prefix}index.html" method="get" role="search">
        <label class="visually-hidden" for="product-search">Search products</label>
        <input id="product-search" name="q" type="search" placeholder="Search products, SKU or pack size" autocomplete="off">
        <button type="submit" aria-label="Search">Search</button>
      </form>
      <div class="header-actions">
        <a class="btn btn-navy cart-link" id="cart-link" href="{prefix}index.html#cart"><span>Cart</span> <span id="cart-count">0</span></a>
      </div>
    </div>
  </header>
  <nav class="category-bar" aria-label="Product categories">
    <div class="wrap">
      <div id="category-nav" class="chips">
        {category_nav(categories, prefix)}
      </div>
    </div>
  </nav>'''


def footer_html(prefix):
    return f'''  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <span class="footer-logo-badge">
          <img class="footer-logo" src="{prefix}images/logo.png?v={ASSET_VERSION}" alt="" width="640" height="478">
        </span>
        <p class="footer-name">Johnny Yes</p>
        <p>Tyre repair &amp; workshop supplies</p>
      </div>
      <div>
        <p><a href="tel:0493931508"><bdi dir="ltr">0493 931 508</bdi></a></p>
        <p><a href="mailto:info@johnnyyes.com.au">info@johnnyyes.com.au</a></p>
        <p>Melbourne metro delivery only</p>
        <p><a href="{CATALOGUE_PDF}">Download full catalogue (PDF)</a></p>
      </div>
      <div>
        <p><a href="https://johnnyyes.com.au/">Back to johnnyyes.com.au</a></p>
        <p><a href="{prefix}privacy.html">Privacy Policy</a></p>
        <p><a href="{prefix}returns.html">Returns &amp; Refunds</a></p>
      </div>
    </div>
    <p class="wrap footer-note">Public retail prices in AUD. Melbourne metro delivery is free.</p>
  </footer>
  <a id="cart-bar" class="cart-bar" href="{prefix}index.html#cart" hidden><span>View order</span> · <span id="bar-total">$0 AUD</span></a>
  <a class="wa-chat" href="https://wa.me/61493931508" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">
    {WA_ICON}
    <span>Chat on WhatsApp</span>
  </a>
  <script src="{prefix}js/config.js?v={ASSET_VERSION}"></script>
  <script src="{prefix}js/app.js?v={ASSET_VERSION}"></script>'''


def _product_page(product, products, categories):
    name = product["name"]
    sku = product["sku"]
    spec = product["spec"]
    description = product.get("description") or ""
    image = product["image"]
    price = money(product["price"])
    canonical = f"{SITE}/products/{sku}.html"
    meta = one_line(spec)
    names = category_map(categories)
    category_name = names.get(product["category"], product["category"])
    summary = first_sentence(description) or one_line(spec)
    specs = core_specs(product, category_name)
    spec_html = "\n".join(
        f'          <div class="spec-item"><dt>{esc(label)}</dt><dd>{esc(value)}</dd></div>'
        for label, value in specs
    )
    features = feature_items(product, summary)
    images = product_images(product)
    thumbs_html = ""
    if len(images) > 1:
        thumbs = "\n".join(
            f'          <img src="../{esc(src)}" alt="" width="72" height="72">'
            for src in images
        )
        thumbs_html = f'''
        <div class="thumb-strip" aria-label="Product images">
{thumbs}
        </div>'''
    feature_html = "\n".join(f"            <li>{esc(item)}</li>" for item in features)
    note = workshop_note(product)
    note_html = f'\n          <p class="workshop-note">{esc(note)}</p>' if note else ""
    desc_html = f'\n          <p>{esc(description)}</p>' if description else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(name)} | Johnny Yes</title>
  <link rel="canonical" href="{canonical}">
  <meta name="description" content="{esc(meta)}">
  <meta name="theme-color" content="#0d2137">
  <link rel="icon" href="../images/favicon.png" type="image/png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../css/styles.css?v={ASSET_VERSION}">
</head>
<body data-page="product" data-sku="{esc(sku)}">
  <a class="skip" href="#main">Skip to content</a>
{header_html("../", categories)}
  <main id="main">
    <nav class="wrap breadcrumb" aria-label="Breadcrumb">
      <a href="../index.html">Home</a>
      <span aria-hidden="true">/</span>
      <a href="../index.html#cat-{esc(product["category"])}">{esc(category_name)}</a>
      <span aria-hidden="true">/</span>
      <span>{esc(name)}</span>
    </nav>
    <article class="wrap product-hero">
      <div class="product-gallery">
        <img class="main-photo" src="../{esc(image)}" alt="{esc(name)}" width="640" height="640">{thumbs_html}
      </div>
      <div class="product-buy" id="product-buy" data-sku="{esc(sku)}">
        <h1>{esc(name)}</h1>
        <p class="product-summary">{esc(summary)}</p>
        <p class="sku-badge">SKU {esc(sku)}</p>
        <p class="spec">{esc(one_line(spec))}</p>
        <p class="product-price">{esc(price)}</p>
        <div id="product-option"></div>
        <div class="buy-row">
          <div class="qty" role="group" aria-label="Quantity for {esc(name)}">
            <button type="button" data-action="dec" aria-label="Decrease quantity">−</button>
            <input type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Quantity" data-qty>
            <button type="button" data-action="inc" aria-label="Increase quantity">+</button>
          </div>
          <button class="btn btn-primary" type="button" data-action="add">Add to Cart</button>
        </div>
        <div class="contact-row">
          <a class="btn btn-whatsapp" href="https://wa.me/61493931508" target="_blank" rel="noopener">WhatsApp Johnny</a>
          <a class="btn btn-ghost" href="tel:0493931508">Call 0493 931 508</a>
        </div>
      </div>
    </article>
    <div class="wrap spec-layout">
      <section class="spec-panel">
        <h2>Core Specifications</h2>
        <dl class="spec-grid">
{spec_html}
        </dl>
        <p><a class="btn btn-navy" href="{CATALOGUE_PDF}">Download Full Catalogue (PDF)</a></p>
      </section>
      <section class="details-panel">
        <h2>Product Details</h2>
        {desc_html}
        <h3>Key features</h3>
        <ul class="feature-list">
{feature_html}
        </ul>{note_html}
      </section>
    </div>
{related_html(product, products, "../")}
  </main>
{footer_html("../")}
</body>
</html>
"""


def product_page(product, products, categories):
    return with_snippet(_product_page(product, products, categories))


def noscript_list(products):
    items = []
    for product in products:
        sku = product["sku"]
        items.append(
            "        <li>"
            f'<a href="products/{esc(sku)}.html">{esc(product["name"])}</a>'
            f' — SKU {esc(sku)} — {esc(money(product["price"]))}'
            "</li>"
        )
    body = "\n".join(items)
    return f"{START}\n      <ul>\n{body}\n      </ul>\n        {END}"


def sitemap(products):
    urls = [
        f"{SITE}/",
        f"{SITE}/privacy.html",
        f"{SITE}/returns.html",
    ]
    urls.extend(f"{SITE}/products/{product['sku']}.html" for product in products)
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for url in urls:
        lines.append("  <url>")
        lines.append(f"    <loc>{html.escape(url)}</loc>")
        lines.append("  </url>")
    lines.append("</urlset>")
    lines.append("")
    return "\n".join(lines)


def main():
    catalogue = json.loads(PRODUCTS.read_text())
    products = catalogue["products"]
    categories = catalogue["categories"]
    PAGES.mkdir(exist_ok=True)
    expected = set()
    for product in products:
        name = f"{product['sku']}.html"
        expected.add(name)
        (PAGES / name).write_text(product_page(product, products, categories))
    for old in PAGES.glob("*.html"):
        if old.name not in expected:
            old.unlink()

    index = INDEX.read_text()
    start = index.find(START)
    end = index.find(END)
    if start < 0 or end < 0 or end < start:
        raise SystemExit("static catalogue markers missing from index.html")
    end += len(END)
    updated = with_snippet(index[:start] + noscript_list(products) + index[end:])
    INDEX.write_text(updated)
    RETURNS.write_text(with_snippet(RETURNS.read_text()))
    SITEMAP.write_text(sitemap(products))
    print(f"wrote {len(products)} product pages")


if __name__ == "__main__":
    main()
