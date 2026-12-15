(function () {
  const LANGS = ["en", "hi", "ar", "zh-Hans"];
  const KEY = "johnnyyes-lang";
  const EN = {
    "cart.aria": "Cart, {n}",
    "qty.for": "Quantity for {name}",
    "qty.dec": "Decrease quantity",
    "qty.inc": "Increase quantity",
    "qty.label": "Quantity",
    "card.add": "Add to order",
    "card.added": "Added",
    "card.sku": "SKU",
    "card.aud": "Australian dollars",
    "card.each": "each",
    "card.remove": "Remove",
    "option.same": "Same price for each option.",
    "option.optional": "Optional. Same price either way.",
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
    "order.title": "Johnny Yes order {ref}",
    "order.retail": "Retail order. Payment is arranged offline. There is no card payment on this site.",
    "order.confirms": "Johnny confirms the final total and delivery.",
    "order.business": "Business:",
    "order.contact": "Contact:",
    "order.phone": "Phone:",
    "order.email": "Email:",
    "order.delivery": "Delivery:",
    "order.address": "Address:",
    "order.date": "Preferred delivery date:",
    "order.payment": "Payment:",
    "order.notes": "Notes:",
    "order.items": "Items",
    "order.subtotal": "Subtotal:",
    "order.footer": "Public retail prices. Johnny confirms the final total and delivery.",
    "link.returns": "Returns & Refunds",
    "link.privacy": "Privacy Policy",
    "form.agree": "By placing an order you agree to our {returns} policy and {privacy}.",
    "catalogue.error": "The catalogue could not be loaded. Call Johnny on {phone} or email {email}."
  };

  let lang = "en";
  let dict = null;
  const listeners = [];
  const originals = new WeakMap();
  let policySaved = null;

  function storageGet() {
    try { return localStorage.getItem(KEY) || ""; } catch (error) { return ""; }
  }

  function storageSet(value) {
    try { localStorage.setItem(KEY, value); } catch (error) { /* keep the page usable */ }
  }

  function readRequest() {
    let query = "";
    try { query = new URLSearchParams(location.search).get("lang") || ""; } catch (error) { query = ""; }
    if (LANGS.indexOf(query) !== -1) return { lang: query, explicit: true };
    const saved = storageGet();
    if (LANGS.indexOf(saved) !== -1) return { lang: saved, explicit: false };
    return { lang: "en", explicit: false };
  }

  function t(key) {
    if (lang !== "en" && dict && dict.ui && typeof dict.ui[key] === "string" && dict.ui[key]) return dict.ui[key];
    return Object.prototype.hasOwnProperty.call(EN, key) ? EN[key] : key;
  }

  function tf(key, vars) {
    return t(key).replace(/\{(\w+)\}/g, function (_, name) {
      return vars && vars[name] != null ? String(vars[name]) : "";
    });
  }

  function product(item) {
    if (!item || lang === "en" || !dict || !dict.products) return item;
    const row = dict.products[item.sku];
    if (!row) return item;
    return Object.assign({}, item, {
      name: row.name || item.name,
      spec: row.spec || item.spec,
      description: row.description || item.description
    });
  }

  function category(item) {
    if (!item || lang === "en" || !dict || !dict.categories) return item;
    const row = dict.categories[item.id];
    if (!row) return item;
    return Object.assign({}, item, {
      name: row.name || item.name,
      summary: row.summary || item.summary
    });
  }

  function optionLabel(label) {
    if (lang === "en" || !dict || !dict.options || !dict.options.labels) return label;
    return dict.options.labels[label] || label;
  }

  function optionPlaceholder(text) {
    if (lang === "en" || !dict || !dict.options || !dict.options.placeholders) return text;
    return dict.options.placeholders[text] || text;
  }

  function remember(el, field, value) {
    let bag = originals.get(el);
    if (!bag) {
      bag = {};
      originals.set(el, bag);
    }
    if (!Object.prototype.hasOwnProperty.call(bag, field)) bag[field] = value;
    return bag[field];
  }

  function pageFile() {
    const name = (location.pathname.split("/").pop() || "index.html");
    return /\.html$/.test(name) ? name : "index.html";
  }

  function withLang(href) {
    const parts = String(href).split("#");
    const base = parts[0];
    const hash = parts[1] ? "#" + parts[1] : "";
    if (!/^(index|privacy|returns)\.html$/.test(base)) return href;
    if (lang === "en") return base + hash;
    return base + "?lang=" + encodeURIComponent(lang) + hash;
  }

  function applyLinks() {
    document.querySelectorAll("a[href]").forEach(function (anchor) {
      if (anchor.hasAttribute("data-set-lang")) {
        const code = anchor.getAttribute("data-set-lang");
        const file = pageFile();
        anchor.setAttribute("aria-current", code === lang ? "true" : "false");
        anchor.href = code === "en" ? file + location.hash : file + "?lang=" + encodeURIComponent(code) + location.hash;
        return;
      }
      if (!anchor.dataset.i18nHref) anchor.dataset.i18nHref = anchor.getAttribute("href");
      const href = anchor.dataset.i18nHref;
      if (/^(index|privacy|returns)\.html(?:#.*)?$/.test(href)) anchor.href = withLang(href);
    });
  }

  function appendFormatted(parent, text) {
    const pattern = /\[\[([^\]|]+)\|([^\]]+)\]\]|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
    let last = 0;
    let match;
    while ((match = pattern.exec(text))) {
      if (match.index > last) parent.append(text.slice(last, match.index));
      if (match[1]) {
        const href = match[1];
        const allowed = /^(https:\/\/|index\.html|privacy\.html|returns\.html)/.test(href);
        if (!allowed) parent.append(match[2]);
        else {
          const link = document.createElement("a");
          if (/^https:\/\//.test(href)) {
            link.href = href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
          } else link.href = withLang(href);
          link.textContent = match[2];
          parent.append(link);
        }
      } else if (match[3]) {
        const strong = document.createElement("strong");
        strong.textContent = match[3];
        parent.append(strong);
      } else if (match[4]) {
        const em = document.createElement("em");
        em.textContent = match[4];
        parent.append(em);
      }
      last = match.index + match[0].length;
    }
    if (last < text.length) parent.append(text.slice(last));
  }

  function renderBlocks(root, blocks) {
    root.replaceChildren();
    (blocks || []).forEach(function (block) {
      if (!block || typeof block !== "object") return;
      if (block.h1 || block.h2) {
        const heading = document.createElement(block.h1 ? "h1" : "h2");
        heading.textContent = block.h1 || block.h2;
        root.append(heading);
        return;
      }
      if (typeof block.p === "string") {
        const p = document.createElement("p");
        appendFormatted(p, block.p);
        root.append(p);
        return;
      }
      if (Array.isArray(block.ul)) {
        const ul = document.createElement("ul");
        block.ul.forEach(function (item) {
          const li = document.createElement("li");
          appendFormatted(li, String(item));
          ul.append(li);
        });
        root.append(ul);
      }
    });
  }

  function applyPolicy() {
    const article = document.querySelector(".policy-body[data-policy]");
    if (!article) return;
    if (!policySaved) policySaved = article.cloneNode(true);
    const name = article.dataset.policy;
    const blocks = lang !== "en" && dict && dict.pages ? dict.pages[name] : null;
    if (blocks) renderBlocks(article, blocks);
    else article.replaceChildren.apply(article, Array.from(policySaved.cloneNode(true).childNodes));
  }

  function applyRich(el) {
    const key = el.getAttribute("data-i18n-rich");
    if (!originals.get(el) || !originals.get(el).nodes) {
      const bag = originals.get(el) || {};
      bag.nodes = Array.from(el.childNodes).map(function (node) { return node.cloneNode(true); });
      originals.set(el, bag);
    }
    if (lang === "en") {
      el.replaceChildren.apply(el, originals.get(el).nodes.map(function (node) { return node.cloneNode(true); }));
      return;
    }
    const template = t(key);
    el.replaceChildren();
    const pattern = /\{(returns|privacy)\}/g;
    let last = 0;
    let match;
    while ((match = pattern.exec(template))) {
      if (match.index > last) el.append(template.slice(last, match.index));
      const link = document.createElement("a");
      if (match[1] === "returns") {
        link.href = withLang("returns.html");
        link.textContent = t("link.returns");
      } else {
        link.href = withLang("privacy.html");
        link.textContent = t("link.privacy");
      }
      el.append(link);
      last = match.index + match[0].length;
    }
    if (last < template.length) el.append(template.slice(last));
  }

  function applyDom() {
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      const key = el.getAttribute("data-i18n");
      const original = remember(el, "text", el.textContent);
      el.textContent = lang === "en" ? original : (dict && dict.ui && dict.ui[key]) || original;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-placeholder");
      const original = remember(el, "placeholder", el.getAttribute("placeholder") || "");
      const next = lang === "en" ? original : (dict && dict.ui && dict.ui[key]) || original;
      el.setAttribute("placeholder", next);
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-aria");
      const original = remember(el, "aria", el.getAttribute("aria-label") || "");
      const next = lang === "en" ? original : (dict && dict.ui && dict.ui[key]) || original;
      el.setAttribute("aria-label", next);
    });
    document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-alt");
      const original = remember(el, "alt", el.getAttribute("alt") || "");
      const next = lang === "en" ? original : (dict && dict.ui && dict.ui[key]) || original;
      el.setAttribute("alt", next);
    });
    document.querySelectorAll("[data-i18n-rich]").forEach(applyRich);
    const title = document.querySelector("title[data-i18n]");
    if (title && !document.body.classList.contains("is-shop-title")) {
      const key = title.getAttribute("data-i18n");
      const original = remember(title, "text", title.textContent);
      title.textContent = lang === "en" ? original : (dict && dict.ui && dict.ui[key]) || original;
    }
    applyPolicy();
    applyLinks();
  }

  function applyDocument() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }

  function updateUrl() {
    const url = new URL(location.href);
    if (lang === "en") url.searchParams.delete("lang");
    else url.searchParams.set("lang", lang);
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  let generation = 0;

  function loadDict(code) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 8000);
    const script = document.querySelector("script[src$='js/i18n.js']");
    const url = script
      ? new URL("../data/i18n/" + code + ".json", script.src).href
      : "data/i18n/" + code + ".json";
    return fetch(url, { cache: "no-cache", signal: controller.signal })
      .finally(function () { clearTimeout(timer); })
      .then(function (response) {
        if (!response.ok) throw new Error("status " + response.status);
        return response.json();
      });
  }

  function fallbackEnglish() {
    lang = "en";
    dict = null;
    storageSet("en");
    applyDocument();
    updateUrl();
  }

  async function useLang(next, writeUrl) {
    if (LANGS.indexOf(next) === -1) return;
    const token = ++generation;
    lang = next;
    storageSet(next);
    dict = null;
    if (next !== "en") {
      try {
        const loaded = await loadDict(next);
        if (token !== generation) return;
        dict = loaded;
      } catch (error) {
        if (token !== generation) return;
        fallbackEnglish();
        applyDom();
        listeners.forEach(function (fn) { fn(lang); });
        return;
      }
    }
    if (token !== generation) return;
    if (writeUrl) updateUrl();
    applyDocument();
    applyDom();
    listeners.forEach(function (fn) { fn(lang); });
  }

  document.addEventListener("click", function (event) {
    const control = event.target.closest("[data-set-lang]");
    if (!control) return;
    event.preventDefault();
    useLang(control.getAttribute("data-set-lang"), true);
  });

  const request = readRequest();
  lang = request.lang;
  if (request.explicit) storageSet(lang);
  applyDocument();

  const ready = (async function () {
    const token = ++generation;
    if (lang !== "en") {
      try {
        const loaded = await loadDict(lang);
        if (token !== generation) return;
        dict = loaded;
      } catch (error) {
        if (token !== generation) return;
        fallbackEnglish();
      }
    }
    if (token !== generation) return;
    applyDom();
  })();

  window.JYi18n = {
    ready: ready,
    t: t,
    tf: tf,
    lang: function () { return lang; },
    product: product,
    category: category,
    optionLabel: optionLabel,
    optionPlaceholder: optionPlaceholder,
    onChange: function (fn) { listeners.push(fn); }
  };
})();
