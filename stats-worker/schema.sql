-- Daily page views. History is kept. Nothing here deletes old rows.
CREATE TABLE IF NOT EXISTS page_daily (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  pv INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);

-- One row per daily visitor hash per path per Melbourne day.
-- The hash is SHA-256 of that day's salt, the date, the IP, and the browser
-- string. The salt changes every Melbourne day and is not stored, so a hash
-- from one day cannot be matched to another day. These rows are kept so
-- unique visitors for a page, and for the whole shop, stay exact for that day.
-- path '__site__' is the site-wide unique. People who share an IP and browser
-- count as one unique that day.
CREATE TABLE IF NOT EXISTS visitor_daily (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  PRIMARY KEY (day, path, visitor_hash)
);

CREATE INDEX IF NOT EXISTS visitor_daily_path_day
  ON visitor_daily (path, day);

-- Per-minute counters used only to refuse floods. Not part of the stats history.
-- ip_hash is a salted hash, not an IP address. Rows older than one day are deleted.
CREATE TABLE IF NOT EXISTS hit_rate (
  bucket TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, ip_hash)
);
