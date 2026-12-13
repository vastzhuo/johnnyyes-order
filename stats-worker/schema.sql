-- Daily page views. History is kept. Nothing here deletes old rows.
CREATE TABLE IF NOT EXISTS page_daily (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  pv INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);

-- One row per visitor per path per Melbourne day.
-- path '__site__' is the site-wide unique for that day, so a person who
-- opens several pages still counts once for the whole shop.
CREATE TABLE IF NOT EXISTS visitor_daily (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  PRIMARY KEY (day, path, visitor_hash)
);

CREATE INDEX IF NOT EXISTS visitor_daily_path_day
  ON visitor_daily (path, day);
