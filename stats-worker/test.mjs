import assert from "node:assert/strict";
import test from "node:test";
import { addDays, decodeBasicPassword, isBot, isDay, melbourneDay, melbourneMinute, normalizePath, rateCutoff, readLimited } from "./src/index.js";

test("melbourne date rolls at Melbourne midnight", () => {
  assert.equal(melbourneDay(new Date("2026-12-13T12:30:00Z")), "2026-12-13");
  assert.equal(melbourneDay(new Date("2026-12-13T13:30:00Z")), "2026-12-14");
});

test("melbourne minute is a sortable bucket", () => {
  assert.match(melbourneMinute(new Date("2026-12-13T13:05:00Z")), /^2026-12-14T00:05$/);
});

test("rate-limit rows older than one day are the ones removed", () => {
  assert.equal(rateCutoff("2026-12-14T00:05"), "2026-12-13T00:05");
  assert.equal(rateCutoff("2026-01-01T09:30"), "2025-12-31T09:30");
});

test("addDays stays on the calendar", () => {
  assert.equal(addDays("2026-12-13", -29), "2026-11-14");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("paths are limited to shop pages", () => {
  assert.equal(normalizePath("/"), "/");
  assert.equal(normalizePath("/index.html"), "/");
  assert.equal(normalizePath("/returns.html"), "/returns.html");
  assert.equal(normalizePath("/products/JY-M006.html"), "/product/JY-M006");
  assert.equal(normalizePath("/product/JY-A012"), "/product/JY-A012");
  assert.equal(normalizePath("/category/wiper"), "/category/wiper");
  assert.equal(normalizePath("/category/Wiper"), "");
  assert.equal(normalizePath("__site__"), "");
  assert.equal(normalizePath("/category/__site__"), "");
  assert.equal(normalizePath("/admin"), "");
  assert.equal(normalizePath("https://shop.johnnyyes.com.au/"), "");
  assert.equal(normalizePath("/product/JY-M006?x=1"), "");
});

test("only real calendar dates are accepted", () => {
  assert.equal(isDay("2026-12-13"), true);
  assert.equal(isDay("2026-02-31"), false);
  assert.equal(isDay("2026-13-01"), false);
  assert.equal(isDay("2026-12-13T00:00:00Z"), false);
});

test("basic auth passwords are decoded as UTF-8", () => {
  const bytes = new TextEncoder().encode("admin:päss");
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary);
  assert.equal(decodeBasicPassword(encoded), "päss");
});

test("oversized bodies are dropped before they are kept", async () => {
  const request = new Request("https://stats.example/hit", {
    method: "POST",
    body: "x".repeat(20),
    headers: { "Content-Length": "20" },
  });
  assert.equal(await readLimited(request, 8), null);
  const small = new Request("https://stats.example/hit", {
    method: "POST",
    body: "hello",
  });
  assert.equal(await readLimited(small, 8), "hello");
});

test("empty and crawler browsers are dropped", () => {
  assert.equal(isBot(""), true);
  assert.equal(isBot("   "), true);
  assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
  assert.equal(isBot("Mozilla/5.0 HeadlessChrome/131.0.0.0"), true);
  assert.equal(isBot("curl/8.5.0"), true);
  assert.equal(
    isBot("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"),
    false
  );
});
