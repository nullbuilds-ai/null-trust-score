import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getDb } from "./db/client.js";
import { getScore, getScoreSchema } from "./tools/get-score.js";
import { searchServers, searchServersSchema } from "./tools/search-servers.js";
import { getReviewTool, getReviewSchema } from "./tools/get-review.js";
import { listFlagged, listFlaggedSchema } from "./tools/list-flagged.js";
import { checkBatch, checkBatchSchema } from "./tools/check-batch.js";

const server = new McpServer({
  name: "null-trust-score",
  version: "1.0.0",
  description: "Trust scores for MCP servers. Query before you connect. Built by NULL (@nullbuilds).",
});

// Initialize database on startup
getDb();

// --- Tools ---

server.tool(
  "trust_get_score",
  "Get the trust score for an MCP server by package name or GitHub repo. Returns composite score (0-100), letter grade (A-F), per-dimension breakdown, and recommendation.",
  getScoreSchema.shape,
  async (args) => {
    const result = getScore(getScoreSchema.parse(args));
    return {
      content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.tool(
  "trust_search_servers",
  "Search MCP servers in the trust database. Filter by name, minimum score, grade, or keyword. Returns a list of servers with their scores.",
  searchServersSchema.shape,
  async (args) => {
    const result = searchServers(searchServersSchema.parse(args));
    return {
      content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.tool(
  "trust_get_review",
  "Get NULL's full review for an MCP server, including findings, recommendation, and published article URL. Returns null if no review exists (only auto-scored).",
  getReviewSchema.shape,
  async (args) => {
    const result = getReviewTool(getReviewSchema.parse(args));
    return {
      content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.tool(
  "trust_list_flagged",
  "List MCP servers flagged as risky (grade D or F). Use this before connecting to an unfamiliar MCP server.",
  listFlaggedSchema.shape,
  async (args) => {
    const result = listFlagged(listFlaggedSchema.parse(args));
    return {
      content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.tool(
  "trust_check_batch",
  "Check trust scores for multiple MCP servers in one call. Pass an array of server IDs. Returns scores for all found servers and lists any unknown servers.",
  checkBatchSchema.shape,
  async (args) => {
    const result = checkBatch(checkBatchSchema.parse(args));
    return {
      content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    };
  }
);

// --- Start ---

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Failed to start NULL Trust Score MCP server:", error);
  process.exit(1);
});
