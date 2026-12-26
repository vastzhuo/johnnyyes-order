(function () {
  const CART_KEY = "johnnyyes-cart-v1";
  const ORDER_KEY = "johnnyyes-order-last";
  const cfg = window.JOHNNYYES || {};
  const PAGE = document.body && document.body.dataset.page ? document.body.dataset.page : "shop";
  const ROOT = PAGE === "product" ? ".." : ".";

  let products = [];
  let categories = [];
  let bySku = new Map();
  let activeCategory = "all";
  let searchQuery = "";

  const $ = (id) => document.getElementById(id);
  const COPY = {
    "cart.aria": "Cart, {n}",
    "qty.for": "Quantity for {name}",
    "qty.dec": "Decrease quantity",
    "qty.inc": "Increase quantity",
    "qty.label": "Quantity",
    "card.add": "Add to Cart",
    "card.added": "Added",
    "card.sku": "SKU",
    "card.aud": "Australian dollars",
    "card.each": "each",
    "card.remove": "Remove",
    "option.same": "Same price for each option.",
    "option.optional": "Optional.",
    "cart.subtotal": "Subtotal",
    "checkout.empty": "Your order is empty.",
    "checkout.note": "Melbourne metro delivery. Johnny confirms the final total and delivery. Payment is arranged offline.",
    "errors.intro": "Please fix the following:",
    "err.business": "Enter the business or shop name.",
    "err.contact": "Enter a contact name.",
    "err.phone": "Enter a phone number.",
    "err.email": "Enter a valid email address.",
    "err.address": "Enter the Melbourne metro delivery address.",
    "err.date": "Choose today or a future delivery date, or leave it blank.",
    "err.payment": "Choose how you would like to pay.",
    "err.empty": "Your order is empty.",
    "form.place": "Place order",
    "form.sending": "Sending order…",
    "title.shop": "Tyre Repair Supplies Melbourne | Johnny Yes Online Order",
    "title.cart": "Your order | Johnny Yes",
    "title.checkout": "Checkout | Johnny Yes",
    "title.confirm": "Order {ref} | Johnny Yes",
    "confirm.heading": "Order {ref}",
    "confirm.prepared": "Order prepared",
    "confirm.sending": "Sending order",
    "confirm.sent": "Order received",
    "confirm.failed": "Order not sent",
    "confirm.status.sending": "Sending your order to Johnny…",
    "confirm.status.sent": "Your order was received. Johnny will confirm the final total and delivery. Nothing has been charged on this site. Email, text, and copy below are there if you want another copy.",
    "confirm.status.failed": "The order could not be sent. You may be offline, or the form service did not accept it. Use Email, Text, or Copy below to send this order to Johnny. Nothing has been charged.",
    "confirm.status.prepared": "This order stays on this device until you send it. Email, text, or copy it to Johnny. Nothing has been charged, and there is no card payment on this site.",
    "confirm.copied": "Order copied.",
    "confirm.copyFail": "Could not copy automatically. Select the message below and copy it.",
    "details.business": "Business",
    "details.contact": "Contact",
    "details.phone": "Phone",
    "details.email": "Email",
    "details.delivery": "Delivery",
    "details.metro": "Melbourne metro",
    "details.address": "Address",
    "details.date": "Preferred delivery date",
    "details.payment": "Payment",
    "details.notes": "Notes",
    "details.none": "None",
    "details.notSpecified": "Not specified",
    "details.items": "Items",
    "details.subtotal": "Subtotal",
    "details.note": "Public retail prices. Johnny confirms the final total and delivery. There is no card payment on this site.",
    "pay.bank": "Bank transfer",
    "pay.cod": "Cash on delivery",
    "catalogue.error": "The catalogue could not be loaded. Call Johnny on {phone} or email {email}."
  };
  const t = (key) => (Object.prototype.hasOwnProperty.call(COPY, key) ? COPY[key] : key);
  const tf = (key, vars) => t(key).replace(/\{(\w+)\}/g, function (_, name) {
    return vars && vars[name] != null ? String(vars[name]) : "";
  });
  const vp = (product) => product;
  const vc = (category) => category;
  const NAV_LABELS = {
    consumables: "Repair Materials",
    tools: "Workshop Tools",
    wheel: "Wheel & Mounting",
    valve: "Valves & Accessories",
    wiper: "Wipers & Glass"
  };

  function paymentLabel(value) {
    const keys = {
      "Bank transfer": "pay.bank",
      "Cash on delivery": "pay.cod"
    };
    return keys[value] ? t(keys[value]) : value;
  }

  function money(amount) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return "$0";
    const digits = Number.isInteger(value) ? 0 : 2;
    return "$" + value.toLocaleString("en-AU", {
      minimumFractionDigits: digits,
      maximumFractionDigits: Math.max(digits, 2)
    });
  }

  function clamp(qty) {
    const n = Math.round(Number(qty));
    if (!Number.isFinite(n) || n < 1) return 1;
    if (n > 99) return 99;
    return n;
  }

  function lineKey(sku, option) {
    return sku + "||" + (option || "");
  }

  function readCart() {
    try {
      const data = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (!Array.isArray(data)) return [];
      return data
        .filter((item) => item && typeof item.sku === "string")
        .map((item) => ({
          sku: item.sku,
          option: typeof item.option === "string" ? item.option : "",
          qty: clamp(item.qty)
        }));
    } catch (error) {
      return [];
    }
  }

  function writeCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }

  function readOrder() {
    try {
      const order = JSON.parse(sessionStorage.getItem(ORDER_KEY) || "null");
      if (!order || !order.reference || !Array.isArray(order.items)) return null;
      return order;
    } catch (error) {
      return null;
    }
  }

  function writeOrder(order) {
    sessionStorage.setItem(ORDER_KEY, JSON.stringify(order));
  }

  function currentView() {
    const hash = location.hash.replace(/^#/, "");
    if (hash === "cart" || hash === "checkout" || hash === "confirm") return hash;
    return "shop";
  }

  function cartCount(cart) {
    return cart.reduce((sum, item) => sum + item.qty, 0);
  }

  function cartSubtotal(cart) {
    return cart.reduce((sum, item) => {
      const product = bySku.get(item.sku);
      if (!product) return sum;
      return sum + Number(product.price) * item.qty;
    }, 0);
  }

  function validOption(product, option) {
    const value = typeof option === "string" ? option.trim() : "";
    if (!product || !product.option) return value === "" ? "" : null;
    if (product.option.type === "select") {
      return (product.option.choices || []).includes(value) ? value : null;
    }
    if (product.option.type === "text") return value.slice(0, 80);
    return value === "" ? "" : null;
  }

  function resolveSku(sku) {
    if (typeof sku !== "string") return null;
    if (bySku.has(sku)) return sku;
    const legacy = /^JY-([MTA])(\d{2})$/.exec(sku);
    if (!legacy) return null;
    const padded = "JY-" + legacy[1] + legacy[2].padStart(3, "0");
    return bySku.has(padded) ? padded : null;
  }

  function knownCart() {
    const merged = new Map();
    for (const item of readCart()) {
      const sku = resolveSku(item.sku);
      const product = sku && bySku.get(sku);
      if (!product) continue;
      const option = validOption(product, item.option);
      if (option === null) continue;
      const key = lineKey(product.sku, option);
      const qty = clamp(item.qty);
      const existing = merged.get(key);
      if (existing) existing.qty = clamp(existing.qty + qty);
      else merged.set(key, { sku: product.sku, option, qty });
    }
    return Array.from(merged.values());
  }

  function refresh() {
    const cart = knownCart();
    const count = cartCount(cart);
    const view = PAGE === "shop" ? currentView() : "shop";
    if ($("cart-count")) $("cart-count").textContent = String(count);
    if ($("cart-link")) $("cart-link").setAttribute("aria-label", tf("cart.aria", { n: count }));
    const showBar = Boolean($("cart-bar")) && count > 0 && view === "shop";
    if ($("cart-bar")) $("cart-bar").hidden = !showBar;
    document.body.classList.toggle("has-cart-bar", showBar);
    if (showBar && $("bar-total")) $("bar-total").textContent = money(cartSubtotal(cart)) + " AUD";
    if (PAGE === "shop" && view === "cart") renderCart(cart);
    if (PAGE === "shop" && view === "checkout") renderCheckoutSummary(cart);
  }

  function applyView(scroll) {
    if (PAGE !== "shop" || !$("shop")) return;
    let name = currentView();
    if (name === "checkout" && knownCart().length === 0) {
      name = "cart";
      history.replaceState(null, "", "#cart");
    }
    if (name === "confirm" && !readOrder()) {
      name = "shop";
      history.replaceState(null, "", "#shop");
    }
    for (const view of ["shop", "cart", "checkout", "confirm"]) {
      if ($(view)) $(view).hidden = view !== name;
    }
    document.body.classList.toggle("is-confirm", name === "confirm");
    const titles = {
      shop: t("title.shop"),
      cart: t("title.cart"),
      checkout: t("title.checkout")
    };
    if (titles[name]) document.title = titles[name];
    if (name === "confirm") renderConfirm();
    refresh();
    if (scroll) window.scrollTo(0, 0);
  }

  function renderOption(product, kept) {
    const option = product.option;
    if (!option) return null;
    const label = document.createElement("label");
    label.className = "option";
    const labelText = option.type === "text" ? option.label + " (optional)" : option.label;
    label.append(labelText);
    const hint = document.createElement("span");
    hint.className = "hint";
    if (option.type === "select") {
      hint.textContent = t("option.same");
      const select = document.createElement("select");
      select.dataset.option = "";
      for (const choice of option.choices || []) {
        const item = document.createElement("option");
        item.value = choice;
        item.textContent = choice;
        select.append(item);
      }
      if (kept && (option.choices || []).includes(kept.option)) select.value = kept.option;
      label.append(hint, select);
      return label;
    }
    const input = document.createElement("input");
    input.dataset.option = "";
    input.type = "text";
    input.maxLength = 80;
    input.placeholder = option.placeholder || "";
    if (kept && kept.option) input.value = kept.option.slice(0, 80);
    label.append(input);
    return label;
  }

  function productHref(product) {
    return ROOT + "/products/" + product.sku + ".html";
  }

  function imageSrc(product) {
    if (PAGE === "product") return "../" + product.image;
    return product.image;
  }

  function renderCard(product, kept) {
    const view = vp(product);
    const article = document.createElement("article");
    article.className = "card";
    article.dataset.sku = product.sku;
    article.dataset.category = product.category;
    article.dataset.search = [product.sku, product.number, view.name, view.spec, view.description, product.category]
      .join(" ")
      .toLowerCase();

    const media = document.createElement("a");
    media.className = "card-media";
    media.href = productHref(product);
    const img = document.createElement("img");
    img.src = product.image;
    img.alt = view.name;
    img.width = 320;
    img.height = 320;
    media.append(img);

    const body = document.createElement("div");
    body.className = "card-body";
    const top = document.createElement("div");
    top.className = "card-top";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = product.sku;
    const price = document.createElement("p");
    price.className = "price";
    price.append(money(product.price) + " ");
    const abbr = document.createElement("abbr");
    abbr.title = t("card.aud");
    abbr.textContent = "AUD";
    price.append(abbr);
    top.append(badge, price);

    const heading = document.createElement("h3");
    const titleLink = document.createElement("a");
    titleLink.href = productHref(product);
    titleLink.textContent = view.name;
    heading.append(titleLink);
    const spec = document.createElement("p");
    spec.className = "spec";
    const specLines = String(view.spec || "").split("\n");
    specLines.forEach((line, index) => {
      if (index) spec.append(document.createElement("br"));
      spec.append(line);
    });
    body.append(top, heading, spec);
    const option = renderOption(product, kept);
    if (option) body.append(option);

    const actions = document.createElement("div");
    actions.className = "card-actions";
    const qty = document.createElement("div");
    qty.className = "qty";
    qty.setAttribute("role", "group");
    qty.setAttribute("aria-label", tf("qty.for", { name: view.name }));
    const dec = document.createElement("button");
    dec.type = "button";
    dec.dataset.action = "dec";
    dec.setAttribute("aria-label", t("qty.dec"));
    dec.textContent = "−";
    const input = document.createElement("input");
    input.type = "number";
    input.min = "1";
    input.max = "99";
    input.value = kept ? String(clamp(kept.qty)) : "1";
    input.inputMode = "numeric";
    input.setAttribute("aria-label", t("qty.label"));
    input.dataset.qty = "";
    const inc = document.createElement("button");
    inc.type = "button";
    inc.dataset.action = "inc";
    inc.setAttribute("aria-label", t("qty.inc"));
    inc.textContent = "+";
    qty.append(dec, input, inc);
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn btn-primary";
    add.dataset.action = "add";
    add.textContent = t("card.add");
    actions.append(qty, add);
    const links = document.createElement("p");
    links.className = "card-links";
    const details = document.createElement("a");
    details.href = productHref(product);
    details.textContent = "View product details";
    links.append(details);
    body.append(actions, links);
    article.append(media, body);
    return article;
  }

  function matchesSearch(product) {
    if (!searchQuery) return true;
    const hay = [product.sku, product.number, product.name, product.spec, product.description, product.category]
      .join(" ")
      .toLowerCase();
    return searchQuery.split(/\s+/).every((part) => hay.indexOf(part) !== -1);
  }

  function setActiveChip() {
    const nav = $("category-nav");
    if (!nav) return;
    nav.querySelectorAll("[data-category]").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.category === activeCategory);
    });
  }

  function applyFilters() {
    const catalogue = $("catalogue");
    if (!catalogue) return;
    let shown = 0;
    catalogue.querySelectorAll("article.card").forEach((card) => {
      const product = bySku.get(card.dataset.sku);
      const categoryOk = activeCategory === "all" || card.dataset.category === activeCategory;
      const searchOk = product ? matchesSearch(product) : true;
      const visible = categoryOk && searchOk;
      card.hidden = !visible;
      if (visible) shown += 1;
    });
    const count = $("results-count");
    if (count) {
      const category = categories.find((item) => item.id === activeCategory);
      const label = activeCategory === "all" ? "All products" : (category ? category.name : "Products");
      count.textContent = shown + (shown === 1 ? " product" : " products") + " · " + label;
    }
    let empty = catalogue.querySelector(".empty-filter");
    if (!shown) {
      if (!empty) {
        empty = document.createElement("p");
        empty.className = "empty-filter";
        empty.textContent = "No products match that search or category.";
        catalogue.append(empty);
      }
    } else if (empty) {
      empty.remove();
    }
    setActiveChip();
  }

  function categoryFromHash() {
    const hash = location.hash.replace(/^#/, "");
    if (hash.indexOf("cat-") === 0) {
      const id = hash.slice(4);
      if (categories.some((category) => category.id === id)) return id;
    }
    return "all";
  }

  function renderCatalogue() {
    const kept = new Map();
    document.querySelectorAll("#catalogue article.card").forEach((card) => {
      const qty = card.querySelector("[data-qty]");
      const option = card.querySelector("[data-option]");
      kept.set(card.dataset.sku, {
        qty: qty ? qty.value : "1",
        option: option ? option.value : ""
      });
    });
    const nav = $("category-nav");
    const catalogue = $("catalogue");
    if (!nav || !catalogue) return;
    nav.replaceChildren();
    catalogue.replaceChildren();

    const all = document.createElement("a");
    all.className = "chip";
    all.href = "#catalogue";
    all.dataset.category = "all";
    all.textContent = "All Products";
    nav.append(all);

    for (const category of categories) {
      const shown = vc(category);
      const chip = document.createElement("a");
      chip.className = "chip";
      chip.href = "#cat-" + category.id;
      chip.dataset.category = category.id;
      chip.textContent = NAV_LABELS[category.id] || shown.name;
      nav.append(chip);
    }

    const grid = document.createElement("div");
    grid.className = "grid";
    const items = products.slice().sort((a, b) => a.number.localeCompare(b.number));
    for (const product of items) grid.append(renderCard(product, kept.get(product.sku)));
    catalogue.append(grid);

    for (const category of categories) {
      const marker = document.createElement("div");
      marker.id = "cat-" + category.id;
      marker.className = "category";
      marker.hidden = true;
      catalogue.append(marker);
    }

    activeCategory = categoryFromHash();
    applyFilters();
  }

  function addLine(sku, option, qty) {
    const product = bySku.get(sku);
    if (!product) return;
    const cleanOption = validOption(product, option);
    if (cleanOption === null) return;
    const cart = knownCart();
    const key = lineKey(product.sku, cleanOption);
    const existing = cart.find((item) => lineKey(item.sku, item.option) === key);
    if (existing) existing.qty = clamp(existing.qty + qty);
    else cart.push({ sku: product.sku, option: cleanOption, qty: clamp(qty) });
    writeCart(cart);
    refresh();
  }

  function renderCart(cart) {
    const lines = $("cart-lines");
    const empty = cart.length === 0;
    $("cart-empty").hidden = !empty;
    $("cart-filled").hidden = empty;
    lines.replaceChildren();
    if (empty) return;
    for (const item of cart) {
      const product = bySku.get(item.sku);
      const view = vp(product);
      const lineTotal = Number(product.price) * item.qty;
      const article = document.createElement("article");
      article.className = "cart-line";
      article.dataset.key = lineKey(item.sku, item.option);

      const img = document.createElement("img");
      img.src = product.image;
      img.alt = "";

      const body = document.createElement("div");
      const heading = document.createElement("h3");
      heading.textContent = product.number + " · " + view.name;
      const meta = document.createElement("p");
      meta.className = "line-meta";
      meta.textContent = t("card.sku") + " · " + product.sku + " · " + money(product.price) + " " + t("card.each");
      body.append(heading, meta);
      if (item.option) {
        const option = document.createElement("p");
        option.className = "line-meta";
        option.textContent = item.option;
        body.append(option);
      }

      const bottom = document.createElement("div");
      bottom.className = "line-bottom";
      const qty = document.createElement("div");
      qty.className = "qty";
      qty.setAttribute("role", "group");
      qty.setAttribute("aria-label", tf("qty.for", { name: view.name }));
      const dec = document.createElement("button");
      dec.type = "button";
      dec.dataset.action = "dec";
      dec.setAttribute("aria-label", t("qty.dec"));
      dec.textContent = "−";
      const input = document.createElement("input");
      input.type = "number";
      input.min = "1";
      input.max = "99";
      input.value = String(item.qty);
      input.inputMode = "numeric";
      input.setAttribute("aria-label", t("qty.label"));
      input.dataset.qty = "";
      const inc = document.createElement("button");
      inc.type = "button";
      inc.dataset.action = "inc";
      inc.setAttribute("aria-label", t("qty.inc"));
      inc.textContent = "+";
      qty.append(dec, input, inc);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove";
      remove.dataset.action = "remove";
      remove.textContent = t("card.remove");
      const total = document.createElement("span");
      total.className = "line-total";
      total.textContent = money(lineTotal);
      bottom.append(qty, remove, total);
      body.append(bottom);
      article.append(img, body);
      lines.append(article);
    }
    $("cart-subtotal").textContent = money(cartSubtotal(cart)) + " AUD";
  }

  function renderCheckoutSummary(cart) {
    const summary = $("checkout-summary");
    summary.replaceChildren();
    if (!cart.length) {
      const empty = document.createElement("p");
      empty.textContent = t("checkout.empty");
      summary.append(empty);
      return;
    }
    const list = document.createElement("ul");
    list.className = "lines";
    for (const item of cart) {
      const product = bySku.get(item.sku);
      const view = vp(product);
      const lineTotal = Number(product.price) * item.qty;
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = product.number + " " + view.name + (item.option ? " (" + item.option + ")" : "") + " × " + item.qty;
      const amount = document.createElement("span");
      amount.textContent = money(lineTotal);
      li.append(label, amount);
      list.append(li);
    }
    const subtotal = document.createElement("p");
    subtotal.className = "subtotal";
    const subtotalLabel = document.createElement("span");
    subtotalLabel.textContent = t("cart.subtotal");
    const subtotalValue = document.createElement("strong");
    subtotalValue.textContent = money(cartSubtotal(cart)) + " AUD";
    subtotal.append(subtotalLabel, subtotalValue);
    const note = document.createElement("p");
    note.className = "fine";
    note.textContent = t("checkout.note");
    summary.append(list, subtotal, note);
  }

  function formatDate(iso) {
    const parts = iso.split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => !part)) return iso;
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    return date.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
  }

  function customerDate(order) {
    if (order.deliveryDate) return formatDate(order.deliveryDate);
    if (order.deliveryDateLabel && order.deliveryDateLabel !== "Not specified") return order.deliveryDateLabel;
    return t("details.notSpecified");
  }

  function displayName(item) {
    const product = item && bySku.get(item.sku);
    return product ? vp(product).name : (item && item.name) || "";
  }

  function buildOrderText(order) {
    const lines = [
      `Johnny Yes order ${order.reference}`,
      "Retail order. Payment is arranged offline. There is no card payment on this site.",
      "Johnny confirms the final total and delivery.",
      "",
      `Business: ${order.business}`,
      `Contact: ${order.contact}`,
      `Phone: ${order.phone}`,
      `Email: ${order.email}`,
      "Delivery: Melbourne metro",
      `Address: ${order.address}`,
      `Preferred delivery date: ${order.deliveryDateLabel}`,
      `Payment: ${order.payment}`,
      `Notes: ${order.notes || "None"}`,
      "",
      "Items"
    ];
    for (const item of order.items) {
      const option = item.option ? ` (${item.option})` : "";
      lines.push(`${item.number} ${item.sku} ${item.name}${option} x${item.qty} @ ${money(item.unitPrice)} = ${money(item.lineTotal)}`);
    }
    lines.push("");
    lines.push(`Subtotal: ${money(order.subtotal)} AUD`);
    lines.push("Public retail prices. Johnny confirms the final total and delivery.");
    return lines.join("\n");
  }

  function buildMailto(order) {
    const subject = encodeURIComponent(`Johnny Yes order ${order.reference}`);
    const body = encodeURIComponent(buildOrderText(order).replace(/\n/g, "\r\n"));
    return `mailto:${cfg.email || "info@johnnyyes.com.au"}?subject=${subject}&body=${body}`;
  }

  function buildSms(order) {
    const body = encodeURIComponent(buildOrderText(order));
    const number = cfg.smsNumber || "0493931508";
    const ua = navigator.userAgent || "";
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return ios ? `sms:${number}&body=${body}` : `sms:${number}?body=${body}`;
  }

  function clip(value, max) {
    return String(value ?? "").slice(0, max);
  }

  function safeOrder(order) {
    if (!order || typeof order !== "object" || !Array.isArray(order.items)) return null;
    const payments = ["Bank transfer", "Cash on delivery"];
    const items = [];
    for (const raw of order.items) {
      const product = raw && bySku.get(resolveSku(raw.sku));
      if (!product) continue;
      const option = validOption(product, raw.option);
      if (option === null) continue;
      const qty = clamp(raw.qty);
      const unitPrice = Number(product.price);
      items.push({
        number: product.number,
        sku: product.sku,
        name: product.name,
        option,
        qty,
        unitPrice,
        lineTotal: unitPrice * qty
      });
    }
    return {
      reference: clip(order.reference, 40),
      business: clip(order.business, 120),
      contact: clip(order.contact, 120),
      phone: clip(order.phone, 40),
      email: clip(order.email, 120),
      address: clip(order.address, 240),
      deliveryDate: /^\d{4}-\d{2}-\d{2}$/.test(order.deliveryDate || "") ? order.deliveryDate : "",
      deliveryDateLabel: clip(order.deliveryDateLabel, 40) || "Not specified",
      payment: payments.includes(order.payment) ? order.payment : "",
      notes: clip(order.notes, 500),
      items,
      subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0),
      formResult: order.formResult,
      formError: clip(order.formError, 200)
    };
  }

  function renderOrderDetails(order) {
    const root = $("order-details");
    root.replaceChildren();
    const rows = [
      [t("details.business"), order.business],
      [t("details.contact"), order.contact],
      [t("details.phone"), order.phone],
      [t("details.email"), order.email],
      [t("details.delivery"), t("details.metro")],
      [t("details.address"), order.address],
      [t("details.date"), customerDate(order)],
      [t("details.payment"), paymentLabel(order.payment)],
      [t("details.notes"), order.notes || t("details.none")]
    ];
    const list = document.createElement("dl");
    for (const [label, value] of rows) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value;
      row.append(term, detail);
      list.append(row);
    }
    const heading = document.createElement("h2");
    heading.textContent = t("details.items");
    const items = document.createElement("ul");
    items.className = "lines";
    for (const item of order.items) {
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = item.number + " " + item.sku + " " + displayName(item) + (item.option ? " (" + item.option + ")" : "") + " × " + item.qty;
      const amount = document.createElement("span");
      amount.textContent = money(item.lineTotal);
      li.append(label, amount);
      items.append(li);
    }
    const subtotal = document.createElement("p");
    subtotal.className = "subtotal";
    const subtotalLabel = document.createElement("span");
    subtotalLabel.textContent = t("details.subtotal");
    const subtotalValue = document.createElement("strong");
    subtotalValue.textContent = money(order.subtotal) + " AUD";
    subtotal.append(subtotalLabel, subtotalValue);
    const note = document.createElement("p");
    note.className = "fine";
    note.textContent = t("details.note");
    root.append(list, heading, items, subtotal, note);
  }

  function paintFormStatus(order) {
    const status = $("send-status");
    const kicker = $("confirm-kicker");
    if (!order || !status) return;
    if (order.formResult === "sending") {
      if (kicker) kicker.textContent = t("confirm.sending");
      status.textContent = t("confirm.status.sending");
    } else if (order.formResult === "sent") {
      if (kicker) kicker.textContent = t("confirm.sent");
      status.textContent = t("confirm.status.sent");
    } else if (order.formResult === "failed") {
      if (kicker) kicker.textContent = t("confirm.failed");
      status.textContent = t("confirm.status.failed");
    } else {
      if (kicker) kicker.textContent = t("confirm.prepared");
      status.textContent = t("confirm.status.prepared");
    }
  }

  function renderConfirm() {
    const order = safeOrder(readOrder());
    if (!order || !order.reference) return;
    document.title = tf("title.confirm", { ref: order.reference });
    $("order-reference").textContent = tf("confirm.heading", { ref: order.reference });
    const copyStatus = $("copy-status");
    if (copyStatus) {
      copyStatus.textContent = "";
      copyStatus.classList.remove("is-visible");
    }
    const text = buildOrderText(order);
    $("order-text").textContent = text;
    $("send-email").href = buildMailto(order);
    $("send-sms").href = buildSms(order);
    renderOrderDetails(order);
    paintFormStatus(order);
  }

  function showErrors(errors) {
    const box = $("form-errors");
    const form = $("checkout-form");
    for (const el of form.querySelectorAll("[aria-invalid]")) el.removeAttribute("aria-invalid");
    box.replaceChildren();
    if (!errors.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const intro = document.createElement("p");
    intro.textContent = t("errors.intro");
    const list = document.createElement("ul");
    for (const error of errors) {
      const item = document.createElement("li");
      item.textContent = error[1];
      list.append(item);
    }
    box.append(intro, list);
    for (const [name] of errors) {
      if (name === "payment") {
        $("payment-field").setAttribute("aria-invalid", "true");
        continue;
      }
      const field = form.querySelector(`[name="${name}"]`);
      if (field) field.setAttribute("aria-invalid", "true");
    }
  }

  function validate(form) {
    const payment = form.querySelector('input[name="payment"]:checked');
    const data = {
      business: form.business.value.trim(),
      contact: form.contact.value.trim(),
      phone: form.phone.value.trim(),
      email: form.email.value.trim(),
      address: form.address.value.trim(),
      deliveryDate: form.deliveryDate.value,
      notes: form.notes.value.trim(),
      payment: payment ? payment.value : ""
    };
    const errors = [];
    if (!data.business) errors.push(["business", t("err.business")]);
    if (!data.contact) errors.push(["contact", t("err.contact")]);
    if (data.phone.replace(/\D/g, "").length < 8) errors.push(["phone", t("err.phone")]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push(["email", t("err.email")]);
    if (data.address.length < 8) errors.push(["address", t("err.address")]);
    if (data.deliveryDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const chosen = new Date(data.deliveryDate + "T00:00:00");
      if (Number.isNaN(chosen.getTime()) || chosen < today) {
        errors.push(["deliveryDate", t("err.date")]);
      }
    }
    if (!data.payment) errors.push(["payment", t("err.payment")]);
    return { data, errors };
  }

  function makeReference() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    let suffix = "";
    for (const byte of bytes) suffix += alphabet[byte % alphabet.length];
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `JY-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${suffix}`;
  }

  function lineItemsText(order) {
    return order.items.map((item) => {
      const option = item.option ? " (" + item.option + ")" : "";
      return item.sku + " " + item.name + option + " x" + item.qty + " @ " + money(item.unitPrice) + " = " + money(item.lineTotal);
    }).join("\n");
  }

  function formSubmitBody(order) {
    const honey = $("order-honey");
    return {
      _subject: "New Johnny Yes order " + order.reference,
      _template: "table",
      _captcha: "false",
      _replyto: order.email,
      _honey: honey ? honey.value : "",
      order_reference: order.reference,
      customer_name: order.contact,
      business_name: order.business,
      phone: order.phone,
      email: order.email,
      delivery_address: order.address,
      payment_preference: order.payment,
      notes: order.notes || "None",
      preferred_delivery_date: order.deliveryDateLabel,
      line_items: lineItemsText(order),
      item_count: String(order.items.reduce((sum, item) => sum + Number(item.qty), 0)),
      subtotal: money(order.subtotal) + " AUD"
    };
  }

  async function submitFormEndpoint(order) {
    const endpoint = String(cfg.formEndpoint || "").trim();
    if (!endpoint) return;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(formSubmitBody(order))
      });
      let payload = null;
      try { payload = await response.json(); } catch (parseError) { payload = null; }
      const accepted = payload && (payload.success === true || payload.success === "true");
      if (!response.ok || !accepted) throw new Error(response.ok ? "form not accepted" : "status " + response.status);
      order.formResult = "sent";
      order.formError = "";
    } catch (error) {
      order.formResult = "failed";
      order.formError = error && error.message ? String(error.message).slice(0, 200) : "request failed";
    }
    const saved = readOrder();
    if (saved && saved.reference && saved.reference !== order.reference) return;
    writeOrder(order);
    if (currentView() === "confirm") paintFormStatus(order);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (copyError) { ok = false; }
      area.remove();
      return ok;
    }
  }

  function bindQty(root) {
    root.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const card = button.closest("[data-sku]");
      if (!card) return;
      const qtyInput = card.querySelector("[data-qty]");
      if (button.dataset.action === "inc" || button.dataset.action === "dec") {
        const delta = button.dataset.action === "inc" ? 1 : -1;
        qtyInput.value = String(clamp((parseInt(qtyInput.value, 10) || 1) + delta));
        return;
      }
      if (button.dataset.action === "add") {
        const optionEl = card.querySelector("[data-option]");
        const option = optionEl ? optionEl.value.trim() : "";
        addLine(card.dataset.sku, option, clamp(qtyInput.value));
        qtyInput.value = "1";
        button.textContent = t("card.added");
        window.setTimeout(() => { button.textContent = t("card.add"); }, 900);
      }
    });
  }

  function bindSearch() {
    const form = $("search-form");
    const input = $("product-search");
    if (!form || !input) return;
    const params = new URLSearchParams(location.search);
    if (params.get("q")) {
      searchQuery = params.get("q").trim().toLowerCase();
      input.value = params.get("q");
    }
    if (PAGE !== "shop") return;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      searchQuery = input.value.trim().toLowerCase();
      if (currentView() !== "shop") location.hash = "#shop";
      applyFilters();
    });
    input.addEventListener("input", () => {
      searchQuery = input.value.trim().toLowerCase();
      if (currentView() !== "shop") return;
      applyFilters();
    });
  }

  function bind() {
    if ($("catalogue")) bindQty($("catalogue"));
    if ($("product-buy")) bindQty($("product-buy"));

    if ($("cart-lines")) {
      $("cart-lines").addEventListener("click", (event) => {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        const row = button.closest("[data-key]");
        if (!row) return;
        const key = row.dataset.key;
        const cart = knownCart();
        const item = cart.find((line) => lineKey(line.sku, line.option) === key);
        if (!item) return;
        if (button.dataset.action === "remove") {
          writeCart(cart.filter((line) => lineKey(line.sku, line.option) !== key));
        } else if (button.dataset.action === "inc" || button.dataset.action === "dec") {
          item.qty = clamp(item.qty + (button.dataset.action === "inc" ? 1 : -1));
          writeCart(cart);
        } else {
          return;
        }
        refresh();
      });

      $("cart-lines").addEventListener("change", (event) => {
        if (!event.target.matches("[data-qty]")) return;
        const row = event.target.closest("[data-key]");
        const cart = knownCart();
        const item = cart.find((line) => lineKey(line.sku, line.option) === row.dataset.key);
        if (!item) return;
        item.qty = clamp(event.target.value);
        writeCart(cart);
        refresh();
      });
    }

    if ($("checkout-form")) {
      $("checkout-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const { data, errors } = validate(form);
        const cart = knownCart();
        if (!cart.length) errors.unshift(["", t("err.empty")]);
        showErrors(errors);
        if (errors.length) {
          const first = errors[0][0] && form.querySelector(`[name="${errors[0][0]}"]`);
          if (first) first.focus();
          else $("form-errors").focus?.();
          return;
        }
        const button = $("place-order");
        button.disabled = true;
        button.textContent = t("form.sending");
        const items = cart.map((item) => {
          const product = bySku.get(item.sku);
          const lineTotal = Number(product.price) * item.qty;
          return {
            number: product.number,
            sku: product.sku,
            name: product.name,
            option: item.option,
            qty: item.qty,
            unitPrice: Number(product.price),
            lineTotal
          };
        });
        const endpoint = String(cfg.formEndpoint || "").trim();
        const order = {
          reference: makeReference(),
          business: data.business,
          contact: data.contact,
          phone: data.phone,
          email: data.email,
          address: data.address,
          deliveryDate: data.deliveryDate,
          deliveryDateLabel: data.deliveryDate ? formatDate(data.deliveryDate) : "Not specified",
          payment: data.payment,
          notes: data.notes,
          items,
          subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0),
          formResult: endpoint ? "sending" : "skipped"
        };
        writeOrder(order);
        writeCart([]);
        try {
          await submitFormEndpoint(order);
        } finally {
          button.disabled = false;
          button.textContent = t("form.place");
        }
        if (location.hash === "#confirm") applyView(true);
        else location.hash = "#confirm";
      });
    }

    if ($("copy-order")) {
      $("copy-order").addEventListener("click", async () => {
        const order = safeOrder(readOrder());
        if (!order) return;
        const reference = order.reference;
        const ok = await copyText(buildOrderText(order));
        const current = safeOrder(readOrder());
        if (!current || current.reference !== reference) return;
        $("copy-status").textContent = ok
          ? t("confirm.copied")
          : t("confirm.copyFail");
      });
    }

    if ($("print-order")) $("print-order").addEventListener("click", () => window.print());
    window.addEventListener("hashchange", () => {
      if (PAGE !== "shop") return;
      const hash = location.hash.replace(/^#/, "");
      const major = hash === "" || hash === "shop" || hash === "cart" || hash === "checkout" || hash === "confirm";
      applyView(major);
      if (hash.indexOf("cat-") === 0 || hash === "catalogue" || hash === "shop" || hash === "") {
        activeCategory = categoryFromHash();
        applyFilters();
      }
    });
  }

  function fillProductOption() {
    const mount = $("product-option");
    const sku = document.body.dataset.sku;
    const product = sku && bySku.get(sku);
    if (!mount || !product) return;
    const option = renderOption(product, null);
    if (option) mount.append(option);
  }

  async function loadCatalogue() {
    const path = (PAGE === "product" ? "../" : "") + "data/products.json";
    const response = await fetch(path);
    if (!response.ok) throw new Error("status " + response.status);
    const data = await response.json();
    categories = data.categories || [];
    products = data.products || [];
    bySku = new Map(products.map((product) => [product.sku, product]));
    const cleaned = knownCart();
    if (JSON.stringify(readCart()) !== JSON.stringify(cleaned)) writeCart(cleaned);
  }

  function showCatalogueError(errorTarget) {
    const notice = document.createElement("p");
    notice.className = "notice";
    const phone = document.createElement("a");
    phone.href = "tel:" + String(cfg.smsNumber || "0493931508").replace(/\D/g, "");
    phone.dir = "ltr";
    phone.textContent = cfg.phoneDisplay || "0493 931 508";
    const mail = document.createElement("a");
    const emailAddress = cfg.email || "info@johnnyyes.com.au";
    mail.href = "mailto:" + emailAddress;
    mail.textContent = emailAddress;
    const template = t("catalogue.error");
    const pattern = /\{(phone|email)\}/g;
    let last = 0;
    let match;
    while ((match = pattern.exec(template))) {
      if (match.index > last) notice.append(template.slice(last, match.index));
      notice.append(match[1] === "phone" ? phone : mail);
      last = match.index + match[0].length;
    }
    if (last < template.length) notice.append(template.slice(last));
    if (errorTarget) errorTarget.replaceChildren(notice);
  }

  async function init() {
    bindSearch();
    const date = $("delivery-date");
    if (date) {
      const today = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      date.min = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    }
    bind();
    try {
      await loadCatalogue();
      if (PAGE === "shop" && $("catalogue")) renderCatalogue();
      if (PAGE === "product") fillProductOption();
    } catch (error) {
      if ($("catalogue")) showCatalogueError($("catalogue"));
    }
    if (PAGE === "shop") {
      applyView(false);
      const hash = location.hash.replace(/^#/, "");
      if (hash.startsWith("cat-") || hash === "catalogue") {
        activeCategory = categoryFromHash();
        applyFilters();
        const target = document.getElementById("catalogue");
        if (target) target.scrollIntoView();
      }
    } else {
      refresh();
    }
  }

  init();
})();
