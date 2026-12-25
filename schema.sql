-- Contact form submissions. Private: never exposed by any API route.
CREATE TABLE IF NOT EXISTS brief_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT NOT NULL,
  contact_email TEXT,
  contact_phone TEXT,
  best_time TEXT,
  notes TEXT,
  recommended_path TEXT NOT NULL,
  summary_text TEXT NOT NULL,
  profile_json TEXT NOT NULL
);

-- Public log. `leaf` is the exact text that was hashed, including the agent's signature.
CREATE TABLE IF NOT EXISTS acpar1_log (
  seq INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL,
  event_type TEXT NOT NULL,
  did TEXT NOT NULL,
  leaf TEXT NOT NULL,
  leaf_hash TEXT NOT NULL,
  merkle_root TEXT NOT NULL,
  peaks TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS acpar1_agents (
  did TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  profile TEXT NOT NULL,
  status TEXT NOT NULL
);

-- Proofs already used, kept only until they would have expired anyway.
CREATE TABLE IF NOT EXISTS acpar1_nonces (
  nonce_key TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS acpar1_anchors (
  digest TEXT PRIMARY KEY,
  anchored_at TEXT NOT NULL,
  tree_size INTEGER NOT NULL,
  tree_head TEXT NOT NULL,
  calendar TEXT NOT NULL,
  ots_base64 TEXT NOT NULL
);
