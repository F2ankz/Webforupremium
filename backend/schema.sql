CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  details TEXT NOT NULL,
  image BLOB,
  fingerprint TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at INTEGER NOT NULL DEFAULT 0,
  accepted_at INTEGER,
  last_error TEXT,
  qualified INTEGER
);
CREATE INDEX IF NOT EXISTS quotes_pending ON quotes(retry_at) WHERE accepted_at IS NULL;

CREATE TABLE IF NOT EXISTS mail_channel (
  name TEXT PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 0,
  check_after INTEGER NOT NULL DEFAULT 0,
  status TEXT
);
INSERT OR IGNORE INTO mail_channel(name) VALUES ('sales');
