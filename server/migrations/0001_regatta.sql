-- A captain who joined the shared table. No address, no e-mail: a name and the hash of a secret kept in the game.
CREATE TABLE guests (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  joined_at INTEGER NOT NULL
);

-- A race sailed again and judged by the server. The journal is kept so that it can be judged anew.
CREATE TABLE races (
  week INTEGER NOT NULL,
  guest_id TEXT NOT NULL REFERENCES guests (id) ON DELETE CASCADE,
  attempt INTEGER NOT NULL CHECK (attempt BETWEEN 1 AND 3),
  score INTEGER NOT NULL,
  wealth TEXT NOT NULL,
  journal TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (week, guest_id, attempt)
);

CREATE INDEX races_by_score ON races (week, score DESC);
CREATE INDEX races_by_guest ON races (guest_id);
