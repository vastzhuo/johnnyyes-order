const SHOP_ORIGIN = "https://shop.johnnyyes.com.au";
const SITE_PATH = "__site__";
const MAX_BODY = 2048;
const MINUTE_LIMIT = 30;
const DAY_LIMIT = 400;

const BOT_UA =
  /googlebot|bingbot|duckduckbot|baiduspider|yandex|slurp|facebookexternalhit|twitterbot|linkedinbot|embedly|pinterestbot|slackbot|discordbot|telegrambot|whatsapp|applebot|petalbot|ahrefs|semrush|mj12bot|dotbot|bytespider|gptbot|claudebot|amazonbot|ccbot|ia_archiver|headless|phantomjs|puppeteer|playwright|selenium|wget|curl\/|python-requests|go-http-client|scrapy|libwww|httpclient|lighthouse|pagespeed|pingdom|uptimerobot|spider|crawler|\bcrawl\b/i;

export function isBot(userAgent) {
  if (typeof userAgent !== "string" || userAgent.trim() === "") return true;
  return BOT_UA.test(userAgent);
}

export function melbourneDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Melbourne",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function melbourneMinute(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Australia/Melbourne",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

export function rateCutoff(minute) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(minute);
  if (!match) return "";
  return `${addDays(match[1], -1)}T${match[2]}`;
}

export function addDays(day, delta) {
  const [year, month, date] = day.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, date));
  utc.setUTCDate(utc.getUTCDate() + delta);
  return utc.toISOString().slice(0, 10);
}

export function normalizePath(input) {
  if (typeof input !== "string") return "";
  const trimmed = input.trim();
  if (!trimmed.startsWith("/") || trimmed.length > 200) return "";
  if (/[?#\\\s]/.test(trimmed) || trimmed.includes("..")) return "";
  let path = trimmed;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  if (path === "/index.html") path = "/";
  const productFile = path.match(/^\/products\/([A-Za-z0-9-]{1,40})\.html$/);
  if (productFile) path = `/product/${productFile[1]}`;
  if (path === SITE_PATH || path.includes(SITE_PATH)) return "";
  if (path === "/" || path === "/returns.html" || path === "/privacy.html") return path;
  if (/^\/product\/[A-Za-z0-9-]{1,40}$/.test(path)) return path;
  if (/^\/category\/[a-z0-9-]{1,40}$/.test(path)) return path;
  return "";
}

export function isDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, date] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, date));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === date;
}

