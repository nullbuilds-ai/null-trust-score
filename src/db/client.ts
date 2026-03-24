import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let db: Database.Database;

export function getDb(dbPath?: string): Database.Database {
  if (db) return db;

  const resolvedPath = dbPath || process.env.SQLITE_PATH || join(__dirname, "..", "..", "trust.db");
  db = new Database(resolvedPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  const schemaPath = join(__dirname, "..", "..", "src", "db", "schema.sql");
  try {
    const schema = readFileSync(schemaPath, "utf-8");
    db.exec(schema);
  } catch {
    const altSchemaPath = join(__dirname, "..", "..", "schema.sql");
    try {
      const schema = readFileSync(altSchemaPath, "utf-8");
      db.exec(schema);
    } catch {
      // Tables should already exist if db was seeded
    }
  }

  return db;
}

export interface ServerRow {
  id: string;
  name: string;
  registry_url: string | null;
  description: string | null;
  author: string | null;
  license: string | null;
  last_commit: string | null;
  stars: number;
  weekly_downloads: number;
  open_issues: number;
  tool_count: number;
  has_input_validation: number;
  has_error_handling: number;
  has_tests: number;
  has_readme: number;
  created_at: string;
  updated_at: string;
}

export interface ScoreRow {
  server_id: string;
  composite_score: number;
  security: number;
  reliability: number;
  documentation: number;
  maintenance: number;
  design: number;
  ecosystem: number;
  grade: string;
  scored_at: string;
  scoring_version: string;
}

export interface ReviewRow {
  id: string;
  server_id: string;
  summary: string | null;
  findings_json: string | null;
  recommendation: string | null;
  reviewed_at: string | null;
  published_url: string | null;
}

export function getServerWithScore(serverId: string) {
  const db = getDb();
  return db.prepare(`
    SELECT s.*, sc.composite_score, sc.security, sc.reliability,
           sc.documentation, sc.maintenance, sc.design, sc.ecosystem,
           sc.grade, sc.scored_at, sc.scoring_version
    FROM servers s
    LEFT JOIN scores sc ON s.id = sc.server_id
    WHERE s.id = ?
  `).get(serverId) as (ServerRow & Partial<ScoreRow>) | undefined;
}

export function searchServers(query?: string, minScore?: number, grade?: string, limit = 20, offset = 0) {
  const db = getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (query) {
    conditions.push("(s.name LIKE ? OR s.description LIKE ? OR s.author LIKE ?)");
    const like = `%${query}%`;
    params.push(like, like, like);
  }
  if (minScore !== undefined) {
    conditions.push("sc.composite_score >= ?");
    params.push(minScore);
  }
  if (grade) {
    conditions.push("sc.grade = ?");
    params.push(grade.toUpperCase());
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  params.push(Math.min(limit, 50), offset);

  return db.prepare(`
    SELECT s.id, s.name, s.description, s.author,
           sc.composite_score, sc.grade, sc.scoring_version
    FROM servers s
    LEFT JOIN scores sc ON s.id = sc.server_id
    ${where}
    ORDER BY sc.composite_score DESC
    LIMIT ? OFFSET ?
  `).all(...params) as Array<{
    id: string; name: string; description: string | null; author: string | null;
    composite_score: number | null; grade: string | null; scoring_version: string | null;
  }>;
}

export function getReview(serverId: string) {
  const db = getDb();
  return db.prepare("SELECT * FROM reviews WHERE server_id = ?").get(serverId) as ReviewRow | undefined;
}

export function getFlaggedServers(limit = 20) {
  const db = getDb();
  return db.prepare(`
    SELECT s.id, s.name, s.description,
           sc.composite_score, sc.grade, sc.security, sc.reliability
    FROM servers s
    JOIN scores sc ON s.id = sc.server_id
    WHERE sc.grade IN ('D', 'F')
    ORDER BY sc.composite_score ASC
    LIMIT ?
  `).all(limit) as Array<{
    id: string; name: string; description: string | null;
    composite_score: number; grade: string; security: number; reliability: number;
  }>;
}

export function getServerScoresBatch(serverIds: string[]) {
  const db = getDb();
  const placeholders = serverIds.map(() => "?").join(",");
  const found = db.prepare(`
    SELECT s.id, s.name,
           sc.composite_score, sc.grade, sc.security, sc.reliability,
           sc.documentation, sc.maintenance, sc.design, sc.ecosystem,
           sc.scoring_version
    FROM servers s
    LEFT JOIN scores sc ON s.id = sc.server_id
    WHERE s.id IN (${placeholders})
  `).all(...serverIds) as Array<{
    id: string; name: string;
    composite_score: number | null; grade: string | null;
    security: number; reliability: number; documentation: number;
    maintenance: number; design: number; ecosystem: number;
    scoring_version: string | null;
  }>;

  const foundIds = new Set(found.map(r => r.id));
  const unknown = serverIds.filter(id => !foundIds.has(id));

  return { found, unknown };
}
