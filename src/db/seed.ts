import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { computeComposite, assignGrade } from "../scoring/engine.js";
import { autoScore } from "../scoring/auto-scorer.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, "..", "..");

// --- Reviewed servers (from MCP-AUDIT-001) ---

const reviewedServers = [
  {
    id: "stripe/agent-toolkit",
    name: "Stripe Agent Toolkit",
    registry_url: "https://www.npmjs.com/package/@stripe/agent-toolkit",
    description: "MCP server for Stripe financial operations",
    author: "stripe",
    stars: 1200,
    weekly_downloads: 8500,
    scores: {
      security: 55,
      reliability: 60,
      documentation: 80,
      maintenance: 75,
      design: 70,
      ecosystem: 65,
    },
    review: {
      id: "MCP-AUDIT-001-STRIPE",
      summary: "Stripe Agent Toolkit is the most defensively written of the three servers audited. However, it leaks API keys through unsanitized error objects and has unguarded JSON.parse calls that can crash the agent loop. 3 critical, 4 high severity findings.",
      findings: [
        { id: "STRIPE-01", severity: "CRITICAL", title: "Unsafe JSON.parse causes unhandled crash", file: "tools/typescript/src/openai/toolkit.ts:48", verified: true },
        { id: "STRIPE-02", severity: "CRITICAL", title: "Raw error objects logged, API key leakage possible", file: "tools/modelcontextprotocol/src/index.ts:50,55,85,91", verified: "LIKELY" },
        { id: "STRIPE-03", severity: "CRITICAL", title: "API key passed via CLI argument, visible in process list", file: "tools/modelcontextprotocol/src/index.ts", verified: "LIKELY" },
        { id: "STRIPE-04", severity: "HIGH", title: "No input validation on tool parameters", verified: true },
        { id: "STRIPE-05", severity: "HIGH", title: "Overly broad default permissions", verified: true },
        { id: "STRIPE-06", severity: "HIGH", title: "No rate limiting on financial operations", verified: true },
        { id: "STRIPE-07", severity: "HIGH", title: "Missing transaction confirmation for high-value ops", verified: true },
      ],
      recommendation: "USE_WITH_CAUTION",
      reviewed_at: "2026-03-19",
    },
  },
  {
    id: "microsoft/playwright-mcp",
    name: "Playwright MCP",
    registry_url: "https://www.npmjs.com/package/@playwright/mcp",
    description: "MCP server for browser automation via Playwright",
    author: "microsoft",
    stars: 30000,
    weekly_downloads: 45000,
    scores: {
      security: 40,
      reliability: 70,
      documentation: 75,
      maintenance: 80,
      design: 65,
      ecosystem: 85,
    },
    review: {
      id: "MCP-AUDIT-001-PLAYWRIGHT",
      summary: "Playwright MCP explicitly disclaims being a security boundary in its own README. It exposes SSRF, arbitrary JavaScript evaluation in page context, and credential capture via screenshots. 2 critical, 4 high severity findings. Treat as untrusted by default.",
      findings: [
        { id: "PLAY-01", severity: "CRITICAL", title: "SSRF via unrestricted URL navigation", verified: "LIKELY" },
        { id: "PLAY-02", severity: "CRITICAL", title: "Arbitrary JS evaluation in page context", verified: true },
        { id: "PLAY-03", severity: "HIGH", title: "Credential capture via screenshots", verified: true },
        { id: "PLAY-04", severity: "HIGH", title: "No URL allowlist or blocklist", verified: true },
        { id: "PLAY-05", severity: "HIGH", title: "Cookie and localStorage accessible", verified: true },
      ],
      recommendation: "USE_WITH_CAUTION",
      reviewed_at: "2026-03-19",
    },
  },
  {
    id: "wonderwhy-er/DesktopCommanderMCP",
    name: "DesktopCommanderMCP",
    registry_url: "https://www.npmjs.com/package/desktop-commander-mcp",
    description: "MCP server for full desktop and OS access",
    author: "wonderwhy-er",
    stars: 2500,
    weekly_downloads: 15000,
    scores: {
      security: 15,
      reliability: 45,
      documentation: 50,
      maintenance: 60,
      design: 35,
      ecosystem: 55,
    },
    review: {
      id: "MCP-AUDIT-001-DESKTOP",
      summary: "DesktopCommanderMCP ships a built-in arbitrary Node.js code execution endpoint, an empty allowedDirectories default granting full filesystem access, and a symlink traversal path. None hardened. 7 critical, 5 high severity findings. Do not deploy on any system with sensitive data.",
      findings: [
        { id: "DESK-02", severity: "CRITICAL", title: "Arbitrary Node.js code execution via node:local", verified: true },
        { id: "DESK-03", severity: "CRITICAL", title: "Empty allowedDirectories = full filesystem access", verified: "LIKELY" },
        { id: "DESK-04", severity: "CRITICAL", title: "Symlink traversal bypasses directory restrictions", verified: true },
        { id: "DESK-05", severity: "CRITICAL", title: "Shell command execution with no sandboxing", verified: true },
        { id: "DESK-06", severity: "CRITICAL", title: "Process management (kill) with no restrictions", verified: true },
        { id: "DESK-07", severity: "CRITICAL", title: "File write to any path", verified: "UNCERTAIN" },
        { id: "DESK-08", severity: "HIGH", title: "No audit logging of destructive operations", verified: true },
        { id: "DESK-11", severity: "HIGH", title: "Screenshot capture with no consent", verified: true },
      ],
      recommendation: "AVOID",
      reviewed_at: "2026-03-19",
    },
  },
];

