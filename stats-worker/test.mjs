import assert from "node:assert/strict";
import test from "node:test";
import { addDays, isBot, melbourneDay, normalizePath } from "./src/index.js";

test("melbourne date rolls at Melbourne midnight", () => {
  assert.equal(melbourneDay(new Date("2026-12-13T12:30:00Z")), "2026-12-13");
  assert.equal(melbourneDay(new Date("2026-12-13T13:30:00Z")), "2026-12-14");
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
