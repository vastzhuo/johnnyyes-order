#!/usr/bin/env python3
"""Write crawlable product pages, the noscript catalogue, and sitemap.xml from data/products.json."""

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://shop.johnnyyes.com.au"
PRODUCTS = ROOT / "data" / "products.json"
PAGES = ROOT / "products"
INDEX = ROOT / "index.html"
RETURNS = ROOT / "returns.html"
SITEMAP = ROOT / "sitemap.xml"
SNIPPET = (ROOT / "stats-worker" / "shop-snippet.html").read_text().strip() + "\n"
START = "<!-- static-catalogue:start -->"
END = "<!-- static-catalogue:end -->"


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


def _product_page(product):
    name = product["name"]
    sku = product["sku"]
    spec = product["spec"]
    description = product.get("description") or ""
    image = product["image"]
    price = money(product["price"])
    canonical = f"{SITE}/products/{sku}.html"
    meta = " ".join(spec.split())
    desc_html = ""
    if description:
        desc_html = f'\n        <p class="description">{esc(description)}</p>'
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(name)} | Johnny Yes</title>
  <link rel="canonical" href="{canonical}">
  <meta name="description" content="{esc(meta)}">
  <meta name="theme-color" content="#172554">
  <link rel="icon" href="../images/favicon.png" type="image/png">
  <link rel="stylesheet" href="../css/styles.css">
</head>
<body>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="../index.html">
        <img class="logo" src="../images/logo.webp" alt="Johnny Yes Automotive Tyre Repair Supplies" width="640" height="479">
      </a>
      <nav class="header-nav" aria-label="Shop">
        <a href="../index.html">Back to the shop</a>
        <a href="https://johnnyyes.com.au/">Back to johnnyyes.com.au</a>
        <a class="btn btn-primary phone" href="tel:0493931508"><span class="phone-label">Contact Johnny</span> <bdi dir="ltr">0493 931 508</bdi></a>
      </nav>
    </div>
  </header>
  <main class="wrap page">
    <article class="panel static-product">
      <img src="../{esc(image)}" alt="{esc(name)}" width="320" height="320">
      <h1>{esc(name)}</h1>
      <p class="spec">{esc(spec)}</p>{desc_html}
      <p class="sku">SKU · {esc(sku)}</p>
      <p class="price">{esc(price)}</p>
      <p><a href="../index.html">Back to the shop</a></p>
    </article>
  </main>
  <a class="wa-chat" href="https://wa.me/61493931508" target="_blank" rel="noopener" data-i18n-aria="wa.chat" aria-label="Chat on WhatsApp">
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4.5 3.5h12A3.5 3.5 0 0 1 20 7v7.5a3.5 3.5 0 0 1-3.5 3.5H9.2L4 21.5V18H4.5A3.5 3.5 0 0 1 1 14.5V7a3.5 3.5 0 0 1 3.5-3.5z"/></svg>
    <span data-i18n="wa.chat">Chat on WhatsApp</span>
  </a>
  <script src="../js/i18n.js"></script>
</body>
</html>
"""


def product_page(product):
    return with_snippet(_product_page(product))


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
    PAGES.mkdir(exist_ok=True)
    expected = set()
    for product in products:
        name = f"{product['sku']}.html"
        expected.add(name)
        (PAGES / name).write_text(product_page(product))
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