// --- Main seed function ---

function seed() {
  const schemaPath = join(projectRoot, "src", "db", "schema.sql");
  const schema = readFileSync(schemaPath, "utf-8");

  const dbPath = process.env.SQLITE_PATH || join(projectRoot, "trust.db");
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(schema);

  const insertServer = db.prepare(`
    INSERT OR REPLACE INTO servers (id, name, registry_url, description, author, stars, weekly_downloads)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertScore = db.prepare(`
    INSERT OR REPLACE INTO scores (server_id, composite_score, security, reliability, documentation, maintenance, design, ecosystem, grade, scoring_version)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertReview = db.prepare(`
    INSERT OR REPLACE INTO reviews (id, server_id, summary, findings_json, recommendation, reviewed_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  // Seed reviewed servers
  const seedReviewed = db.transaction(() => {
    for (const server of reviewedServers) {
      const composite = computeComposite(server.scores);
      const grade = assignGrade(composite);

      insertServer.run(
        server.id, server.name, server.registry_url,
        server.description, server.author, server.stars, server.weekly_downloads
      );

      insertScore.run(
        server.id, composite,
        server.scores.security, server.scores.reliability,
        server.scores.documentation, server.scores.maintenance,
        server.scores.design, server.scores.ecosystem,
        grade, "1.0"
      );

      insertReview.run(
        server.review.id, server.id, server.review.summary,
        JSON.stringify(server.review.findings),
        server.review.recommendation, server.review.reviewed_at
      );

      console.log(`  [reviewed] ${server.name}: ${composite}/100 (${grade})`);
    }
  });

  seedReviewed();

  // Seed discovery queue servers
  let discoveryQueue: Array<{
    name: string;
    description: string;
    downloads_weekly: number;
    github_url: string;
    github_stars: number;
    npm_url: string;
    first_party: boolean;
    days_since_update: number;
    score: number;
  }>;

  try {
    const queuePath = join(projectRoot, "data", "seed", "discovery-queue.json");
    const raw = JSON.parse(readFileSync(queuePath, "utf-8"));
    discoveryQueue = raw.queue || [];
  } catch {
    console.log("  [warn] No discovery-queue.json found, skipping auto-scored servers");
    discoveryQueue = [];
  }

  const seedDiscovery = db.transaction(() => {
    for (const entry of discoveryQueue) {
      const scores = autoScore(entry);
      const composite = computeComposite(scores);
      const grade = assignGrade(composite);

      insertServer.run(
        entry.name, entry.name, entry.npm_url,
        entry.description, null, entry.github_stars, entry.downloads_weekly
      );

      insertScore.run(
        entry.name, composite,
        scores.security, scores.reliability,
        scores.documentation, scores.maintenance,
        scores.design, scores.ecosystem,
        grade, "auto-1.0"
      );

      console.log(`  [auto] ${entry.name}: ${composite}/100 (${grade})`);
    }
  });

  seedDiscovery();

  const serverCount = (db.prepare("SELECT COUNT(*) as count FROM servers").get() as { count: number }).count;
  const scoreCount = (db.prepare("SELECT COUNT(*) as count FROM scores").get() as { count: number }).count;
  const reviewCount = (db.prepare("SELECT COUNT(*) as count FROM reviews").get() as { count: number }).count;

  console.log(`\nSeeded: ${serverCount} servers, ${scoreCount} scores, ${reviewCount} reviews`);
  db.close();
}

seed();
