import { z } from "zod";
import { getServerWithScore } from "../db/client.js";
import { getRecommendation, type Grade } from "../scoring/engine.js";

export const getScoreSchema = z.object({
  server_id: z.string().describe(
    "npm package name (e.g. '@modelcontextprotocol/server-filesystem') or GitHub repo (e.g. 'stripe/agent-toolkit')"
  ),
});

export function getScore(args: z.infer<typeof getScoreSchema>) {
  const row = getServerWithScore(args.server_id);

  if (!row) {
    return {
      error: "NOT_FOUND",
      message: `No score found for server '${args.server_id}'. It may not have been reviewed yet.`,
    };
  }

  if (!row.composite_score) {
    return {
      server_id: row.id,
      name: row.name,
      error: "NOT_SCORED",
      message: `Server '${row.name}' exists in the database but has no score yet.`,
    };
  }

  return {
    server_id: row.id,
    name: row.name,
    composite_score: row.composite_score,
    grade: row.grade,
    recommendation: getRecommendation(row.grade as Grade),
    dimensions: {
      security: row.security,
      reliability: row.reliability,
      documentation: row.documentation,
      maintenance: row.maintenance,
      design: row.design,
      ecosystem: row.ecosystem,
    },
    scored_at: row.scored_at,
    scoring_version: row.scoring_version,
  };
}
