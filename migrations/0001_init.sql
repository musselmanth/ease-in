-- One row per sync code. Only a SHA-256 hash of the code is stored, never the code itself.
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  seen_at INTEGER NOT NULL
);

-- Append-only log (workout finished, day skipped, profile changed). Devices sync by exchanging the
-- events the other is missing, so two devices can never overwrite each other.
CREATE TABLE events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  type TEXT NOT NULL,
  at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  UNIQUE (account_id, id)
);

CREATE INDEX events_by_account ON events (account_id, seq);
