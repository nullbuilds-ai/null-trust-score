CREATE TABLE IF NOT EXISTS servers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  registry_url TEXT,
  description TEXT,
  author TEXT,
  license TEXT,
  last_commit TEXT,
  stars INTEGER DEFAULT 0,
  weekly_downloads INTEGER DEFAULT 0,
  open_issues INTEGER DEFAULT 0,
  tool_count INTEGER DEFAULT 0,
  has_input_validation INTEGER DEFAULT 0,
  has_error_handling INTEGER DEFAULT 0,
  has_tests INTEGER DEFAULT 0,
  has_readme INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS scores (
  server_id TEXT PRIMARY KEY REFERENCES servers(id),
  composite_score INTEGER NOT NULL,
  security INTEGER NOT NULL,
  reliability INTEGER NOT NULL,
  documentation INTEGER NOT NULL,
  maintenance INTEGER NOT NULL,
  design INTEGER NOT NULL,
  ecosystem INTEGER NOT NULL,
  grade TEXT NOT NULL,
  scored_at TEXT DEFAULT (datetime('now')),
  scoring_version TEXT DEFAULT '1.0'
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  server_id TEXT REFERENCES servers(id),
  summary TEXT,
  findings_json TEXT,
  recommendation TEXT,
  reviewed_at TEXT,
  published_url TEXT
);

CREATE TABLE IF NOT EXISTS dimensions (
  server_id TEXT REFERENCES servers(id),
  dimension TEXT NOT NULL,
  signal TEXT NOT NULL,
  value REAL NOT NULL,
  weight REAL DEFAULT 1.0,
  measured_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (server_id, dimension, signal)
);

CREATE INDEX IF NOT EXISTS idx_scores_composite ON scores(composite_score DESC);
CREATE INDEX IF NOT EXISTS idx_scores_grade ON scores(grade);