export async function readLimited(request, max) {
  const declared = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export function decodeBasicPassword(encoded) {
  const bytes = Uint8Array.from(atob(encoded.trim()), (char) => char.charCodeAt(0));
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const colon = decoded.indexOf(":");
  if (colon < 0) return "";
  return decoded.slice(colon + 1);
}

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function corsHeaders(origin) {
  if (origin !== SHOP_ORIGIN) return {};
  return {
    "Access-Control-Allow-Origin": SHOP_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function text(body, status, extra = {}) {
  return new Response(body, {
    status,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8", ...extra },
  });
}

function noContent(extra = {}) {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store", ...extra },
  });
}

async function passwordsMatch(given, expected) {
  if (!expected) return false;
  const encode = (value) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [left, right] = await Promise.all([encode(given), encode(expected)]);
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function authorized(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Basic ")) return false;
  let password = "";
  try {
    password = decodeBasicPassword(header.slice(6));
  } catch (error) {
    return false;
  }
  if (!password) return false;
  return passwordsMatch(password, env.ADMIN_PASSWORD || "");
}

function unauthorized() {
  return text("Authentication required.\n", 401, {
    "WWW-Authenticate": 'Basic realm="Johnny Yes stats", charset="UTF-8"',
    "X-Robots-Tag": "noindex",
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

function rangeFrom(url, today) {
  const from = url.searchParams.get("from") || addDays(today, -29);
  const to = url.searchParams.get("to") || today;
  if (!isDay(from) || !isDay(to) || from > to) return null;
  const span = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
  if (!Number.isFinite(span) || span > 3660) return null;
  return { from, to };
}

async function loadStats(db, from, to) {
  const [pageViews, uniques, pages, pageUniques] = await db.batch([
    db.prepare("SELECT day, SUM(pv) AS pv FROM page_daily WHERE day >= ? AND day <= ? GROUP BY day").bind(from, to),
    db.prepare(
      "SELECT day, COUNT(*) AS uv FROM visitor_daily WHERE path = ? AND day >= ? AND day <= ? GROUP BY day"
    ).bind(SITE_PATH, from, to),
    db.prepare(
      `SELECT path, SUM(pv) AS pv
       FROM page_daily
       WHERE day >= ? AND day <= ?
       GROUP BY path
       ORDER BY pv DESC, path ASC`
    ).bind(from, to),
    db.prepare(
      `SELECT path, COUNT(*) AS uv
       FROM visitor_daily
       WHERE path != ? AND day >= ? AND day <= ?
       GROUP BY path`
    ).bind(SITE_PATH, from, to),
  ]);
  const pvByDay = new Map((pageViews.results || []).map((row) => [row.day, Number(row.pv)]));
  const uvByDay = new Map((uniques.results || []).map((row) => [row.day, Number(row.uv)]));
  const uvByPath = new Map((pageUniques.results || []).map((row) => [row.path, Number(row.uv)]));
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    days.push({ date: day, pv: pvByDay.get(day) || 0, uv: uvByDay.get(day) || 0 });
  }
  return {
    days,
    pages: (pages.results || []).map((row) => ({
      path: row.path,
      pv: Number(row.pv),
      uv: uvByPath.get(row.path) || 0,
    })),
  };
}

function csv(rows, headers) {
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => row[header]).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function adminHtml(today, range, recent, selected) {
  const dayRows = recent.days
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.date)}</td><td>${row.pv}</td><td>${row.uv}</td></tr>`
    )
    .join("");
  const pageRows = selected.pages
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.path)}</td><td>${row.pv}</td><td>${row.uv}</td></tr>`
    )
    .join("");
  const query = `from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Johnny Yes page stats</title>
  <style>
    body { font-family: sans-serif; margin: 24px; color: #172033; }
    table { border-collapse: collapse; margin: 12px 0 28px; }
    th, td { border: 1px solid #d5dbe3; padding: 6px 10px; text-align: left; }
    th { background: #f4f7fb; }
    form { display: flex; gap: 12px; align-items: end; margin: 12px 0; }
    label { display: grid; gap: 4px; font-size: 14px; }
  </style>
</head>
<body>
  <h1>Johnny Yes page stats</h1>
  <p>Melbourne dates. Page views count every hit. A unique visitor is one IP address and browser for that day. People who share both count once. The daily hash is not linked to any other day.</p>
  <h2>Last 30 days</h2>
  <table>
    <thead><tr><th>Date</th><th>Page views</th><th>Unique visitors</th></tr></thead>
    <tbody>${dayRows}</tbody>
  </table>
  <h2>Pages</h2>
  <form method="get" action="/admin">
    <label>From <input type="date" name="from" value="${escapeHtml(range.from)}" required></label>
    <label>To <input type="date" name="to" value="${escapeHtml(range.to)}" required></label>
    <button type="submit">Show</button>
  </form>
  <p>
    <a href="/admin/export.csv?view=days&amp;${query}">Download daily CSV</a>
    ·
    <a href="/admin/export.csv?view=pages&amp;${query}">Download page CSV</a>
  </p>
  <table>
    <thead><tr><th>Path</th><th>Page views</th><th>Unique visitors</th></tr></thead>
    <tbody>${pageRows || '<tr><td colspan="3">No views in this range.</td></tr>'}</tbody>
  </table>
  <p>Today in Melbourne is ${escapeHtml(today)}.</p>
</body>
</html>`;
}

async function allowHit(db, day, minute, ipHash) {
  const nextDay = addDays(day, 1);
  const [daily, current] = await db.batch([
    db.prepare(
      "SELECT COALESCE(SUM(n), 0) AS n FROM hit_rate WHERE ip_hash = ? AND bucket >= ? AND bucket < ?"
    ).bind(ipHash, day, nextDay),
    db.prepare("SELECT n FROM hit_rate WHERE bucket = ? AND ip_hash = ?").bind(minute, ipHash),
  ]);
  const dailyCount = Number(daily.results?.[0]?.n || 0);
  const minuteCount = Number(current.results?.[0]?.n || 0);
  return dailyCount < DAY_LIMIT && minuteCount < MINUTE_LIMIT;
}

async function handleHit(request, env) {
  const origin = request.headers.get("Origin");
  const headers = corsHeaders(origin);
  if (request.method === "OPTIONS") {
    if (origin !== SHOP_ORIGIN) return text("Origin not allowed.\n", 403);
    return noContent(headers);
  }
  if (request.method !== "POST") return text("Method not allowed.\n", 405, headers);
  if (origin !== SHOP_ORIGIN) return text("Origin not allowed.\n", 403);
  const type = request.headers.get("Content-Type") || "";
  if (!type.toLowerCase().startsWith("text/plain")) return noContent(headers);
  const userAgent = request.headers.get("User-Agent") || "";
  if (isBot(userAgent)) return noContent(headers);
  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (!env.STATS_SALT || !env.HIT_TOKEN) return text("Stats are not configured.\n", 500, headers);
  if (!ip) return noContent(headers);
  const raw = await readLimited(request, MAX_BODY);
  if (raw === null) return noContent(headers);
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (error) {
    return noContent(headers);
  }
  if (!payload || typeof payload !== "object" || typeof payload.token !== "string") return noContent(headers);
  if (!(await passwordsMatch(payload.token, env.HIT_TOKEN))) return text("Forbidden.\n", 403, headers);
  const path = normalizePath(payload.path);
  if (!path) return noContent(headers);
  const day = melbourneDay();
  const minute = melbourneMinute();
  const dailySalt = await sha256(`${env.STATS_SALT}|${day}`);
  const hash = await sha256(`${dailySalt}|${day}|${ip}|${userAgent}`);
  const ipHash = await sha256(`${dailySalt}|rate|${ip}`);
  const cutoff = rateCutoff(minute);
  await env.DB.prepare("DELETE FROM hit_rate WHERE bucket < ?").bind(cutoff).run();
  if (!(await allowHit(env.DB, day, minute, ipHash))) return text("Too many hits.\n", 429, headers);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO hit_rate (bucket, ip_hash, n) VALUES (?, ?, 1)
       ON CONFLICT(bucket, ip_hash) DO UPDATE SET n = n + 1`
    ).bind(minute, ipHash),
    env.DB.prepare(
      `INSERT INTO page_daily (day, path, pv) VALUES (?, ?, 1)
       ON CONFLICT(day, path) DO UPDATE SET pv = pv + 1`
    ).bind(day, path),
    env.DB.prepare(
      "INSERT OR IGNORE INTO visitor_daily (day, path, visitor_hash) VALUES (?, ?, ?)"
    ).bind(day, path, hash),
    env.DB.prepare(
      "INSERT OR IGNORE INTO visitor_daily (day, path, visitor_hash) VALUES (?, ?, ?)"
    ).bind(day, SITE_PATH, hash),
  ]);
  return noContent(headers);
}

async function handleAdmin(request, env) {
  if (!(await authorized(request, env))) return unauthorized();
  const url = new URL(request.url);
  const today = melbourneDay();
  const recentRange = { from: addDays(today, -29), to: today };
  const selectedRange = rangeFrom(url, today);
  if (!selectedRange) return text("Use from and to as YYYY-MM-DD, with from on or before to.\n", 400);
  const recent = await loadStats(env.DB, recentRange.from, recentRange.to);
  const selected = await loadStats(env.DB, selectedRange.from, selectedRange.to);
  if (url.pathname === "/admin/api") {
    return new Response(
      JSON.stringify({
        timezone: "Australia/Melbourne",
        today,
        last30Days: recent.days,
        from: selectedRange.from,
        to: selectedRange.to,
        pages: selected.pages,
      }),
      {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
        },
      }
    );
  }
  if (url.pathname === "/admin/export.csv") {
    const view = url.searchParams.get("view") === "days" ? "days" : "pages";
    const body =
      view === "days"
        ? csv(selected.days, ["date", "pv", "uv"])
        : csv(selected.pages, ["path", "pv", "uv"]);
    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="johnnyyes-${view}-${selectedRange.from}-to-${selectedRange.to}.csv"`,
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  }
  return new Response(adminHtml(today, selectedRange, recent, selected), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/hit") return await handleHit(request, env);
      if (url.pathname === "/admin" || url.pathname === "/admin/api" || url.pathname === "/admin/export.csv") {
        if (request.method !== "GET") return text("Method not allowed.\n", 405);
        return await handleAdmin(request, env);
      }
      return text("Not found.\n", 404);
    } catch (error) {
      console.error(error);
      return text("Stats are unavailable.\n", 500);
    }
  },
};
